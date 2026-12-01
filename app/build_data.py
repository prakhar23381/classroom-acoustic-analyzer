"""
Build the data the frontend reads (app/data.js + app/audio/).

Runs the real analyzer over one or more seat folders and writes a single JS file,
so the app opens straight from disk (no server, no fetch).

Usage (from the project root):
    python app/build_data.py                         # the three synthetic validation rooms
    python app/build_data.py --room "C-101" recordings/c101 [--cal-seat F2 --cal-dba 48]

Each --room is: a display name and a folder in the analyze.py layout
(seats.csv + <seat>_noise|speech|clap.<ext>). Rooms made from real recordings are tagged
"Recorded"; the synthetic ones are tagged "Test data".

The same seat_record() / assemble_room() functions are used by app/server.py, so rooms
uploaded from the browser go through exactly the same analysis.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

import acoustics as ac          # noqa: E402
import analyze                  # noqa: E402

SYNTH = [("Dry Room", "rt0.5"), ("Lecture Hall", "rt0.9"), ("Echo Chamber", "rt1.4")]
WAVE_BARS = 110
FGRID = np.geomspace(40, 8000, 90)


def num(v, nd=2):
    return None if v is None or not np.isfinite(v) else round(float(v), nd)


def waveform(x, bars=WAVE_BARS):
    chunks = np.array_split(np.abs(x), bars)
    rms = np.array([np.sqrt(np.mean(c ** 2)) if len(c) else 0 for c in chunks])
    rms = rms / (rms.max() or 1)
    return [round(float(v), 3) for v in rms]


def edc_curve(h, points=90, floor=-65):
    t, e = ac.schroeder_edc(h)
    keep = e > floor
    t, e = t[keep], e[keep]
    idx = np.unique(np.linspace(0, len(t) - 1, points).astype(int))
    return {"t": [round(float(t[i]), 4) for i in idx], "db": [round(float(e[i]), 2) for i in idx]}


def export_audio(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-ac", "1",
                    "-c:a", "aac", "-b:a", "56k", dst], check=True)


def seat_record(r, folder, audio_dst=None, audio_url=None):
    """One analyzed seat (output of analyze.analyze_seat) -> the dict the app uses.
    Keys starting with _ are room-level inputs that assemble_room() strips."""
    speech_path = analyze.find(folder, r["seat"], "speech")
    wave = dur = audio = None
    if speech_path:
        x = ac.load_audio(speech_path)
        wave, dur = waveform(x), round(len(x) / ac.FS, 2)
        if audio_dst:
            export_audio(speech_path, audio_dst)
            audio = audio_url
    hums = [int(float(p[:-3])) for p in str(r.get("hum_peaks", "")).split("; ") if p.endswith(" Hz")]
    snr, c50 = num(r.get("snr_db"), 1), num(r.get("c50_db"), 1)
    spec = None
    if r.get("_noise") is not None:
        f, p = ac.spectrum(r["_noise"])
        spec = [round(float(v), 2) for v in np.interp(FGRID, f[1:], p[1:])]
    return {
        "seat": r["seat"], "row": r["row"], "col": r["col"], "dist": r["distance_m"],
        "snr": snr, "c50": c50,
        "rt60": num(r.get("rt60_s")), "rt60Method": r.get("rt60_method"),
        "speechBand": num(r.get("speech_band_db"), 1), "noiseBand": num(r.get("noise_band_db"), 1),
        "hum": sorted(hums),
        # a rating needs both SNR (noise + speech) and C50 (clap); half-measured seats stay unrated
        "rating": r["rating"] if snr is not None and c50 is not None else None,
        "edc": edc_curve(r["_ir"]) if "_ir" in r else None,
        "wave": wave, "dur": dur, "audio": audio,
        "_noiseDbfs": num(r.get("noise_dbfs_a")), "_spec": spec,
    }


def assemble_room(rid, name, tag, records, cal_offset=None, extra=None):
    noise_all = [s["_noiseDbfs"] for s in records if s["_noiseDbfs"] is not None]
    quietest = min(noise_all) if noise_all else 0
    specs = [s["_spec"] for s in records if s["_spec"]]
    seats = []
    for s in records:
        s = dict(s)
        nd = s.pop("_noiseDbfs")
        s.pop("_spec", None)
        s["noiseRel"] = num(nd - quietest, 1) if nd is not None else None
        s["noiseDba"] = num(nd + cal_offset, 1) if cal_offset is not None and nd is not None else None
        seats.append(s)

    rts = [s["rt60"] for s in seats if s["rt60"]]
    rt = float(np.median(rts)) if rts else None
    poor = [s["seat"] for s in seats if s["rating"] == "Poor"]
    hums = sorted({h for s in seats for h in s["hum"]})
    recs = []
    if rt and rt > ac.TARGETS["rt60_max"]:
        recs.append({"id": "soft", "title": "Soften the room", "stat": f"{rt:.2f} → 0.6 s", "seats": []})
    if poor:
        recs.append({"id": "mic", "title": "Mic the teacher", "stat": f"{len(poor)} seats", "seats": poor})
    if hums:
        recs.append({"id": "hum", "title": "Quiet the fans", "stat": f"{hums[0]} Hz hum", "seats": []})

    room = {
        "id": rid, "name": name, "tag": tag, "rt60": num(rt), "seats": seats, "recs": recs,
        "rows": max([s["row"] for s in seats], default=0), "cols": max([s["col"] for s in seats], default=0),
        "noiseSpectrum": {"f": [round(float(v), 1) for v in FGRID],
                          "db": [round(float(v), 2) for v in np.median(specs, axis=0)]} if specs else None,
        "targets": {"snrGood": ac.TARGETS["snr_good"], "snrFair": ac.TARGETS["snr_fair"],
                    "c50Good": ac.TARGETS["c50_good"], "c50Fair": ac.TARGETS["c50_fair"],
                    "rt60Max": ac.TARGETS["rt60_max"]},
    }
    room.update(extra or {})
    return room


def build_room(name, folder, rid, tag, cal):
    results = [analyze.analyze_seat(folder, s) for s in analyze.read_seats(folder)]
    cal_offset = None
    if cal:
        ref = next(r for r in results if r["seat"] == cal[0])
        cal_offset = cal[1] - ref["noise_dbfs_a"]
    records = []
    for r in results:
        url = f"audio/{rid}/{r['seat']}.m4a"
        records.append(seat_record(r, folder, os.path.join(HERE, url), url))
    return assemble_room(rid, name, tag, records, cal_offset)


REF_TEXT = ("Every seat deserves to hear every word. This is the reference clip for the classroom "
            "acoustic analyzer. Play it from the teacher's desk at a fixed volume, and record it at "
            "every seat you measure. Seven, three, nine, one. The quick brown fox jumps over the lazy "
            "dog, while the fan keeps turning above the back benches.")


def make_ref_clip():
    """Reference speech clip (app/ref/speech.m4a) played from the lectern while recording.
    Uses macOS text-to-speech, so it is identical every time; skipped on other systems."""
    dst = os.path.join(HERE, "ref", "speech.m4a")
    if os.path.exists(dst) or not shutil.which("say"):
        return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    tmp = dst + ".aiff"
    subprocess.run(["say", "-r", "160", "-o", tmp, REF_TEXT], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ac", "1", "-ar", "48000",
                    "-c:a", "aac", "-b:a", "96k", dst], check=True)
    os.remove(tmp)


def main():
    make_ref_clip()
    ap = argparse.ArgumentParser()
    ap.add_argument("--room", nargs=2, action="append", metavar=("NAME", "FOLDER"))
    ap.add_argument("--cal-seat")
    ap.add_argument("--cal-dba", type=float)
    a = ap.parse_args()

    cal = (a.cal_seat, a.cal_dba) if a.cal_seat and a.cal_dba is not None else None
    rooms = []
    if a.room:
        for i, (name, folder) in enumerate(a.room):
            rooms.append(build_room(name, folder, f"room{i + 1}", "Recorded", cal))
    else:
        for name, key in SYNTH:
            rooms.append(build_room(name, os.path.join(ROOT, "validation", f"synth_{key}"), key, "Test data", None))
        # real measured lecture-room acoustics (AIR database), built by validation/make_air_room.py
        air = os.path.join(ROOT, "validation", "air_lecture")
        if os.path.isdir(air):
            rooms.insert(0, build_room("AIR Lecture Room", air, "air", "Real RIR", None))

    with open(os.path.join(HERE, "data.js"), "w") as f:
        f.write("window.ROOMS = " + json.dumps(rooms, separators=(",", ":")) + ";\n")
    print(f"wrote app/data.js with {len(rooms)} rooms")


if __name__ == "__main__":
    main()
