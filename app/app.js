/* Backbench. Router, views, player, measuring.
   Test rooms come from data.js (app/build_data.py). Measured rooms come from app/server.py. */
(() => {
const STATIC = (window.ROOMS || []).map(norm);
let USER = [];
let ROOMS = [...STATIC];
const SERVER = { on: false };
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function norm(r) {
  r.rows = r.rows || Math.max(1, ...r.seats.map(s => s.row));
  r.cols = r.cols || Math.max(1, ...r.seats.map(s => s.col));
  return r;
}

/* ---------- icons ---------- */
const I = {
  // play is optically centred: its bounding box sits ~0.75 units right of centre so its mass reads as centred
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5.8 4.6v14.8a1 1 0 0 0 1.5.86l12-7.4a1 1 0 0 0 0-1.72l-12-7.4A1 1 0 0 0 5.8 4.6z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4" width="4.5" height="16" rx="1.4"/><rect x="14" y="4" width="4.5" height="16" rx="1.4"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 5.6v12.8a1 1 0 0 0 1.5.86l9-5.4a1 1 0 0 0 0-1.72l-9-5.4A1 1 0 0 0 4 5.6z"/><rect x="16.5" y="5" width="3.5" height="14" rx="1.2"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 5.6v12.8a1 1 0 0 1-1.5.86l-9-5.4a1 1 0 0 1 0-1.72l9-5.4A1 1 0 0 1 20 5.6z"/><rect x="4" y="5" width="3.5" height="14" rx="1.2"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg>',
  l: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 1.5L3 6l4.5 4.5"/></svg>',
  r: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 1.5L9 6l-4.5 4.5"/></svg>',
  rooms: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2.2"/><rect x="13" y="3" width="8" height="8" rx="2.2"/><rect x="3" y="13" width="8" height="8" rx="2.2"/><rect x="13" y="13" width="8" height="8" rx="2.2"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="2.5" width="10" height="3" rx="1.5"/><circle cx="5.5" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="18.5" cy="12" r="2.5"/><circle cx="5.5" cy="19" r="2.5"/><circle cx="12" cy="19" r="2.5"/><circle cx="18.5" cy="19" r="2.5"/></svg>',
  wave: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="2.5" y="9" width="3" height="6" rx="1.5"/><rect x="7.5" y="4.5" width="3" height="15" rx="1.5"/><rect x="12.5" y="7" width="3" height="10" rx="1.5"/><rect x="17.5" y="10" width="3" height="4" rx="1.5"/></svg>',
  rec: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  vol: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 9.5v5h3.5l4.5 3.8V5.7L7.5 9.5H4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  speech: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10.5L6 20v-4h-.5A1.5 1.5 0 0 1 4 14.5z"/></svg>',
  clap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/><path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5M5.3 5.3l2.5 2.5M16.2 16.2l2.5 2.5M5.3 18.7l2.5-2.5M16.2 7.8l2.5-2.5"/></svg>',
  worst: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15M6 13l6 6 6-6"/></svg>',
  mark: '<svg viewBox="0 0 32 32"><defs><linearGradient id="bm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a4d"/><stop offset="1" stop-color="#c657ff"/></linearGradient></defs><rect x="11" y="3" width="10" height="4" rx="2" fill="url(#bm)"/><path d="M5 13a15 15 0 0 1 22 0M8.5 18.5a10 10 0 0 1 15 0M12 24a5 5 0 0 1 8 0" fill="none" stroke="url(#bm)" stroke-width="3" stroke-linecap="round"/></svg>',
  cmp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4L3 8l4 4M3 8h13M17 20l4-4-4-4M21 16H8"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 5.5A2.5 2.5 0 0 0 13.5 3H6a3 3 0 0 0-3 3v7.5A2.5 2.5 0 0 0 5.5 16"/></svg>',
  meter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>',
  fill: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/><path d="M14 3.8h6.2V10H14zM3.8 14H10v6.2H3.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/></svg>',
  ear: '<svg class="glyph" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M11 16a9 9 0 1 1 18 0c0 6-6 7-6 13a5 5 0 0 1-9 2"/><path d="M16 16a4 4 0 0 1 8 0c0 3-3 3-3 6"/></svg>',
  lang: '<svg class="glyph" viewBox="0 0 40 40" fill="currentColor"><path d="M5 9a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-8l-6 5v-5a4 4 0 0 1-4-4z"/><path d="M30 14h1a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4v5l-6-5h-6a4 4 0 0 1-4-4" opacity=".55"/></svg>',
  focus: '<svg class="glyph" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3"><circle cx="20" cy="20" r="14"/><circle cx="20" cy="20" r="7"/><circle cx="20" cy="20" r="1.8" fill="currentColor"/></svg>',
  avoid: '<svg class="glyph" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="20" cy="20" r="14"/><path d="M10.5 10.5l19 19"/></svg>',
  soft: '<svg class="glyph" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 12c4-4 8 4 12 0s8 4 12 0 4 0 4 0M6 21c4-4 8 4 12 0s8 4 12 0 4 0 4 0M6 30c4-4 8 4 12 0s8 4 12 0 4 0 4 0"/></svg>',
  mic: '<svg class="glyph" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><rect x="14" y="4" width="12" height="20" rx="6"/><path d="M8 19a12 12 0 0 0 24 0M20 31v6"/></svg>',
  hum: '<svg class="glyph" viewBox="0 0 40 40" fill="currentColor"><circle cx="20" cy="20" r="3.5"/><g opacity=".95"><path d="M20 16c-1-8 6-12 9-9 2 4-3 8-9 9z"/><path d="M23.5 22c7 4 6 12 2 13-4 0-6-6-2-13z"/><path d="M16.5 22c-7 3-12-2-11-6 2-3 8-1 11 6z"/></g></svg>',
};

/* ---------- colour + model helpers ---------- */
const hex2rgb = h => { h = h.trim().replace("#", ""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
let PAL = {};
const readPal = () => { const cs = getComputedStyle(document.documentElement); PAL = { good: hex2rgb(cs.getPropertyValue("--good")), fair: hex2rgb(cs.getPropertyValue("--fair")), poor: hex2rgb(cs.getPropertyValue("--poor")) }; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const scaleColor = t => t < .5 ? rgb(mix(PAL.poor, PAL.fair, t / .5)) : rgb(mix(PAL.fair, PAL.good, (t - .5) / .5));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const RC = { Good: "var(--good)", Fair: "var(--fair)", Poor: "var(--poor)" };
const rc = s => (s && RC[s.rating]) || "var(--pend)";
const rank = { Poor: 0, Fair: 1, Good: 2 };
const rk = s => s.rating ? rank[s.rating] : 3;
const minus = s => String(s).replace("-", "−");
const f1 = v => v == null ? "–" : minus(v.toFixed(1));
const f2 = v => v == null ? "–" : v.toFixed(2);
const sgn = v => v == null ? "–" : (v > 0 ? "+" : "") + minus(v.toFixed(1));
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const vals = (seats, k) => seats.map(s => s[k]).filter(v => v != null);
const roomHue = rt => Math.round(clamp(190 + ((rt || .9) - .4) * 130, 190, 330));
const byId = id => ROOMS.find(r => r.id === id) || ROOMS[0];
const seatOf = (room, code) => room && room.seats.find(s => s.seat === code);
const small = room => room.rows <= 3 && room.cols <= 3;
const rowL = r => { let s = ""; while (r) { const m = (r - 1) % 26; s = String.fromCharCode(65 + m) + s; r = Math.floor((r - 1) / 26); } return s; };
const code = (r, c) => rowL(r) + c;
const place = (s, room) => {
  if (room && !small(room)) return `Row ${rowL(s.row)} · Seat ${s.col}`;
  const r = { 1: "Front", 2: "Middle", 3: "Back" }[s.row], c = { 1: "left", 2: "centre", 3: "right" }[s.col];
  return s.row === 2 && s.col === 2 ? "Centre" : s.row === 2 ? `Middle ${c}` : `${r} ${c}`;
};
const t01 = (v, f, g) => { if (v == null) return 0; const lo = 2 * f - g; return v <= lo ? 0 : v < f ? .5 * (v - lo) / (f - lo) : .5 + .5 * clamp((v - f) / (g - f)); };
const clarity = (s, T) => mean([t01(s.snr, T.snrFair, T.snrGood), t01(s.c50, T.c50Fair, T.c50Good)]);
const sortWorst = room => [...room.seats].sort((a, b) => (rk(a) === 3) - (rk(b) === 3) || rk(a) - rk(b) || (a.c50 ?? 99) - (b.c50 ?? 99));
const KINDS = [["noise", "Noise", "20 s · fans on", "wave"], ["speech", "Speech", "Same clip · 20 s", "speech"], ["clap", "Clap", "Balloon pop · fans off", "clap"]];
const clipCount = p => KINDS.filter(([k]) => p.clips[k]).length;

/* ---------- covers ---------- */
let gid = 0;
function cover(room) {
  const h = roomHue(room.rt60), id = "g" + ++gid, R = room.rows, C = room.cols;
  const gap = clamp(72 / C * .16, .5, 3.5), cw = (72 - gap * (C - 1)) / C, ch = (62 - gap * (R - 1)) / R, rx = Math.min(cw, ch) * .22;
  const at = {}; room.seats.forEach(s => { at[s.row + "-" + s.col] = s; });
  let tiles = "";
  for (let r = 1; r <= R; r++) for (let c = 1; c <= C; c++) {
    const s = at[r + "-" + c];
    tiles += `<rect x="${(14 + (c - 1) * (cw + gap)).toFixed(2)}" y="${(26 + (r - 1) * (ch + gap)).toFixed(2)}" width="${cw.toFixed(2)}" height="${ch.toFixed(2)}" rx="${rx.toFixed(2)}" style="fill:${s ? rc(s) : "rgba(255,255,255,.13)"}"/>`;
  }
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 58% 26%)"/><stop offset="1" stop-color="hsl(${(h + 34) % 360} 62% 9%)"/></linearGradient></defs>
  <rect width="100" height="100" fill="url(#${id})"/>
  <g fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2"><path d="M26 11a24 24 0 0 0 48 0"/><path d="M14 11a36 36 0 0 0 72 0"/><path d="M2 11a48 48 0 0 0 96 0"/></g>
  <rect x="32" y="8" width="36" height="4.5" rx="2.2" fill="#fff" fill-opacity=".92"/>${tiles}</svg>`;
}

/* ---------- server ---------- */
async function api(method, path, body, isFile, retry = true) {
  const opt = { method, headers: { "X-Backbench-Key": localStorage.getItem("bb.key") || "" } };
  if (body !== undefined) {
    if (isFile) { opt.body = body; opt.headers["Content-Type"] = "application/octet-stream"; }
    else { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
  }
  const res = await fetch(path, opt);
  if (res.status === 401 && retry) {
    const k = prompt("Passcode");
    if (k) { localStorage.setItem("bb.key", k.trim()); return api(method, path, body, isFile, false); }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}
function setUser(list) { USER = list.map(norm); ROOMS = [...USER, ...STATIC]; }
function putRoom(room) {
  norm(room);
  const i = USER.findIndex(r => r.id === room.id);
  if (i >= 0) USER[i] = room; else USER.unshift(room);
  ROOMS = [...USER, ...STATIC];
}

/* ---------- state ---------- */
const S = { roomId: ROOMS[0] && ROOMS[0].id, cur: null, queue: [], qi: -1, metric: "rating", route: ["rooms"], busy: {} };
const audio = $("#audio");
audio.volume = +(localStorage.getItem("bb.vol") ?? .8);

/* ---------- player ---------- */
const curRoom = () => S.cur && ROOMS.find(r => r.id === S.cur.room);
const curSeat = () => S.cur && seatOf(curRoom(), S.cur.seat);

function load(roomId, seatCode, queue, autoplay) {
  const room = byId(roomId), s = seatOf(room, seatCode);
  if (!s || !s.audio) { toast("No speech clip yet"); return; }
  S.cur = { room: roomId, seat: seatCode };
  S.queue = queue || room.seats.filter(x => x.audio).map(x => ({ room: roomId, seat: x.seat }));
  S.qi = Math.max(0, S.queue.findIndex(q => q.room === roomId && q.seat === seatCode));
  audio.src = s.audio; audio.load();
  if (autoplay) audio.play().catch(() => toast("Can’t play"));
  renderPlayer(); renderNP(); sync();
}
function playSeat(roomId, seatCode) {
  if (S.cur && S.cur.room === roomId && S.cur.seat === seatCode) { toggle(); return; }
  load(roomId, seatCode, null, true);
}
function playRoom(roomId, worst) {
  const room = byId(roomId), list = (worst ? sortWorst(room) : room.seats).filter(s => s.audio).map(s => ({ room: roomId, seat: s.seat }));
  if (!list.length) { toast("No speech clips yet"); return; }
  load(roomId, list[0].seat, list, true);
}
const toggle = () => { if (!curSeat()) return; audio.paused ? audio.play().catch(() => toast("Can’t play")) : audio.pause(); };
function step(d) {
  if (!S.queue.length) return;
  const i = S.qi + d;
  if (i < 0) { audio.currentTime = 0; return; }
  if (i >= S.queue.length) { audio.pause(); audio.currentTime = 0; return; }
  const q = S.queue[i]; load(q.room, q.seat, S.queue, true); S.qi = i;
}
const mmss = t => { t = Math.max(0, Math.round(t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

function renderPlayer() {
  const s = curSeat(), room = curRoom(), playing = !audio.paused && !!s;
  $("#player").innerHTML = `
    <div class="transport">
      <button class="tbtn skip" data-act="prev" aria-label="Previous">${I.prev}</button>
      <button class="tbtn play" data-act="toggle" aria-label="${playing ? "Pause" : "Play"}">${playing ? I.pause : I.play}</button>
      <button class="tbtn skip" data-act="next" aria-label="Next">${I.next}</button>
    </div>
    ${s ? `<button class="capsule" data-act="np" aria-label="Now playing">
      <div class="tile" style="background:${rc(s)}">${s.seat}</div>
      <div class="meta"><div class="t1">Seat ${s.seat} · ${place(s, room)}</div><div class="t2">${esc(rname(room))} · ${s.dist} m</div></div>
      <div class="times"><span id="te">0:00</span><br><span id="tr">−0:00</span></div>
      <div class="bar"><i id="pb"></i></div></button>`
      : `<div class="capsule empty">${I.mark.replace(/bm/g, "bmp")}</div>`}
    <div class="vol">${I.vol}<input type="range" id="vol" min="0" max="1" step=".01" value="${audio.volume}" aria-label="Volume" style="--v:${audio.volume * 100}%"></div>`;
}
function tick() {
  const s = curSeat(), d = audio.duration || (s && s.dur) || 0, t = audio.currentTime, p = d ? t / d : 0;
  const pb = $("#pb"); if (pb) pb.style.width = p * 100 + "%";
  const te = $("#te"), tr = $("#tr"); if (te) { te.textContent = mmss(t); tr.textContent = "−" + mmss(d - t); }
  const bars = $$("#np .scrub i"); const n = Math.round(p * bars.length);
  bars.forEach((b, i) => b.classList.toggle("d", i < n));
  const a = $("#npe"), b = $("#npr"); if (a) { a.textContent = mmss(t); b.textContent = "−" + mmss(d - t); }
}
function sync() {
  const playing = !audio.paused && !!curSeat();
  document.body.classList.toggle("paused", !playing);
  $("#np").classList.toggle("paused", !playing);
  $$("[data-seat]").forEach(el => el.classList.toggle("on", !!S.cur && el.dataset.room === S.cur.room && el.dataset.seat === S.cur.seat));
  const pb = $('#player [data-act="toggle"]'); if (pb) { pb.innerHTML = playing ? I.pause : I.play; pb.setAttribute("aria-label", playing ? "Pause" : "Play"); }
  const nb = $('#np [data-act="toggle"]'); if (nb) nb.innerHTML = playing ? I.pause : I.play;
  $$(".chart .ln").forEach(l => l.classList.toggle("on", !!S.cur && l.dataset.seat === S.cur.seat && l.dataset.room === S.cur.room));
}
audio.addEventListener("timeupdate", tick);
audio.addEventListener("play", sync); audio.addEventListener("pause", sync);
audio.addEventListener("ended", () => step(1));
audio.addEventListener("error", () => { if (audio.getAttribute("src")) toast("Audio missing"); });

/* ---------- now playing ---------- */
function renderNP() {
  const np = $("#np"), s = curSeat(), room = curRoom();
  if (!s) { np.innerHTML = ""; openNP(false); return; }
  const T = room.targets, h = roomHue(room.rt60);
  const col = getComputedStyle(document.documentElement).getPropertyValue("--" + (s.rating ? s.rating.toLowerCase() : "pend")).trim();
  const gauge = (v, lo, hi, tgt, higherBetter = true) => v == null ? { miss: false, fill: 0, tick: clamp((tgt - lo) / (hi - lo)) * 100 } : {
    miss: higherBetter ? v < tgt : v > tgt, fill: clamp((v - lo) / (hi - lo)) * 100, tick: clamp((tgt - lo) / (hi - lo)) * 100 };
  const lines = [
    { lbl: "SNR", val: f1(s.snr), unit: "dB", ...gauge(s.snr, 0, 30, T.snrGood) },
    { lbl: "Clarity C50", val: sgn(s.c50), unit: "dB", ...gauge(s.c50, -6, 9, T.c50Good) },
    { lbl: "Reverb RT60", val: f2(s.rt60), unit: "s", ...gauge(s.rt60, 0, 1.6, T.rt60Max, false) },
  ];
  if (s.noiseDba != null) lines.push({ lbl: "Noise", val: f1(s.noiseDba), unit: "dB(A)", ...gauge(s.noiseDba, 20, 65, 35, false) });
  const hum = s.hum && s.hum.length;
  np.innerHTML = `
    <div class="np-bg" style="--c1:${col};--c2:hsl(${h} 80% 50%);--c3:hsl(${(h + 70) % 360} 80% 45%)"><i></i><i></i><i></i></div>
    <div class="np-grab" aria-hidden="true"></div>
    <button class="np-close" data-act="close-np" aria-label="Close">${I.down}</button>
    <div class="np-in">
      <div class="np-left">
        <div class="tile" style="background:linear-gradient(150deg, ${col}, color-mix(in srgb, ${col} 60%, #fff))">${s.seat}</div>
        <h2>${place(s, room)}</h2><div class="sub">${esc(rname(room))} · ${s.dist} m</div>
        <div class="scrub" id="scrub">${(s.wave || []).map(v => `<i style="height:${6 + v * 94}%"></i>`).join("")}</div>
        <div class="scrub-t"><span id="npe">0:00</span><span id="npr">−0:00</span></div>
        <div class="np-ctl">
          <button class="tbtn" data-act="prev" aria-label="Previous">${I.prev}</button>
          <button class="tbtn play" data-act="toggle" aria-label="Play or pause">${audio.paused ? I.play : I.pause}</button>
          <button class="tbtn" data-act="next" aria-label="Next">${I.next}</button>
        </div>
      </div>
      <div class="lines">
        ${lines.map(l => `<div class="line ${l.miss ? "miss" : ""}"><div class="row"><div class="hero num">${l.val}<span class="unit">${l.unit}</span></div><div class="lbl">${l.lbl}</div></div>
          <div class="gauge"><i style="width:${l.fill}%"></i><b style="left:${l.tick}%"></b></div></div>`).join("")}
        <div class="line ${hum ? "miss" : ""}"><div class="row"><div class="hero num">${hum ? s.hum[0] + `<span class="unit">Hz</span>` : "Clean"}</div><div class="lbl">${hum ? "Fan hum" : "No hum"}</div></div></div>
      </div>
    </div>`;
  tick();
}
const npEl = $("#np");
let dragging = false;
const seek = e => { const el = $("#scrub"); if (!el) return; const r = el.getBoundingClientRect(); const p = clamp((e.clientX - r.left) / r.width); if (audio.duration) audio.currentTime = p * audio.duration; };
npEl.addEventListener("pointerdown", e => { if (e.target.closest("#scrub")) { dragging = true; npEl.setPointerCapture(e.pointerId); seek(e); } });
npEl.addEventListener("pointermove", e => { if (dragging) seek(e); });
npEl.addEventListener("pointerup", () => { dragging = false; });
/* swipe down to close (touch) */
let dragY = null;
npEl.addEventListener("touchstart", e => { if (npEl.scrollTop > 0 || e.target.closest("#scrub, button")) return; dragY = e.touches[0].clientY; }, { passive: true });
npEl.addEventListener("touchmove", e => { if (dragY == null) return; const dy = e.touches[0].clientY - dragY; if (dy > 0) { npEl.style.transition = "none"; npEl.style.transform = `translateY(${dy}px)`; } }, { passive: true });
npEl.addEventListener("touchend", e => { if (dragY == null) return; const dy = e.changedTouches[0].clientY - dragY; dragY = null; npEl.style.transition = ""; npEl.style.transform = ""; if (dy > 120) openNP(false); });
function openNP(o) { npEl.classList.toggle("open", o); npEl.setAttribute("aria-hidden", !o); }

/* ---------- sidebar ---------- */
function renderSide() {
  const [v, id] = S.route;
  const it = (k, ic, name, href) => `<button class="nav-item" data-nav="${href}" ${v === k || (k === "rooms" && v === "room") ? 'aria-current="page"' : ""}>${I[ic]}<span>${name}</span></button>`;
  const mid = (USER[0] && (USER.find(r => r.id === S.roomId) || USER[0]).id) || "";
  $("#side").innerHTML = `<div class="brand">${I.mark}<span>Backbench</span></div>
    ${it("rooms", "rooms", "Rooms", "#/rooms")}${it("map", "map", "Map", `#/map/${S.roomId}`)}${it("signals", "wave", "Signals", `#/signals/${S.roomId}`)}${it("compare", "cmp", "Compare", "#/compare")}${it("measure", "rec", "Measure", `#/measure/${mid}`)}
    <div class="nav-label">Rooms</div>
    ${ROOMS.map(r => `<button class="nav-item nav-room" data-nav="#/room/${r.id}" ${v === "room" && id === r.id ? 'aria-current="page"' : ""}><div class="mini">${cover(r)}</div><div><span>${esc(rname(r))}</span><small>${r.rt60 ? f2(r.rt60) + " s" : r.editable ? `${r.seats.length}/${r.plan.length} measured` : ""}</small></div></button>`).join("")}`;
}

/* ---------- views ---------- */
const shelf = (title, inner, cls = "") => `<div class="shelf-head"><h2>${title}</h2><div class="chev"><button data-shelf="-1" aria-label="Back">${I.l}</button><button data-shelf="1" aria-label="Forward">${I.r}</button></div></div><div class="shelf ${cls}">${inner}</div>`;
const roomSub = r => {
  const rated = r.seats.filter(s => s.rating), good = rated.filter(s => s.rating === "Good").length;
  if (!r.seats.length) return `${r.rows * r.cols} seats`;
  return `${r.rt60 ? f2(r.rt60) + " s · " : ""}${good}/${r.seats.length} good`;
};
const roomCard = r => `<button class="card" data-nav="#/room/${r.id}"><div class="art">${cover(r)}${r.tag !== "Recorded" ? `<span class="pill">${esc(r.tag)}</span>` : ""}${r.seats.some(s => s.audio) ? `<span class="playfab" data-play-room="${r.id}" role="button" aria-label="Play">${I.play}</span>` : ""}</div><div class="t1">${esc(rname(r))}</div><div class="t2">${roomSub(r)}</div></button>`;
const seatCard = (r, s) => `<button class="card seatcard" data-seat="${s.seat}" data-room="${r.id}"><div class="art" style="background:linear-gradient(150deg,${rc(s)},color-mix(in srgb,${rc(s)} 62%,#fff))"><span class="corner">${esc(rname(r))}</span><span class="big">${s.seat}</span><span class="playfab">${I.play}</span></div><div class="t1">${place(s, r)}</div><div class="t2">${f1(s.snr)} dB · ${s.dist} m</div></button>`;
const fixCard = (r, f) => `<button class="fix ${f.id}" data-nav="#/room/${r.id}">${I[f.id]}<div><div class="t1">${f.title}</div><div class="t2">${esc(rname(r))} · ${f.stat}</div></div></button>`;

function viewRooms() {
  const top = ROOMS.flatMap(r => r.seats.filter(s => s.rating && s.audio).map(s => [r, s])).sort((a, b) => rk(b[1]) - rk(a[1]) || b[1].c50 - a[1].c50).slice(0, 8);
  const fixes = ROOMS.flatMap(r => r.recs.map(f => [r, f]));
  return `<div class="view"><div class="head"><h1 class="title">Rooms</h1></div>
    ${shelf("Recently measured", ROOMS.map(roomCard).join("") + `<button class="card add" data-act="add"><div class="art">${I.plus}</div><div class="t1">Add room</div><div class="t2">&nbsp;</div></button>`)}
    ${top.length ? shelf("Top seats", top.map(([r, s]) => seatCard(r, s)).join("")) : ""}
    ${fixes.length ? shelf("Fixes", fixes.map(([r, f]) => fixCard(r, f)).join(""), "fixes") : ""}</div>`;
}

function viewRoom(id) {
  const r = byId(id), T = r.targets, n = r.seats.length, h = roomHue(r.rt60);
  const rated = r.seats.filter(s => s.rating), good = rated.filter(s => s.rating === "Good").length;
  const snr = mean(vals(r.seats, "snr")), c50 = mean(vals(r.seats, "c50")), dba = mean(vals(r.seats, "noiseDba"));
  const rate = (v, f, g) => v == null ? "var(--pend)" : v >= g ? "var(--good)" : v >= f ? "var(--fair)" : "var(--poor)";
  const stat = (k, v, u, frac, color) => `<div class="stat"><div class="k">${k}</div><div class="v num">${v}<span class="unit">${u}</span></div><div class="meter"><i style="width:${clamp(frac || 0) * 100}%;background:${color}"></i></div></div>`;
  const rows = r.seats.map(s => `<button class="tr" data-seat="${s.seat}" data-room="${r.id}">
      <div class="idx" style="background:${rc(s)}">${s.seat}<span class="pl">${I.play}</span><span class="eq"><i></i><i></i><i></i><i></i></span></div>
      <div class="nm"><b>${place(s, r)}</b><small>${s.dist} m</small></div>
      <div class="clar"><i style="width:${clarity(s, T) * 100}%;background:${rc(s)}"></i></div>
      <div class="v num">${f1(s.snr)}<span class="unit">dB</span></div><div class="v c5 num">${sgn(s.c50)}<span class="unit">dB</span></div><div class="v rt num">${f2(s.rt60)}<span class="unit">s</span></div>
      <div class="dot" style="background:${rc(s)}" role="img" aria-label="${s.rating || "Unrated"}"></div></button>`).join("");
  const measure = r.editable ? `<button class="btn soft" data-nav="#/measure/${r.id}">${I.rec}Measure</button>` : "";
  const playable = r.seats.some(s => s.audio);
  return `<div class="wash" style="--room-hue:${h}"></div><div class="view" style="--room-hue:${h}">
    <div class="room-top"><div class="art">${cover(r)}</div><div class="room-info">
      <div class="kicker">Room ${r.tag !== "Recorded" ? `<span class="pill">${esc(r.tag)}</span>` : ""}</div>
      <h1>${esc(rname(r))}</h1><div class="sub">${r.rt60 ? f2(r.rt60) + " s · " : ""}${r.rows * r.cols} seats${r.editable ? ` · ${n} measured` : ""}</div>
      <div class="actions">${playable ? `<button class="btn primary" data-play-room="${r.id}">${I.play}Play</button><button class="btn soft" data-play-room="${r.id}" data-worst="1">${I.worst}Worst first</button>` : ""}${measure}${n ? `<button class="round" data-act="csv" data-room="${r.id}" aria-label="Download CSV">${I.dl}</button>` : ""}</div></div></div>
    ${n ? `<div class="stats">
      ${stat("RT60", f2(r.rt60), "s", r.rt60 == null ? 0 : 1 - clamp(r.rt60 - T.rt60Max), r.rt60 == null ? "var(--pend)" : r.rt60 <= T.rt60Max ? "var(--good)" : "var(--poor)")}
      ${stat("SNR", f1(snr), "dB", snr / 25, rate(snr, T.snrFair, T.snrGood))}
      ${stat("C50", sgn(c50), "dB", c50 == null ? 0 : (c50 + 3) / 12, rate(c50, T.c50Fair, T.c50Good))}
      ${stat("Good", `${good}/${n}`, "", n ? good / n : 0, "var(--good)")}
      ${dba != null ? stat("Noise", f1(dba), "dB(A)", 1 - clamp((dba - 35) / 20), dba <= 35 ? "var(--good)" : "var(--poor)") : ""}</div>
    <div class="tracks"><div class="tr-head"><span>#</span><span>Seat</span><span class="clar">Clarity</span><span style="text-align:right">SNR</span><span class="c5" style="text-align:right">C50</span><span class="rt" style="text-align:right">RT60</span><span></span></div>${rows}</div>`
    : `<div class="empty">${I.rec}<div>No seats measured yet</div></div>`}
    ${n ? finder(r) : ""}
    ${r.recs.length ? shelf("Fixes", r.recs.map(f => fixCard(r, f)).join(""), "fixes") : ""}</div>`;
}

const METRICS = [["rating", "Rating"], ["snr", "SNR"], ["c50", "C50"], ["noise", "Noise"]];
function roomSeg(view, id, list = ROOMS) {
  return `<div class="seg rooms-seg"><span class="thumb"></span>${list.map(r => `<button data-nav="#/${view}/${r.id}" aria-pressed="${r.id === id}">${esc(rname(r))}</button>`).join("")}</div>`;
}
function metricColor(s, T, m) {
  if (m === "rating") return rc(s);
  if (m === "snr") return s.snr == null ? "var(--pend)" : scaleColor(t01(s.snr, T.snrFair, T.snrGood));
  if (m === "c50") return s.c50 == null ? "var(--pend)" : scaleColor(t01(s.c50, T.c50Fair, T.c50Good));
  if (s.noiseDba != null) return scaleColor(1 - clamp((s.noiseDba - 35) / 15));
  return s.noiseRel == null ? "var(--pend)" : scaleColor(1 - clamp(s.noiseRel / 6));
}
function viewMap(id) {
  const r = byId(id), T = r.targets, m = S.metric;
  const at = {}; r.seats.forEach(s => { at[s.row + "-" + s.col] = s; });
  let grid;
  if (small(r)) {
    const cell = (row, col) => {
      const s = at[row + "-" + col];
      if (!s) { const e = S.fill && canFill(r) && estimate(r, row, col); return e ? `<div class="seat est" style="--est:${metricColor(e, T, m)}"><span class="code">${code(row, col)}</span></div>` : `<div class="seat off"><span class="code">${code(row, col)}</span></div>`; }
      let big, unit = "";
      if (m === "rating") big = `<span class="word">${s.rating || "–"}</span>`;
      else if (m === "snr") { big = f1(s.snr); unit = "dB"; }
      else if (m === "c50") { big = sgn(s.c50); unit = "dB"; }
      else if (s.noiseDba != null) { big = f1(s.noiseDba); unit = "dB(A)"; }
      else { big = s.noiseRel == null ? "–" : (s.noiseRel > 0 ? "+" : "") + f1(s.noiseRel); unit = "dB"; }
      const bg = metricColor(s, T, m);
      return `<button class="seat" data-seat="${s.seat}" data-room="${r.id}" style="background:linear-gradient(150deg,${bg},color-mix(in srgb,${bg} 72%,#fff))">
        <span class="code">${s.seat}</span><span class="eq"><i></i><i></i><i></i><i></i></span>
        <span><span class="val num">${big}<span class="unit">${unit}</span></span><br><span class="dm">${s.dist} m</span></span></button>`;
    };
    let cells = "";
    for (let row = 1; row <= r.rows; row++) for (let col = 1; col <= r.cols; col++) cells += cell(row, col);
    grid = `<div class="grid" style="grid-template-columns:repeat(${r.cols},1fr)">${cells}</div>`;
  } else {
    grid = denseGrid(r, (row, col) => {
      const s = at[row + "-" + col];
      return s ? `<button class="dc" data-seat="${s.seat}" data-room="${r.id}" style="background:${metricColor(s, T, m)}" aria-label="${s.seat}">${r.cols <= 14 ? `<span>${s.seat}</span>` : ""}</button>` : (() => { const e = S.fill && canFill(r) && estimate(r, row, col); return e ? `<span class="dc est" style="--est:${metricColor(e, T, m)}"></span>` : `<span class="dc off"></span>`; })();
    });
  }
  return `<div class="view" style="--room-hue:${roomHue(r.rt60)}"><div class="head"><h1 class="title">Map</h1>${roomSeg("map", r.id)}</div>
    <div class="metric-row"><div class="seg metric"><span class="thumb"></span>${METRICS.map(([k, n]) => `<button data-metric="${k}" aria-pressed="${m === k}">${n}</button>`).join("")}</div>${canFill(r) ? `<button class="tog" data-act="fill" aria-pressed="${!!S.fill}" aria-label="Estimate unmeasured seats">${I.fill}<span>Estimate</span></button>` : ""}</div>
    <div class="stage ${small(r) ? "" : "wide-stage"}">${small(r) ? `<svg class="arcs" viewBox="0 0 200 200" preserveAspectRatio="none"><circle cx="100" cy="0" r="100"/><circle cx="100" cy="0" r="100"/><circle cx="100" cy="0" r="100"/></svg>` : ""}
      ${small(r) ? `<div class="teacher">Teacher</div>` : ""}${grid}
      ${m === "rating" ? "" : `<div class="scale">Poor<i></i>Good</div>`}</div></div>`;
}
/* rows × cols grid with row letters, shared by Map (large rooms) and Measure */
function denseGrid(r, cellFn, extra = "") {
  let html = "";
  for (let row = 1; row <= r.rows; row++) {
    html += `<span class="rl">${rowL(row)}</span>`;
    for (let col = 1; col <= r.cols; col++) html += cellFn(row, col);
  }
  return `<div class="dense-wrap"><div class="dense-in" style="--cols:${r.cols}"><div class="teacher dense-teacher">Teacher</div><div class="dense ${r.cols > 14 ? "tight" : ""} ${extra}" style="--cols:${r.cols}">${html}</div></div></div>`;
}

/* charts */
let W = 520, Hh = 220;
const M = { l: 34, r: 12, t: 10, b: 24 };
const px = (v, a, b) => M.l + (v - a) / (b - a) * (W - M.l - M.r);
const py = (v, a, b) => Hh - M.b - (v - a) / (b - a) * (Hh - M.t - M.b);
const path = pts => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
const lab = (x, y, t, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${t}</text>`;

function decayChart(r) {
  const withEdc = r.seats.filter(s => s.edc && s.edc.t.length);
  if (!withEdc.length) return "";
  // measured EDCs stop where the clap meets the noise floor; the dashed line is the RT60 extrapolation to -60 dB
  const tmax = Math.min(2.5, Math.max(.3, ...withEdc.map(s => s.edc.t[s.edc.t.length - 1]), r.rt60 ? r.rt60 * 1.08 : 0));
  const stepT = tmax <= .5 ? .1 : tmax <= 1.2 ? .25 : .5;
  const g = [0, -20, -40, -60].map(v => `<line class="grid-l" x1="${M.l}" x2="${W - M.r}" y1="${py(v, -65, 2)}" y2="${py(v, -65, 2)}"/>${lab(M.l - 6, py(v, -65, 2) + 3, minus(v), "end")}`).join("");
  const xs = Array.from({ length: Math.floor(tmax / stepT + 1e-6) + 1 }, (_, i) => +(i * stepT).toFixed(2)).map(v => lab(px(v, 0, tmax), Hh - 6, v ? v + " s" : "0")).join("");
  const ext = r.rt60 ? `<path class="ref" d="${path([[px(0, 0, tmax), py(0, -65, 2)], [px(r.rt60, 0, tmax), py(-60, -65, 2)]])}"/>` : "";
  const l = withEdc.map(s => `<path class="ln" data-seat="${s.seat}" data-room="${r.id}" style="stroke:${rc(s)}" d="${path(s.edc.t.map((t, i) => [px(Math.min(t, tmax), 0, tmax), py(s.edc.db[i], -65, 2)]))}"/>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${Hh}">${g}${xs}${ext}${l}</svg>`;
}
function distanceChart(r) {
  const P = r.seats.filter(s => s.speechBand != null);
  if (P.length < 2 || new Set(P.map(s => s.dist)).size < 2) return null;
  const d = P.map(s => s.dist), L = P.map(s => s.speechBand);
  const near = P.reduce((a, b) => b.dist < a.dist ? b : a), ref = x => near.speechBand - 20 * Math.log10(x / near.dist);
  const dmin = Math.min(...d) * .85, dmax = Math.max(...d) * 1.15, lx = Math.log2;
  const ys = [...L, ref(dmin), ref(dmax)], y0 = Math.floor(Math.min(...ys) - 2), y1 = Math.ceil(Math.max(...ys) + 2);
  const X = v => px(lx(v), lx(dmin), lx(dmax)), Y = v => py(v, y0, y1);
  const sx = mean(d.map(lx)), sy = mean(L);
  const slope = d.reduce((a, v, i) => a + (lx(v) - sx) * (L[i] - sy), 0) / d.reduce((a, v) => a + (lx(v) - sx) ** 2, 0);
  const fit = x => sy + slope * (lx(x) - sx);
  const ticks = [1, 2, 4, 8, 16, 32].filter(v => v > dmin && v < dmax).map(v => lab(X(v), Hh - 6, v + " m")).join("");
  const grid = [0, 1, 2, 3].map(i => { const v = y0 + (y1 - y0) * i / 3; return `<line class="grid-l" x1="${M.l}" x2="${W - M.r}" y1="${Y(v)}" y2="${Y(v)}"/>${lab(M.l - 6, Y(v) + 3, minus(Math.round(v)), "end")}`; }).join("");
  const pts = P.map(s => `<circle class="pt" cx="${X(s.dist)}" cy="${Y(s.speechBand)}" r="6" style="fill:${rc(s)}"/>`).join("");
  return { slope, svg: `<svg class="chart" viewBox="0 0 ${W} ${Hh}">${grid}${ticks}
    <path class="ref" d="${path([[X(dmin), Y(ref(dmin))], [X(dmax), Y(ref(dmax))]])}"/>
    <path d="${path([[X(dmin), Y(fit(dmin))], [X(dmax), Y(fit(dmax))]])}" fill="none" style="stroke:var(--text);stroke-width:2.5;stroke-linecap:round"/>${pts}</svg>` };
}
function noiseChart(r) {
  const ns = r.noiseSpectrum; if (!ns) return null;
  W = 1040; Hh = 300; // drawn for the full-width panel, so labels stay the same size as the half-width charts
  try { return noiseSvg(r, ns); } finally { W = 520; Hh = 220; }
}
function noiseSvg(r, ns) {
  const lo = Math.min(...ns.db), hi = Math.max(...ns.db), y0 = Math.floor(lo - 3), y1 = Math.ceil(hi + 3);
  const X = f => px(Math.log10(f), Math.log10(40), Math.log10(8000)), Y = v => py(v, y0, y1);
  const pts = ns.f.map((f, i) => [X(f), Y(ns.db[i])]);
  const hums = [...new Set(r.seats.flatMap(s => s.hum))].sort((a, b) => a - b);
  const humL = hums.map(f => `<line x1="${X(f)}" x2="${X(f)}" y1="${M.t}" y2="${Hh - M.b}" stroke="var(--poor)" stroke-width="1.5" stroke-dasharray="2 4"/>${lab(X(f), M.t + 9, f)}`).join("");
  const ticks = [100, 1000, 8000].map(f => lab(X(f), Hh - 6, f >= 1000 ? f / 1000 + " k" : f)).join("");
  return { hums, svg: `<svg class="chart" viewBox="0 0 ${W} ${Hh}"><defs><linearGradient id="nf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(var(--h) 80% 60%)" stop-opacity=".45"/><stop offset="1" stop-color="hsl(var(--h) 80% 60%)" stop-opacity="0"/></linearGradient></defs>
    <rect x="${X(300)}" y="${M.t}" width="${X(3400) - X(300)}" height="${Hh - M.t - M.b}" rx="6" style="fill:var(--good)" fill-opacity=".12"/>
    <path d="${path(pts)}L${X(8000)} ${Y(y0)}L${X(40)} ${Y(y0)}Z" fill="url(#nf)"/>
    <path d="${path(pts)}" fill="none" style="stroke:var(--text);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round"/>${humL}${ticks}</svg>` };
}
/* which RT60 method most seats used (T30 needs a 45 dB clap, EDT only 15 dB); shown so EDT is never mistaken for T30 */
function method(r) {
  const c = {}; r.seats.forEach(s => { if (s.rt60Method) c[s.rt60Method] = (c[s.rt60Method] || 0) + 1; });
  return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || "";
}
function viewSignals(id) {
  const r = byId(id), h = roomHue(r.rt60), decay = decayChart(r), dist = distanceChart(r), noise = noiseChart(r);
  const panel = (k, big, svg, cls = "") => `<div class="panel ${cls}" style="--h:${h}"><div class="k">${k}</div><div class="big num">${big}</div>${svg}</div>`;
  const model = modelPanel(r, h), any = decay || dist || noise || model;
  return `<div class="view"><div class="head"><h1 class="title">Signals</h1>${roomSeg("signals", r.id)}</div>
    ${any ? `<div class="sig">
      ${decay ? panel(`Decay${method(r) ? " · " + method(r) : ""}`, `${f2(r.rt60)}<span class="unit">s</span>`, decay) : ""}
      ${dist ? panel("Distance", `${sgn(dist.slope)}<span class="unit">dB / doubling</span>`, dist.svg) : ""}
      ${noise ? panel("Noise", noise.hums.length ? `${noise.hums[0]}<span class="unit">Hz hum</span>` : "Clean", noise.svg, "wide") : ""}
      ${model}</div>`
      : `<div class="empty">${I.wave}<div>No clips yet</div></div>`}</div>`;
}

/* ---------- measure ---------- */
function viewMeasure(id, sel) {
  if (!SERVER.on) return `<div class="view"><div class="head"><h1 class="title">Measure</h1></div>
    <div class="empty">${I.rec}<div>Start the server to add recordings</div><code>python app/server.py</code></div></div>`;
  if (!USER.length) return `<div class="view"><div class="head"><h1 class="title">Measure</h1></div>
    <div class="empty">${I.rec}<div>No rooms yet</div><button class="btn primary" data-act="new-room">${I.plus}New room</button></div></div>`;
  const r = USER.find(x => x.id === id) || USER[0];
  S.roomId = r.id;
  const plan = {}; r.plan.forEach(p => { plan[p.seat] = p; });
  const res = {}; r.seats.forEach(s => { res[s.seat] = s; });
  const done = r.plan.filter(p => clipCount(p) === 3).length, total = r.plan.length;
  const C = 2 * Math.PI * 22, frac = total ? done / total : 0;
  const grid = denseGrid(r, (row, col) => {
    const c = code(row, col), p = plan[c], s = res[c];
    const st = !p ? "off" : clipCount(p) === 3 ? "done" : clipCount(p) ? "part" : "plan";
    const bg = st === "done" ? `style="background:${rc(s)}"` : st === "part" ? `style="--fill:${clipCount(p) / 3 * 100}%"` : "";
    return `<button class="dc pc ${st} ${c === sel ? "sel" : ""}" data-pick="${c}" ${bg} aria-label="${c}">${r.cols <= 14 ? `<span>${c}</span>` : ""}</button>`;
  }, "measure");
  return `<div class="view measure ${sel ? "has-sel" : ""}"><div class="head"><h1 class="title">Measure</h1>
      <div class="head-r">${roomSeg("measure", r.id, USER)}<button class="round" data-act="details" aria-label="Room details">${I.sliders}</button><button class="round" data-act="dup" aria-label="New condition">${I.copy}</button><button class="round" data-act="new-room" aria-label="New room">${I.plus}</button></div></div>
    <div class="mgrid">
      <div class="mleft">
        <div class="progress">
          <svg viewBox="0 0 52 52" class="ring"><circle cx="26" cy="26" r="22" class="ring-bg"/><circle cx="26" cy="26" r="22" class="ring-fg" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - frac)}"/></svg>
          <div><div class="pbig num">${done}<span class="unit">/ ${total}</span></div><div class="psub">${esc(rname(r))} · ${r.rows * r.cols} seats</div></div>
          <a class="btn soft" href="#/room/${r.id}">Open</a>
        </div>
        ${howto()}
        ${grid}
        <button class="link danger" data-act="del-room">Delete room</button>
      </div>
      ${sel ? seatPanel(r, sel, plan[sel], res[sel]) : `<aside class="mpanel idle"><div>${I.map}<span>Pick a seat</span></div></aside>`}
    </div></div>`;
}
function seatPanel(r, c, p, s) {
  if (!p) return "";
  const busy = S.busy[r.id + c] || {};
  const clips = KINDS.map(([k, name, hint, icon]) => {
    const has = p.clips[k], b = busy[k];
    return `<label class="clip ${has ? "has" : ""} ${b ? "busy" : ""}">
      <input type="file" accept="audio/*,video/*,.m4a,.wav,.mp3,.aac,.caf,.ogg,.webm,.flac" data-upload="${k}" hidden ${b ? "disabled" : ""}>
      <span class="ci">${I[icon]}</span><span class="cn">${name}<small>${hint}</small></span>
      ${b ? `<span class="spin"></span>` : has ? `<span class="cs ok">${I.check}</span><button class="cs del" data-del-clip="${k}" aria-label="Delete ${name}">${I.x}</button>` : `<span class="cs add">${I.plus}</span>`}
    </label>`;
  }).join("");
  const tile = s ? rc(s) : "var(--bg-hover)";
  return `<aside class="mpanel" aria-label="Seat ${c}">
    <button class="mp-close" data-nav="#/measure/${r.id}" aria-label="Close">${I.x}</button>
    <div class="mp-head"><div class="mp-tile ${s && s.rating ? "rated" : ""}" style="background:${tile}">${c}</div>
      <div><b>${place(p, r)}</b><label class="dist"><input type="number" inputmode="decimal" step="0.1" min="0.2" max="100" value="${p.dist}" data-dist aria-label="Distance to teacher"><span>m</span></label></div></div>
    <div class="clips">${clips}</div>
    <label class="meter-in">${I.meter}<span>Sound meter</span><input type="number" inputmode="decimal" step="0.5" min="10" max="120" data-cal placeholder="dB(A)" value="${(r.cal || r.calPending) && (r.cal || r.calPending).seat === c ? (r.cal || r.calPending).dba : ""}" aria-label="Sound meter reading, dB(A)"></label>
    ${s ? `<div class="mp-res">
      <div><span class="k">SNR</span><b class="num">${f1(s.snr)}</b></div>
      <div><span class="k">C50</span><b class="num">${sgn(s.c50)}</b></div>
      <div><span class="k">RT60</span><b class="num">${f2(s.rt60)}</b></div>
      ${s.audio ? `<button class="mp-play" data-seat="${c}" data-room="${r.id}" aria-label="Play">${I.play}</button>` : ""}
    </div>` : ""}
    <button class="link danger" data-act="unplan">Remove seat</button>
  </aside>`;
}
const EXT = { "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a", "audio/aac": "aac", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav", "audio/ogg": "ogg", "audio/webm": "webm", "audio/flac": "flac", "video/quicktime": "mov", "video/mp4": "mp4", "audio/x-caf": "caf" };
async function upload(kind, file) {
  const [, id, seat] = S.route3;
  const ext = ((file.name.match(/\.([a-z0-9]{2,5})$/i) || [])[1] || EXT[file.type] || "m4a").toLowerCase();
  const key = id + seat;
  S.busy[key] = { ...(S.busy[key] || {}), [kind]: true }; route(true);
  try { putRoom(await api("PUT", `/api/rooms/${id}/seats/${seat}/${kind}?ext=${ext}`, file, true)); }
  catch (e) { toast(e.message); }
  delete S.busy[key][kind]; route(true);
}

/* ---------- sheets ---------- */
function openSheet(html) { const sc = $("#scrim"); sc.innerHTML = html; sc.hidden = false; }
const closeSheet = () => { $("#scrim").hidden = true; };
function newRoomSheet() {
  const stepper = (name, label, v) => `<div class="step"><span>${label}</span><div class="stepper"><button type="button" data-step="${name}:-1" aria-label="Fewer">−</button><input name="${name}" type="number" inputmode="numeric" min="1" max="40" value="${v}"><button type="button" data-step="${name}:1" aria-label="More">+</button></div></div>`;
  const field = (name, label, v) => `<label class="sp"><span>${label}</span><input name="${name}" type="number" inputmode="decimal" step="0.05" min="0.3" value="${v}"><i>m</i></label>`;
  openSheet(`<form class="sheet form" id="newroom" autocomplete="off"><h3>New room</h3>
    <input class="field" name="name" placeholder="Name" maxlength="40" required>
    ${stepper("rows", "Rows", 3)}${stepper("cols", "Seats per row", 3)}
    <div class="total"><b class="num" id="nr-total">9</b> seats</div>
    <details><summary>Spacing</summary><div class="spacing">${field("firstRow", "To first row", 2)}${field("rowPitch", "Between rows", .9)}${field("seatPitch", "Between seats", .55)}</div></details>
    <button class="btn primary wide" type="submit">Create</button></form>`);
  setTimeout(() => { const f = $("#newroom [name=name]"); if (f && matchMedia("(hover: hover)").matches) f.focus(); }, 50);
}
function nrTotal() { const f = $("#newroom"); if (!f) return; $("#nr-total").textContent = (+f.rows.value || 0) * (+f.cols.value || 0); }

/* ---------- room name, geometry, estimates ---------- */
function rname(r) { return r.condition ? `${r.name} · ${r.condition}` : r.name; }
const pos = (r, row, col) => { const L = r.layout || { firstRow: 2, rowPitch: .9, seatPitch: .55 }; return [(col - (r.cols + 1) / 2) * L.seatPitch, L.firstRow + (row - 1) * L.rowPitch]; };
/* inverse-distance-weighted estimate for an unmeasured seat (shown hatched, never used in rankings) */
function idw(r, row, col, key) {
  const pts = r.seats.filter(s => s[key] != null); if (pts.length < 3) return null;
  const [x, y] = pos(r, row, col); let w = 0, v = 0;
  for (const s of pts) { const [sx, sy] = pos(r, s.row, s.col); const d2 = (x - sx) ** 2 + (y - sy) ** 2; if (d2 < 1e-6) return s[key]; w += 1 / d2; v += s[key] / d2; }
  return v / w;
}
const rateOf = (snr, c50, T) => snr == null || c50 == null ? null : snr >= T.snrGood && c50 >= T.c50Good ? "Good" : snr >= T.snrFair && c50 >= T.c50Fair ? "Fair" : "Poor";
function estimate(r, row, col) {
  const e = { snr: idw(r, row, col, "snr"), c50: idw(r, row, col, "c50"), noiseRel: idw(r, row, col, "noiseRel"), noiseDba: idw(r, row, col, "noiseDba") };
  e.rating = rateOf(e.snr, e.c50, r.targets);
  return e.snr == null && e.c50 == null && e.noiseRel == null ? null : e;
}
const canFill = r => r.seats.length >= 3 && r.seats.length < r.rows * r.cols;

/* ---------- seating (the "seating optimization" in the project title) ---------- */
function finder(r) {
  const T = r.targets, rated = r.seats.filter(s => s.rating);
  if (rated.length < 2) return "";
  const top = (arr, f) => [...arr].sort(f).slice(0, 3);
  const hearing = top(rated, (a, b) => clarity(b, T) - clarity(a, T) || a.dist - b.dist);
  const lang = top(rated, (a, b) => b.c50 - a.c50 || b.snr - a.snr);
  const quiet = top(r.seats.filter(s => s.noiseRel != null && s.snr != null), (a, b) => a.noiseRel - b.noiseRel || b.snr - a.snr);
  const avoid = top(rated.filter(s => s.rating === "Poor"), (a, b) => clarity(a, T) - clarity(b, T));
  const card = (cls, icon, title, list) => list.length ? `<div class="find ${cls}">${I[icon]}<div class="t1">${title}</div><div class="chips">${list.map(s => `<button class="chip" data-seat="${s.seat}" data-room="${r.id}" style="background:${rc(s)}">${s.seat}</button>`).join("")}</div></div>` : "";
  return shelf("Seating", card("ear", "ear", "Hearing difficulty", hearing) + card("lang", "lang", "Second language", lang) + card("focus", "focus", "Focus", quiet) + card("avoid", "avoid", "Avoid", avoid), "finds");
}

/* ---------- Sabine model ---------- */
// typical absorption coefficients around 500 Hz–1 kHz (textbook values; an estimate, not a measurement)
const MAT = {
  floor: { tile: ["Tiles / stone", .02], vinyl: ["Vinyl", .03], wood: ["Wood", .07], carpet: ["Carpet", .3] },
  ceiling: { plaster: ["Plaster / concrete", .03], wood: ["Wood", .08], metal: ["Metal sheet", .1], tiles: ["Acoustic tiles", .7] },
  walls: { plaster: ["Painted plaster", .03], brick: ["Brick", .04], wood: ["Wood panels", .1], boards: ["Soft boards", .3] },
};
const A_GLASS = .04, A_SEAT = .05, A_PERSON = .45, A_PANEL = .8;
function sabine(r) {
  const g = r.geom; if (!g || !g.L) return null;
  const V = g.L * g.W * g.H, Sf = g.L * g.W, Sw = Math.max(0, 2 * g.H * (g.L + g.W) - (g.glass || 0));
  const a = (k, def) => (MAT[k][g[k]] || [0, def])[1];
  const seats = r.rows * r.cols, people = g.people || seats;
  const A = Sf * a("floor", .02) + Sf * a("ceiling", .03) + Sw * a("walls", .03) + (g.glass || 0) * A_GLASS + seats * A_SEAT;
  const Ameas = r.rt60 ? .161 * V / r.rt60 : null, base = Ameas ?? A;
  const target = r.targets.rt60Max, need = .161 * V / target;
  return { V, rtModel: .161 * V / A, rtMeas: r.rt60, rtFull: .161 * V / (base + people * A_PERSON), people,
    panels: Math.max(0, (need - base) / (A_PANEL - a("walls", .03))), target };
}
function modelPanel(r, h) {
  const m = sabine(r);
  if (!m) return r.editable ? `<div class="panel wide model" style="--h:${h}"><div class="k">Model</div><div class="big">Sabine</div><button class="btn soft" data-act="details" style="margin-top:14px">${I.sliders}Room details</button></div>` : "";
  const max = Math.max(1.6, m.rtModel, m.rtMeas || 0) * 1.1;
  const bar = (k, v, cls = "") => v == null ? "" : `<div class="mbar ${cls}"><span class="ml">${k}</span><span class="mt"><i style="width:${clamp(v / max) * 100}%"></i></span><span class="mv num">${f2(v)}<span class="unit">s</span></span></div>`;
  const big = m.panels > .5 ? `${Math.ceil(m.panels)}<span class="unit">m² panels → ${m.target} s</span>` : `On target`;
  return `<div class="panel wide model" style="--h:${h}"><div class="k">Model · ${Math.round(m.V)} m³</div><div class="big num">${big}</div>
    <div class="mbars" style="--tgt:${(m.target / max).toFixed(3)}">${bar("Measured", m.rtMeas, "meas")}${bar("Sabine", m.rtModel)}${bar(`${m.people} students`, m.rtFull)}<b class="tgt"></b></div>
    <button class="link" data-act="details">${I.sliders} Room details</button></div>`;
}

/* ---------- compare (before / after, times of day) ---------- */
function pairFor() {
  const groups = {}; USER.forEach(r => { (groups[r.group] = groups[r.group] || []).push(r); });
  const g = Object.values(groups).find(x => x.length > 1);
  if (g) { const s = [...g].sort((a, b) => a.created - b.created); return [s[0].id, s[s.length - 1].id]; }
  return [ROOMS[0] && ROOMS[0].id, ROOMS[1] && ROOMS[1].id];
}
function delta(v, lowerBetter, unit, nd = 1) {
  if (v == null || isNaN(v)) return `<span class="dl">–</span>`;
  const good = lowerBetter ? v < 0 : v > 0, cls = Math.abs(v) < (nd === 2 ? .03 : .5) ? "" : good ? "up" : "down";
  return `<span class="dl ${cls} num">${v > 0 ? "+" : ""}${minus(v.toFixed(nd))}<span class="unit">${unit}</span></span>`;
}
function viewCompare(a, b) {
  if (ROOMS.length < 2) return `<div class="view"><div class="head"><h1 class="title">Compare</h1></div><div class="empty">${I.cmp}<div>Needs two rooms</div></div></div>`;
  if (!a || !b || !ROOMS.some(r => r.id === a) || !ROOMS.some(r => r.id === b)) [a, b] = pairFor();
  const A = byId(a), B = byId(b);
  const sel = (i, id) => `<select class="pick" data-cmp="${i}" aria-label="${i ? "After" : "Before"}">${ROOMS.map(r => `<option value="${r.id}" ${r.id === id ? "selected" : ""}>${esc(rname(r))}</option>`).join("")}</select>`;
  const shared = A.seats.filter(s => seatOf(B, s.seat)).map(s => [s, seatOf(B, s.seat)]);
  const m = (list, k) => { const p = list.filter(([x, y]) => x[k] != null && y[k] != null); return p.length ? mean(p.map(([x, y]) => y[k] - x[k])) : null; };
  const good = r => r.seats.filter(s => s.rating === "Good").length;
  const tile = (k, d) => `<div class="stat"><div class="k">${k}</div><div class="v">${d}</div></div>`;
  const rows = shared.map(([x, y]) => `<div class="cr"><div class="ctile"><i style="background:${rc(x)}">${x.seat}</i><i style="background:${rc(y)}">${y.seat}</i></div>
      <div class="cv"><small>SNR</small>${f1(x.snr)} → ${f1(y.snr)}</div>${delta(y.snr != null && x.snr != null ? y.snr - x.snr : null, false, "dB")}
      <div class="cv c5"><small>C50</small>${sgn(x.c50)} → ${sgn(y.c50)}</div><span class="c5">${delta(y.c50 != null && x.c50 != null ? y.c50 - x.c50 : null, false, "dB")}</span></div>`).join("");
  return `<div class="view"><div class="head"><h1 class="title">Compare</h1></div>
    <div class="cpick">${sel(0, A.id)}<button class="round" data-act="swap" aria-label="Swap">${I.cmp}</button>${sel(1, B.id)}</div>
    ${shared.length ? `<div class="stats">
      ${tile("SNR", delta(m(shared, "snr"), false, "dB"))}${tile("C50", delta(m(shared, "c50"), false, "dB"))}
      ${tile("RT60", delta(A.rt60 != null && B.rt60 != null ? B.rt60 - A.rt60 : null, true, "s", 2))}
      ${tile("Noise", delta(m(shared, "noiseBand"), true, "dB"))}
      ${tile("Good", `<span class="num">${good(A)} → ${good(B)}</span>`)}</div>
    <div class="clist">${rows}</div>` : `<div class="empty">${I.map}<div>No seats in common</div></div>`}</div>`;
}

/* ---------- recording guide ---------- */
function howto() {
  const st = (icon, t, s) => `<li><span class="hi">${I[icon]}</span><div><b>${t}</b><small>${s}</small></div></li>`;
  return `<details class="howto"><summary>${I.info}<span>How to record</span>${I.down}</summary><ol>
    ${st("rooms", "Empty room", "Speaker on the lectern, ~1.5 m high, fixed volume")}
    ${st("rec", "Same phone", "Noise cancelling off · ear height ~1.2 m")}
    ${st("wave", "Noise", "20 s of silence, fans on")}
    ${st("speech", "Speech", "Play the reference clip, fans on")}
    ${st("clap", "Pop", "Fans off · balloon pop (or 3 loud claps)")}
    ${st("meter", "Meter", "One sound-meter app reading at any seat")}
  </ol><a class="btn soft" href="ref/speech.m4a" download>${I.dl}Reference clip</a></details>`;
}

/* ---------- sheets: details, new condition ---------- */
function detailsSheet() {
  const r = USER.find(x => x.id === S.roomId) || USER.find(x => x.id === S.route3[1]); if (!r) return;
  const g = r.geom || {};
  const num = (n, label, v, unit, step = .1) => `<label class="sp"><span>${label}</span><input name="${n}" type="number" inputmode="decimal" step="${step}" min="0" value="${v ?? ""}"><i>${unit}</i></label>`;
  const pick = (k, label) => `<label class="sp"><span>${label}</span><select name="${k}">${Object.entries(MAT[k]).map(([v, [n]]) => `<option value="${v}" ${g[k] === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
  openSheet(`<form class="sheet form" id="details" data-room="${r.id}"><h3>Room details</h3>
    <div class="spacing">${num("L", "Length", g.L ?? 10, "m")}${num("W", "Width", g.W ?? 8, "m")}${num("H", "Height", g.H ?? 3.2, "m")}
    ${pick("floor", "Floor")}${pick("ceiling", "Ceiling")}${pick("walls", "Walls")}
    ${num("glass", "Windows", g.glass ?? 0, "m²", 1)}${num("fans", "Fans", g.fans ?? 0, "", 1)}${num("people", "Students", g.people ?? r.rows * r.cols, "", 1)}</div>
    <button class="btn primary wide" type="submit">Save</button></form>`);
}
function dupSheet() {
  const r = USER.find(x => x.id === S.route3[1]) || USER[0]; if (!r) return;
  const chips = ["Fans off", "Curtains", "Mic on", "Afternoon"].map(c => `<button type="button" class="chip soft" data-chip="${c}">${c}</button>`).join("");
  openSheet(`<form class="sheet form" id="dup" data-room="${r.id}"><h3>New condition</h3>
    <input class="field" name="condition" placeholder="Fans off" maxlength="30" required>
    <div class="chips wrap">${chips}</div>
    <button class="btn primary wide" type="submit">${I.copy}Copy ${esc(r.name)}</button></form>`);
}
function csv(r) {
  const cols = ["seat", "row", "col", "dist", "snr", "c50", "rt60", "rt60Method", "noiseRel", "noiseDba", "hum", "rating"];
  const cell = v => v == null ? "" : Array.isArray(v) ? v.join(" ") : String(v);
  const text = [cols.join(",")].concat(r.seats.map(s => cols.map(k => cell(s[k])).join(","))).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = rname(r).replace(/[^\w.-]+/g, "_") + ".csv";
  document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- router ---------- */
function route(keep) {
  const parts = (location.hash.replace(/^#\/?/, "") || "rooms").split("/").map(decodeURIComponent);
  const [v, id, seat, flag] = parts;
  const prev = S.route;
  S.route = [v, id]; S.route3 = [v, id, seat];
  if (id && ROOMS.some(r => r.id === id)) S.roomId = id;
  if (!ROOMS.some(r => r.id === S.roomId) && ROOMS[0]) S.roomId = ROOMS[0].id;
  const main = $("#main"), top = main.scrollTop;
  let html;
  if (v === "room") html = viewRoom(S.roomId);
  else if (v === "map") html = viewMap(S.roomId);
  else if (v === "signals") html = viewSignals(S.roomId);
  else if (v === "measure") html = viewMeasure(id, seat);
  else if (v === "compare") html = viewCompare(id, seat);
  else { S.route = ["rooms"]; html = viewRooms(); }
  main.innerHTML = html;
  main.scrollTop = keep || (prev[0] === v && prev[1] === id) ? top : 0;
  if (v === "room" && seat && seatOf(byId(S.roomId), seat) && !(S.cur && S.cur.seat === seat && S.cur.room === S.roomId)) load(S.roomId, seat, null, false);
  if (flag === "np" && curSeat()) openNP(true);
  renderSide(); sync(); segs(); requestAnimationFrame(segs);
}
function segs() {
  $$(".seg").forEach(sg => {
    const on = $('button[aria-pressed="true"]', sg), th = $(".thumb", sg); if (!on || !th) return;
    th.style.width = on.offsetWidth + "px"; th.style.transform = `translateX(${on.offsetLeft - 3}px)`;
    if (sg.scrollWidth > sg.clientWidth) sg.scrollLeft = on.offsetLeft - sg.clientWidth / 2 + on.offsetWidth / 2;
  });
}
window.addEventListener("hashchange", () => route());
window.addEventListener("resize", segs);
window.addEventListener("orientationchange", () => setTimeout(segs, 300));
if (document.fonts) document.fonts.ready.then(segs);

/* ---------- events ---------- */
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2200); }
document.addEventListener("click", async e => {
  const t = e.target;
  const ch = t.closest("[data-chip]");
  if (ch) { const f = ch.closest("form"); f.condition.value = ch.dataset.chip; return; }
  const st = t.closest("[data-step]");
  if (st) { const [n, d] = st.dataset.step.split(":"); const inp = $(`#newroom [name=${n}]`); inp.value = clamp((+inp.value || 0) + +d, 1, 40); nrTotal(); return; }
  const del = t.closest("[data-del-clip]");
  if (del) {
    e.preventDefault(); e.stopPropagation();
    const [, id, seat] = S.route3;
    if (!confirm("Delete this clip?")) return;
    try { putRoom(await api("DELETE", `/api/rooms/${id}/seats/${seat}/${del.dataset.delClip}`)); route(true); } catch (err) { toast(err.message); }
    return;
  }
  const pick = t.closest("[data-pick]");
  if (pick) {
    const r = USER.find(x => x.id === S.route3[1]) || USER[0], c = pick.dataset.pick;
    if (!r.plan.some(p => p.seat === c)) {
      try { putRoom(await api("POST", `/api/rooms/${r.id}/plan`, { add: [c] })); } catch (err) { toast(err.message); return; }
    }
    location.hash = `#/measure/${r.id}/${c}`;
    return;
  }
  const pr = t.closest("[data-play-room]");
  if (pr) { e.stopPropagation(); e.preventDefault(); playRoom(pr.dataset.playRoom, !!pr.dataset.worst); return; }
  const sh = t.closest("[data-shelf]");
  if (sh) { const el = sh.closest(".shelf-head").nextElementSibling; el.scrollBy({ left: +sh.dataset.shelf * el.clientWidth * .85, behavior: "smooth" }); return; }
  const mt = t.closest("[data-metric]");
  if (mt) { S.metric = mt.dataset.metric; route(true); return; }
  const ac = t.closest("[data-act]");
  if (ac) {
    const a = ac.dataset.act;
    if (a === "toggle") toggle(); else if (a === "next") step(1); else if (a === "prev") step(-1);
    else if (a === "np") openNP(true); else if (a === "close-np") openNP(false);
    else if (a === "add") SERVER.on ? newRoomSheet() : openSheet(`<div class="sheet" role="dialog" aria-label="Add room"><h3>Add room</h3><code>python app/server.py</code><button class="btn primary" data-act="close-sheet">Done</button></div>`);
    else if (a === "new-room") newRoomSheet();
    else if (a === "close-sheet") closeSheet();
    else if (a === "details") detailsSheet();
    else if (a === "dup") dupSheet();
    else if (a === "csv") csv(byId(ac.dataset.room));
    else if (a === "fill") { S.fill = !S.fill; route(true); }
    else if (a === "swap") { const [, x, y] = S.route3; const [p, q] = x && y ? [x, y] : pairFor(); location.hash = `#/compare/${q}/${p}`; }
    else if (a === "unplan") {
      const [, id, seat] = S.route3;
      if (!confirm(`Remove seat ${seat} and its clips?`)) return;
      try { putRoom(await api("POST", `/api/rooms/${id}/plan`, { remove: [seat] })); location.hash = `#/measure/${id}`; } catch (err) { toast(err.message); }
    } else if (a === "del-room") {
      const r = USER.find(x => x.id === S.route3[1]) || USER[0];
      if (!r || !confirm(`Delete “${r.name}” and all its recordings?`)) return;
      try { await api("DELETE", `/api/rooms/${r.id}`); setUser(USER.filter(x => x.id !== r.id)); location.hash = "#/measure"; route(); } catch (err) { toast(err.message); }
    }
    return;
  }
  if (t === $("#scrim")) { closeSheet(); return; }
  const se = t.closest("[data-seat]");
  if (se && se.dataset.room) { playSeat(se.dataset.room, se.dataset.seat); return; }
  const nv = t.closest("[data-nav]");
  if (nv) location.hash = nv.dataset.nav;
});
document.addEventListener("submit", async e => {
  if (e.target.id === "details" || e.target.id === "dup") {
    e.preventDefault();
    const f = e.target, id = f.dataset.room, btn = $("button[type=submit]", f); btn.disabled = true;
    try {
      if (f.id === "details") {
        const g = {}; ["L", "W", "H", "glass", "fans", "people"].forEach(k => { g[k] = +f[k].value; }); ["floor", "ceiling", "walls"].forEach(k => { g[k] = f[k].value; });
        putRoom(await api("POST", `/api/rooms/${id}/meta`, { geom: g })); closeSheet(); route(true);
      } else {
        const res = await api("POST", `/api/rooms/${id}/duplicate`, { condition: f.condition.value });
        putRoom(res.source); putRoom(res.room); closeSheet(); location.hash = `#/measure/${res.room.id}`;
      }
    } catch (err) { toast(err.message); btn.disabled = false; }
    return;
  }
  if (e.target.id !== "newroom") return;
  e.preventDefault();
  const f = e.target, btn = $("button[type=submit]", f);
  btn.disabled = true;
  try {
    const room = await api("POST", "/api/rooms", { name: f.name.value, rows: +f.rows.value, cols: +f.cols.value, firstRow: +f.firstRow.value, rowPitch: +f.rowPitch.value, seatPitch: +f.seatPitch.value });
    putRoom(room); closeSheet(); location.hash = `#/measure/${room.id}`;
  } catch (err) { toast(err.message); btn.disabled = false; }
});
document.addEventListener("input", e => {
  if (e.target.id === "vol") { audio.volume = +e.target.value; e.target.style.setProperty("--v", e.target.value * 100 + "%"); localStorage.setItem("bb.vol", e.target.value); }
  if (e.target.closest("#newroom")) nrTotal();
});
document.addEventListener("change", async e => {
  const up = e.target.closest("[data-upload]");
  if (up && up.files[0]) { const f = up.files[0]; up.value = ""; upload(up.dataset.upload, f); return; }
  if (e.target.matches("[data-cmp]")) {
    const [, x, y] = S.route3, cur = x && y ? [x, y] : pairFor(); cur[+e.target.dataset.cmp] = e.target.value;
    location.hash = `#/compare/${cur[0]}/${cur[1]}`; return;
  }
  if (e.target.matches("[data-cal]")) {
    const [, id, seat] = S.route3, v = e.target.value;
    try { putRoom(await api("POST", `/api/rooms/${id}/meta`, { cal: v === "" ? null : { seat, dba: +v } })); route(true); toast(v === "" ? "Calibration cleared" : "Calibrated"); } catch (err) { toast(err.message); }
    return;
  }
  if (e.target.matches("[data-dist]")) {
    const [, id, seat] = S.route3;
    try { putRoom(await api("POST", `/api/rooms/${id}/seats/${seat}/dist`, { dist: e.target.value })); route(true); } catch (err) { toast(err.message); }
  }
});
document.addEventListener("keydown", e => {
  if (e.target.matches("input, textarea")) return;
  if (e.key === "Escape") { openNP(false); closeSheet(); }
  else if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); toggle(); }
});
matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { readPal(); route(true); renderNP(); });

/* ---------- boot ---------- */
readPal();
renderPlayer();
route();
if (location.protocol.startsWith("http")) {
  api("GET", "/api/rooms").then(list => { SERVER.on = true; setUser(list); route(true); }).catch(() => {});
}
})();
