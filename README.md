# Smart Classroom Acoustic Analyzer

Python tool that measures how clearly speech reaches every seat in a classroom,
using only a phone and a speaker you already own.

For each seat it reports:

| Metric | What it tells you | Target |
|---|---|---|
| **SNR** (speech band, 300–3400 Hz) | How far the teacher's voice is above fan/AC/outside noise | ≥ 15 dB |
| **C50** (1 kHz octave) | Speech clarity: useful early sound vs smearing echoes | ≥ +3 dB good, ≥ 0 dB fair |
| **RT60** (broadband + 500/1k/2k Hz) | How long the room keeps ringing | ≤ 0.6 s for classrooms |
| **Noise level, dB(A)** | Background loudness (absolute if calibrated) | ≤ 35 dB(A) (WHO) |
| **Tonal peaks** | Fan / AC / mains hum frequencies | — |

It outputs a colour-coded seat map, a speech-level-vs-distance plot against the
inverse square law, Schroeder decay curves, noise spectra, `results.csv` and a
`report.md` with recommendations.

## Install

```
pip install numpy scipy matplotlib     # plus ffmpeg on the PATH (reads .m4a/.mp3/.wav)
```

## Run

```
python analyze.py recordings/LH-101 --out results/LH-101
python analyze.py recordings/LH-101 --out results/LH-101 --cal-seat F2 --cal-dba 48   # optional calibration
```

## App (Backbench)

A web app in `app/` for measuring from a phone and exploring the results: seat map, seating
recommendations, listen-at-any-seat playback, decay / distance / noise charts, Sabine model,
before/after comparison and CSV export. Design system: [DESIGN.md](DESIGN.md).

```
python app/build_data.py      # once: builds the test rooms (app/data.js + app/audio/)
python app/server.py          # then open http://<laptop-IP>:8001 on any device on the same Wi-Fi
```

Rooms created in the app are stored in `recordings/<room>/` (git-ignored) and analysed with the
same `analyze.py` code on every upload. Opening `app/index.html` directly works too, read-only.

**Deploy (Render, free):** render.com → New → Blueprint → pick this repo. `render.yaml` and the
`Dockerfile` do the rest; enter a passcode for `BACKBENCH_KEY` when asked (anyone can view, only
people with the passcode can upload or delete). The free instance sleeps after 15 min idle (first visit
then takes ~1 min). Its disk is wiped on restart, so measured rooms are mirrored to a private
Hugging Face dataset (`BACKBENCH_HF_REPO`, needs `HF_TOKEN` with write access to it): restored on
start-up and pushed a few seconds after every change.

The AIR Lecture Room audio is derived from the Aachen Impulse Response database (© RWTH Aachen
University, MIT licence; Jeub, Schäfer, Vary, DSP 2009).

## Validate (synthetic room with known answers)

```
python make_synthetic.py synthetic_room --rt60 0.9
python analyze.py synthetic_room --out synthetic_results
```

Validation results (true value → measured):

- RT60 0.5 / 0.9 / 1.4 s → max error 6.0 / 4.4 / 3.6 % across the 9 seats (EDT-based, slight over-estimate)
- SNR → within 0.01 dB
- C50 → max error 0.45 / 0.28 / 0.19 dB (below the 1 dB JND of ISO 3382-1)
- Run all three: `python validation/summarize.py` after generating `validation/synth_rt{0.5,0.9,1.4}` and `validation/results_rt*`
- If the clap is too quiet, the tool refuses to report RT60 instead of guessing.

## Validate on a real lecture room (AIR database)

The synthetic rooms decay perfectly exponentially, so they cannot show real-room behaviour. For that we
use measured impulse responses of a lecture room from the **Aachen Impulse Response (AIR) database v1.4**
(RWTH Aachen; M. Jeub, M. Schäfer, P. Vary, "A Binaural Room Impulse Response Database for the Evaluation
of Dereverberation Algorithms", DSP 2009). Download it (175 MB, from
[openslr.org/20](https://openslr.org/20)) and unzip to `datasets/air/` (git-ignored; not redistributed).

```bash
python validation/make_air_room.py            # 6 seats at 2.25–10.2 m, real RIRs + synthetic fan noise
python analyze.py validation/air_lecture --out validation/results_air
```

AIR stores every RIR at the same total energy, so relative levels are restored by scaling each RIR so its
direct sound follows the inverse square law. References come from the clean RIR (T30, 1 kHz C50) and the
known speech/noise signals (SNR).

| Clap quality | RT60 (ref 0.88 s, T30) | C50 | SNR |
|---|---|---|---|
| Balloon-pop-like, 45–54 dB above noise → T30 | within +3.2 % | within 0.02 dB | within 0.3 dB |
| Hand-clap-like, 21–30 dB above noise → EDT | −22 % to +7 % (room median −10 %) | within 1.6 dB | within 0.3 dB |

What this means for the recordings: in a real room EDT is shorter than T30 (here 0.57–0.76 s vs 0.88 s),
so a quiet clap makes the room look less reverberant than it is. Use a balloon pop with the fans off so
the analyzer can use T30. Speech in this room drops only ~1.6 dB per doubling of distance: past the
critical distance the reverberant field dominates.

---

# Recording protocol (≈ 1 hour, 2 people)

**You need:** one phone for recording (use the SAME phone for everything), one
phone/laptop/Bluetooth speaker to play speech, a measuring tape (or count floor tiles).

### Setup

1. Pick an empty classroom. Note the room number, length × width × height, number
   of fans/ACs, and the main surfaces (glass, plaster, curtains, boards).
2. Put the speaker where the teacher stands, about 1.5 m high (on the lectern),
   facing the class. Set its volume once, **never change it again**.
3. Choose 9 seats as a 3 × 3 grid: front/middle/back rows × left/centre/right.
   Name them `F1 F2 F3 / M1 M2 M3 / B1 B2 B3` (1 = left as seen from the teacher).
4. Measure each seat's distance to the speaker. Write `seats.csv`:

```
seat,row,col,distance_m
F1,1,1,3.2
F2,1,2,2.0
...
```

### Phone settings

- iPhone Voice Memos: turn **Enhance Recording OFF**, set quality to **Lossless**.
- Android: use a recorder with a "raw"/"standard" mode and noise cancellation OFF.
- Hold the phone at seated ear height (~1.2 m), mic pointing at the teacher,
  not touching the desk. Stay still and quiet.

### At every seat, record three files

| File | What to do | Length |
|---|---|---|
| `F1_noise.m4a` | Fans/AC ON as in a normal lecture. Nobody talks. | 20 s |
| `F1_speech.m4a` | Same conditions. Play the reference speech clip from the speaker. | 15–20 s |
| `F1_clap.m4a` | Fans OFF. Person at the speaker gives 3 loud, sharp claps, 3 s apart (or pops a balloon). | 12 s |

Use one fixed speech clip for every seat (any 20 s of clear lecture speech).
Rename files exactly as `<seat>_<noise|speech|clap>.<ext>` and put them, with
`seats.csv`, in one folder.

**Optional calibration:** at seat F2, read the noise level from a free
sound-level-meter app in dB(A) and pass it with `--cal-seat F2 --cal-dba <value>`.
