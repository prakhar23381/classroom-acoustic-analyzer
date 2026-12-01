"""
Backbench server: serves the app and takes seat recordings from any device on the network.

    python app/server.py            # then open http://<this-laptop's-IP>:8001 on the phone

Rooms you create live in recordings/<room-id>/ (git-ignored):
    room.json            layout (rows, seats per row, spacing), measured-seat plan, distance overrides
    <seat>_<kind>.<ext>  uploaded clips, kind = noise | speech | clap (the analyze.py layout)
    results.json         cached per-seat analysis
    play/<seat>.m4a      speech clip re-encoded for playback

Every upload re-runs analyze.analyze_seat() on that seat, the same code as the CLI.
Only the standard library is used for the server itself.
"""
import argparse
import glob
import json
import math
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import traceback
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_data as bd          # noqa: E402  (also puts the project root on sys.path)
import analyze                   # noqa: E402

STORE = os.environ.get("BACKBENCH_STORE") or os.path.join(bd.ROOT, "recordings")
KINDS = ("noise", "speech", "clap")
AUDIO_EXT = {"m4a", "mp4", "aac", "wav", "mp3", "caf", "ogg", "opus", "webm", "flac", "3gp", "amr", "mov"}
MAX_UPLOAD = 60 * 1024 * 1024
MAX_GRID = 40
# optional shared passcode for anything that changes data (set BACKBENCH_KEY on a public host)
KEY = os.environ.get("BACKBENCH_KEY", "")
RID = re.compile(r"^[a-z0-9-]{1,48}$")
SEAT = re.compile(r"^([A-Z]{1,2})([0-9]{1,2})$")
locks = {}
locks_guard = threading.Lock()


# ---------------------------------------------------------------- seats + geometry
def row_letters(r):
    s = ""
    while r:
        r, m = divmod(r - 1, 26)
        s = chr(65 + m) + s
    return s


def parse_seat(code):
    m = SEAT.match(code or "")
    if not m:
        return None
    letters, col = m.groups()
    row = 0
    for ch in letters:
        row = row * 26 + ord(ch) - 64
    return row, int(col)


def default_dist(meta, row, col):
    """Straight-line distance from the teacher (centred, in front of row A) to a seat."""
    x = (col - (meta["cols"] + 1) / 2) * meta["seatPitch"]
    y = meta["firstRow"] + (row - 1) * meta["rowPitch"]
    return round(math.hypot(x, y), 2)


def lock_for(rid):
    with locks_guard:
        return locks.setdefault(rid, threading.Lock())


def room_dir(rid):
    return os.path.join(STORE, rid)


def read_json(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def write_json(path, obj):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    os.replace(tmp, path)


def clip_path(rid, seat, kind):
    hits = glob.glob(os.path.join(room_dir(rid), f"{seat}_{kind}.*"))
    return hits[0] if hits else None


def seat_dist(meta, seat):
    row, col = parse_seat(seat)
    return meta.get("dist", {}).get(seat) or default_dist(meta, row, col)


# ---------------------------------------------------------------- analysis
def analyze_one(rid, meta, seat):
    """Re-run the analyzer for one seat and cache the result (or drop it if no clips)."""
    folder = room_dir(rid)
    results = read_json(os.path.join(folder, "results.json"), {})
    play = os.path.join(folder, "play", f"{seat}.m4a")
    if not any(clip_path(rid, seat, k) for k in KINDS):
        results.pop(seat, None)
        if os.path.exists(play):
            os.remove(play)
    else:
        row, col = parse_seat(seat)
        r = analyze.analyze_seat(folder, {"seat": seat, "row": row, "col": col,
                                          "distance_m": seat_dist(meta, seat)})
        has_speech = clip_path(rid, seat, "speech") is not None
        url = f"/rec/{rid}/{seat}.m4a?v={int(time.time())}" if has_speech else None
        if not has_speech and os.path.exists(play):
            os.remove(play)
        results[seat] = bd.seat_record(r, folder, play if has_speech else None, url)
    write_json(os.path.join(folder, "results.json"), results)


def room_payload(rid):
    folder = room_dir(rid)
    meta = read_json(os.path.join(folder, "room.json"), None)
    if meta is None:
        return None
    results = read_json(os.path.join(folder, "results.json"), {})
    records = []
    for seat in sorted(results, key=lambda c: parse_seat(c)):
        rec = dict(results[seat])
        rec["dist"] = seat_dist(meta, seat)
        records.append(rec)
    plan = []
    for seat in sorted(meta["plan"], key=lambda c: parse_seat(c)):
        row, col = parse_seat(seat)
        plan.append({"seat": seat, "row": row, "col": col, "dist": seat_dist(meta, seat),
                     "clips": {k: clip_path(rid, seat, k) is not None for k in KINDS}})
    # calibration: one sound-level-meter reading (dB(A)) of the noise at one seat
    cal, cal_offset = meta.get("cal"), None
    if cal and cal.get("seat") in results and results[cal["seat"]].get("_noiseDbfs") is not None:
        cal_offset = cal["dba"] - results[cal["seat"]]["_noiseDbfs"]
    room = bd.assemble_room(rid, meta["name"], "Recorded", records, cal_offset, extra={
        "editable": True, "rows": meta["rows"], "cols": meta["cols"], "plan": plan,
        "layout": {k: meta[k] for k in ("firstRow", "rowPitch", "seatPitch")},
        "geom": meta.get("geom") or {}, "cal": cal if cal_offset is not None else None,
        "calPending": cal if cal and cal_offset is None else None,
        "condition": meta.get("condition") or "", "group": meta.get("group") or rid,
        "created": meta["created"]})
    return room


# ---------------------------------------------------------------- persistence (optional)
# Free hosts wipe the disk on restart. With BACKBENCH_HF_REPO (a private Hugging Face dataset, e.g.
# user/backbench-recordings) and HF_TOKEN (write access) set, recordings/ is mirrored there:
# restored on start-up, pushed a couple of seconds after every change.
HF_REPO = os.environ.get("BACKBENCH_HF_REPO", "")
HF_TOKEN = os.environ.get("HF_TOKEN", "")
_dirty = threading.Event()
_sync_lock = threading.Lock()


def persist_on():
    return bool(HF_REPO and HF_TOKEN)


def restore():
    from huggingface_hub import snapshot_download
    snapshot_download(repo_id=HF_REPO, repo_type="dataset", local_dir=STORE, token=HF_TOKEN)
    print(f"restored rooms from {HF_REPO}", flush=True)


def push():
    from huggingface_hub import HfApi
    with _sync_lock:
        HfApi(token=HF_TOKEN).upload_folder(
            repo_id=HF_REPO, repo_type="dataset", folder_path=STORE, commit_message="Sync rooms",
            delete_patterns=["*/*"],  # mirror: room files removed locally are removed remotely
            ignore_patterns=[".cache/**", "*/.upload_*", "*.tmp"])


def syncer():
    while True:
        _dirty.wait()
        time.sleep(2)  # batch the burst of writes one upload makes
        _dirty.clear()
        try:
            push()
        except Exception:
            traceback.print_exc()
            _dirty.set()
            time.sleep(15)


def all_rooms():
    if not os.path.isdir(STORE):
        return []
    out = []
    for d in os.listdir(STORE):
        if RID.match(d) and os.path.exists(os.path.join(STORE, d, "room.json")):
            r = room_payload(d)
            if r:
                out.append(r)
    return sorted(out, key=lambda r: -r["created"])


def slug(name):
    s = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:30] or "room"
    return f"{s}-{secrets.token_hex(2)}"


def num_in(v, lo, hi, default):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return default
    return min(hi, max(lo, v))


# ---------------------------------------------------------------- HTTP
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=HERE, **kw)

    def log_message(self, fmt, *args):
        if "/api/" in (self.path or ""):
            sys.stderr.write("%s %s\n" % (self.command, self.path))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, obj, code=200):
        body = json.dumps(obj, separators=(",", ":")).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def fail(self, msg, code=400):
        self.send_json({"error": msg}, code)

    def body(self, limit=MAX_UPLOAD):
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > limit:
            raise ValueError("bad size")
        return self.rfile.read(n)

    def body_json(self):
        try:
            return json.loads(self.body(64 * 1024) or b"{}")
        except ValueError:
            return {}

    def parts(self):
        return [p for p in urlparse(self.path).path.split("/") if p]

    # GET: API, playback audio, else static app files
    def do_GET(self):
        p = self.parts()
        if p[:2] == ["api", "rooms"] and len(p) == 2:
            return self.send_json(all_rooms())
        if p[:2] == ["api", "health"]:
            return self.send_json({"ok": True, "persist": persist_on()})
        if len(p) == 3 and p[0] == "rec" and RID.match(p[1]) and re.match(r"^[A-Z]{1,2}[0-9]{1,2}\.m4a$", p[2]):
            path = os.path.join(room_dir(p[1]), "play", p[2])
            if not os.path.exists(path):
                return self.fail("not found", 404)
            with open(path, "rb") as f:
                data = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "audio/mp4")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Accept-Ranges", "none")
            self.end_headers()
            self.wfile.write(data)
            return
        return super().do_GET()

    def authorized(self):
        if KEY and self.headers.get("X-Backbench-Key", "") != KEY:
            self.fail("Passcode", 401)
            return False
        return True

    def changed(self, fn):
        try:
            fn()
        finally:
            if persist_on():
                _dirty.set()

    def do_POST(self):
        if self.authorized():
            self.changed(self._post)

    def do_PUT(self):
        if self.authorized():
            self.changed(self._put)

    def do_DELETE(self):
        if self.authorized():
            self.changed(self._delete)

    def _post(self):
        p = self.parts()
        try:
            if p == ["api", "rooms"]:
                return self.create_room(self.body_json())
            if len(p) == 4 and p[:2] == ["api", "rooms"] and RID.match(p[2]) and p[3] == "plan":
                return self.update_plan(p[2], self.body_json())
            if len(p) == 6 and p[:2] == ["api", "rooms"] and p[3] == "seats" and p[5] == "dist":
                return self.set_dist(p[2], p[4], self.body_json())
            if len(p) == 4 and p[:2] == ["api", "rooms"] and RID.match(p[2]) and p[3] == "meta":
                return self.set_meta(p[2], self.body_json())
            if len(p) == 4 and p[:2] == ["api", "rooms"] and RID.match(p[2]) and p[3] == "duplicate":
                return self.duplicate(p[2], self.body_json())
        except Exception:
            traceback.print_exc()
            return self.fail("server error", 500)
        self.fail("not found", 404)

    def _put(self):
        p = self.parts()
        if len(p) == 6 and p[:2] == ["api", "rooms"] and p[3] == "seats" and p[5] in KINDS:
            try:
                return self.upload(p[2], p[4], p[5])
            except Exception:
                traceback.print_exc()
                return self.fail("server error", 500)
        self.fail("not found", 404)

    def _delete(self):
        p = self.parts()
        if len(p) == 3 and p[:2] == ["api", "rooms"] and RID.match(p[2]):
            if os.path.isdir(room_dir(p[2])):
                shutil.rmtree(room_dir(p[2]))
            return self.send_json({"ok": True})
        if len(p) == 6 and p[:2] == ["api", "rooms"] and p[3] == "seats" and p[5] in KINDS:
            rid, seat, kind = p[2], p[4], p[5]
            meta = self.meta(rid, seat)
            if meta is None:
                return
            with lock_for(rid):
                old = clip_path(rid, seat, kind)
                if old:
                    os.remove(old)
                analyze_one(rid, meta, seat)
            return self.send_json(room_payload(rid))
        self.fail("not found", 404)

    # ---- actions
    def meta(self, rid, seat=None):
        if not RID.match(rid or ""):
            self.fail("bad room")
            return None
        meta = read_json(os.path.join(room_dir(rid), "room.json"), None)
        if meta is None:
            self.fail("no such room", 404)
            return None
        if seat is not None:
            rc = parse_seat(seat)
            if not rc or not (1 <= rc[0] <= meta["rows"] and 1 <= rc[1] <= meta["cols"]):
                self.fail("bad seat")
                return None
        return meta

    def create_room(self, d):
        name = str(d.get("name") or "").strip()[:40] or "New room"
        meta = {
            "name": name,
            "rows": int(num_in(d.get("rows"), 1, MAX_GRID, 3)),
            "cols": int(num_in(d.get("cols"), 1, MAX_GRID, 3)),
            "firstRow": num_in(d.get("firstRow"), 0.3, 30, 2.0),
            "rowPitch": num_in(d.get("rowPitch"), 0.3, 5, 0.9),
            "seatPitch": num_in(d.get("seatPitch"), 0.3, 5, 0.55),
            "plan": [], "dist": {}, "created": time.time(),
        }
        rid = slug(name)
        os.makedirs(room_dir(rid))
        write_json(os.path.join(room_dir(rid), "room.json"), meta)
        self.send_json(room_payload(rid))

    def update_plan(self, rid, d):
        meta = self.meta(rid)
        if meta is None:
            return
        with lock_for(rid):
            plan = set(meta["plan"])
            for seat in d.get("add", []):
                rc = parse_seat(seat)
                if rc and 1 <= rc[0] <= meta["rows"] and 1 <= rc[1] <= meta["cols"]:
                    plan.add(seat)
            for seat in d.get("remove", []):
                if seat in plan:
                    plan.discard(seat)
                    for k in KINDS:
                        old = clip_path(rid, seat, k)
                        if old:
                            os.remove(old)
                    meta.get("dist", {}).pop(seat, None)
                    analyze_one(rid, meta, seat)
            meta["plan"] = sorted(plan, key=parse_seat)
            write_json(os.path.join(room_dir(rid), "room.json"), meta)
        self.send_json(room_payload(rid))

    def set_meta(self, rid, d):
        """Room details: name, condition label, geometry + surfaces (for the Sabine model), calibration."""
        meta = self.meta(rid)
        if meta is None:
            return
        with lock_for(rid):
            if "name" in d:
                meta["name"] = str(d["name"]).strip()[:40] or meta["name"]
            if "condition" in d:
                meta["condition"] = str(d["condition"]).strip()[:30]
            if "geom" in d and isinstance(d["geom"], dict):
                g = d["geom"]
                word = lambda v: v if isinstance(v, str) and re.match(r"^[a-z]{1,20}$", v) else None
                meta["geom"] = {
                    "L": num_in(g.get("L"), 2, 100, 10), "W": num_in(g.get("W"), 2, 100, 8),
                    "H": num_in(g.get("H"), 2, 20, 3.2),
                    "floor": word(g.get("floor")) or "tile", "ceiling": word(g.get("ceiling")) or "plaster",
                    "walls": word(g.get("walls")) or "plaster",
                    "glass": num_in(g.get("glass"), 0, 1000, 0), "fans": int(num_in(g.get("fans"), 0, 50, 0)),
                    "people": int(num_in(g.get("people"), 0, 2000, 0)),
                }
            if "cal" in d:
                c = d["cal"]
                if not c:
                    meta.pop("cal", None)
                elif parse_seat(c.get("seat")) and c.get("dba") not in (None, ""):
                    meta["cal"] = {"seat": c["seat"], "dba": round(num_in(c.get("dba"), 10, 120, 40), 1)}
            write_json(os.path.join(room_dir(rid), "room.json"), meta)
        self.send_json(room_payload(rid))

    def duplicate(self, rid, d):
        """Same room, new condition (fans off, curtains, afternoon...): copies layout, plan, details; no clips."""
        meta = self.meta(rid)
        if meta is None:
            return
        new = {k: v for k, v in meta.items() if k not in ("cal",)}
        new["group"] = meta.get("group") or rid
        new["condition"] = str(d.get("condition") or "").strip()[:30] or "After"
        new["created"] = time.time()
        if not meta.get("condition"):
            with lock_for(rid):
                meta["condition"], meta["group"] = "Before", new["group"]
                write_json(os.path.join(room_dir(rid), "room.json"), meta)
        nid = slug(meta["name"] + " " + new["condition"])
        os.makedirs(room_dir(nid))
        write_json(os.path.join(room_dir(nid), "room.json"), new)
        self.send_json({"room": room_payload(nid), "source": room_payload(rid)})

    def set_dist(self, rid, seat, d):
        meta = self.meta(rid, seat)
        if meta is None:
            return
        with lock_for(rid):
            v = d.get("dist")
            if v in (None, ""):
                meta.setdefault("dist", {}).pop(seat, None)
            else:
                meta.setdefault("dist", {})[seat] = round(num_in(v, 0.2, 100, 1), 2)
            write_json(os.path.join(room_dir(rid), "room.json"), meta)
            results = read_json(os.path.join(room_dir(rid), "results.json"), {})
            if seat in results:
                analyze_one(rid, meta, seat)
        self.send_json(room_payload(rid))

    def upload(self, rid, seat, kind):
        meta = self.meta(rid, seat)
        if meta is None:
            return
        ext = (parse_qs(urlparse(self.path).query).get("ext", ["m4a"])[0] or "m4a").lower()
        if ext not in AUDIO_EXT:
            return self.fail("Not an audio file")
        try:
            data = self.body()
        except ValueError:
            return self.fail("File too big or empty")
        folder = room_dir(rid)
        with lock_for(rid):
            tmp = os.path.join(folder, f".upload_{seat}_{kind}.{ext}")
            with open(tmp, "wb") as f:
                f.write(data)
            probe = subprocess.run(["ffmpeg", "-v", "error", "-i", tmp, "-t", "1", "-f", "null", "-"],
                                   capture_output=True)
            if probe.returncode != 0:
                os.remove(tmp)
                return self.fail("Can’t read that file")
            old = clip_path(rid, seat, kind)
            if old:
                os.remove(old)
            os.replace(tmp, os.path.join(folder, f"{seat}_{kind}.{ext}"))
            if seat not in meta["plan"]:
                meta["plan"] = sorted(set(meta["plan"]) | {seat}, key=parse_seat)
                write_json(os.path.join(folder, "room.json"), meta)
            analyze_one(rid, meta, seat)
        self.send_json(room_payload(rid))


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "127.0.0.1"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8001)))
    a = ap.parse_args()
    os.makedirs(STORE, exist_ok=True)
    if persist_on():
        try:
            restore()
        except Exception:
            traceback.print_exc()  # start anyway; a fresh repo has nothing to restore
        threading.Thread(target=syncer, daemon=True).start()

        def flush(*_):  # host is stopping (redeploy, sleep): push pending changes first
            if _dirty.is_set():
                try:
                    push()
                except Exception:
                    traceback.print_exc()
            sys.exit(0)
        signal.signal(signal.SIGTERM, flush)
    srv = ThreadingHTTPServer(("0.0.0.0", a.port), Handler)
    print(f"Backbench on http://{lan_ip()}:{a.port}  (and http://localhost:{a.port})", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
