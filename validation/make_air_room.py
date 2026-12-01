"""
Build a test classroom from REAL measured room impulse responses: the lecture room of the
Aachen Impulse Response (AIR) database v1.4 (RWTH Aachen, Jeub et al. 2009).

The AIR lecture room was measured at 6 distances from the source: 2.25, 4, 5.56, 7.1, 8.68, 10.2 m
(binaural set, no dummy head). Each distance becomes one seat, A1 (front) to F1 (back).

Per seat, in the analyze.py layout:
    <seat>_clap.wav    the measured RIR + quiet background noise  (what a balloon pop records)
    <seat>_speech.wav  the reference speech clip convolved with the RIR, + fan noise
    <seat>_noise.wav   fan noise only
Fan noise is synthetic (brown noise + 120 Hz blade-pass tone); the room acoustics are real.

Level restoration: AIR stores every RIR normalised to the same total energy, which erases how much
quieter the back of the room is. We restore relative levels with the one part of the sound field
whose distance law is exact: each RIR is scaled so that its DIRECT sound (first 3 ms after onset)
falls by 20*log10(d/d0) dB, the inverse square law. The reverberant tail keeps its measured ratio
to the direct sound, so the overall level-vs-distance curve is the real room's.

truth.json holds the reference values:
    rt60 / c50 : computed from the CLEAN RIR (no added noise) with T30 / 1 kHz C50,
    snr_db     : from the known speech and noise signals (speech band power ratio).
The test is whether the analyzer recovers them from the noisy "recordings".

Usage (from the project root):
    python validation/make_air_room.py                      # expects datasets/air/AIR_1_4/
    python validation/analyze.py ... (or app/build_data.py picks it up automatically)
"""
import csv
import json
import os
import subprocess
import sys

import numpy as np
from scipy import io as sio, signal
from scipy.io import wavfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import acoustics as ac  # noqa: E402

AIR = os.path.join(ROOT, "datasets", "air", "AIR_1_4")
OUT = os.path.join(ROOT, "validation", "air_lecture")
REF = os.path.join(ROOT, "app", "ref", "speech.m4a")
DIST = [2.25, 4.0, 5.56, 7.1, 8.68, 10.2]
FS = ac.FS
SNR_NEAR = 24.0          # speech-band SNR at the front seat (dB); farther seats get less, as in a real room
CLAP_FLOOR = -62.0       # fans-off background noise, dB below the RIR peak at the front seat
rng = np.random.default_rng(7)


def load_rir(n):
    m = sio.loadmat(os.path.join(AIR, f"air_binaural_lecture_0_0_{n}.mat"), squeeze_me=True, struct_as_record=False)
    h = np.asarray(m["h_air"], dtype=float).ravel()
    fs = int(m["air_info"].fs)
    if fs != FS:
        h = signal.resample_poly(h, FS, fs)
    return h


def direct_db(h):
    """Energy (dB) of the direct sound: 0.5 ms before to 2.5 ms after the onset (first sample within 20 dB of peak)."""
    a = np.abs(h)
    on = int(np.argmax(a >= 0.1 * a.max()))
    seg = h[max(0, on - int(0.0005 * FS)): on + int(0.0025 * FS)]
    return 10 * np.log10(np.sum(seg ** 2))


def fan(n):
    brown = np.cumsum(rng.standard_normal(n))
    brown = signal.sosfilt(signal.butter(2, 20, "highpass", fs=FS, output="sos"), brown)
    brown /= np.std(brown)
    t = np.arange(n) / FS
    hum = sum(0.4 / k * np.sin(2 * np.pi * 120 * k * t) for k in (1, 2, 3))
    return brown + hum


def band_power(x):
    return ac.power(ac.bandpass(x, *ac.SPEECH_BAND))


def write(path, x, peak):
    wavfile.write(path, FS, (x / peak * 0.89).astype(np.float32))


def main():
    global OUT, CLAP_FLOOR
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--clap-floor", type=float, default=CLAP_FLOOR, help="clap noise floor, dB below the front-seat RIR peak")
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args()
    OUT, CLAP_FLOOR = a.out, a.clap_floor
    if not os.path.isdir(AIR):
        sys.exit("AIR database not found at datasets/air/AIR_1_4 (see DESIGN.md: Datasets)")
    if not os.path.exists(REF):
        sys.exit("reference clip missing: run python app/build_data.py once first")
    os.makedirs(OUT, exist_ok=True)
    dry = ac.load_audio(REF)
    rirs = [load_rir(i + 1) for i in range(len(DIST))]
    d0, dd0 = DIST[0], direct_db(rirs[0])
    rirs = [h * 10 ** ((dd0 - direct_db(h) - 20 * np.log10(d / d0)) / 20) for h, d in zip(rirs, DIST)]
    h0_peak = max(np.max(np.abs(h)) for h in rirs)

    speech = [signal.fftconvolve(dry, h)[: len(dry) + FS] for h in rirs]
    n = len(speech[0])
    noise_unit = fan(n)
    # one fixed fan level for the whole room, set so the FRONT seat has SNR_NEAR in the speech band
    g = np.sqrt(band_power(speech[0]) / band_power(noise_unit) / 10 ** (SNR_NEAR / 10))

    truth, rows = {}, []
    peak = max(np.max(np.abs(s)) for s in speech) * 1.6
    for i, (d, h, sp) in enumerate(zip(DIST, rirs, speech)):
        seat = f"{chr(65 + i)}1"
        nz = g * fan(n)
        write(os.path.join(OUT, f"{seat}_speech.wav"), sp + nz, peak)
        write(os.path.join(OUT, f"{seat}_noise.wav"), g * fan(n), peak)
        # clap: the measured RIR, 1 s of quiet room before it, quiet floor throughout
        floor = 10 ** (CLAP_FLOOR / 20) * h0_peak * rng.standard_normal(FS + len(h) + FS) / 3
        clap = floor.copy()
        clap[FS:FS + len(h)] += h
        write(os.path.join(OUT, f"{seat}_clap.wav"), clap, h0_peak * 1.2)

        r = ac.rt60(h, broadband=True)
        truth[seat] = {
            "distance_m": d,
            "rt60": round(float(r["T30"] if np.isfinite(r["T30"]) else r["best"]), 3),
            "rt60_method": "T30 of clean RIR" if np.isfinite(r["T30"]) else r["method"] + " of clean RIR",
            "c50_db": round(float(ac.c50(ac.octave_band(h, 1000))), 2),
            "snr_db": round(float(10 * np.log10(band_power(sp) / band_power(nz))), 2),
        }
        rows.append({"seat": seat, "row": i + 1, "col": 1, "distance_m": d})

    with open(os.path.join(OUT, "seats.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["seat", "row", "col", "distance_m"])
        w.writeheader()
        w.writerows(rows)
    with open(os.path.join(OUT, "truth.json"), "w") as f:
        json.dump(truth, f, indent=1)
    print(json.dumps(truth, indent=1))


if __name__ == "__main__":
    main()
