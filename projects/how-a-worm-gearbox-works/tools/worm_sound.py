"""Mechanical sound track for a worm gearbox clip, synthesised from the clip's per-frame state.

  python3 tools/record.py x --plan tools/clips/worm_narrated.py --browser chromium --fps 30 --dry --log state.json
  python3 tools/worm_sound.py state.json gearbox.wav

Everything follows the logged worm angle (psi), so the sound lands on the exact frames:
  - an electric motor hum and whine whose pitch follows the motor speed, louder while the worm turns
  - a soft swish of the thread sliding over the bronze teeth, pulsing once per worm turn
  - a dull tock each time one tooth of the wheel has gone by (every full worm turn)
  - a low creak of the rope and drum, heavier with a heavier load
  - a metal clank when the load changes, a brake-like thunk when the motor stops,
    and a slightly lower, rougher whine while the motor runs in reverse
Needs numpy and scipy.
"""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
rng = np.random.default_rng(11)


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lowpass(x, f):
    return sosfilt(butter(2, f, btype="low", fs=SR, output="sos"), x)


def tock(amp=0.4):
    t = np.arange(int(0.12 * SR)) / SR
    return amp * np.exp(-t * 45) * (np.sin(2 * np.pi * 180 * t) + 0.5 * np.sin(2 * np.pi * 410 * t) + 0.3 * band(rng.standard_normal(len(t)), 800, 3000))


def clank(amp=0.6):
    t = np.arange(int(0.9 * SR)) / SR
    return amp * 0.6 * sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in [(290, 1, 6), (742, 0.6, 9), (1190, 0.4, 12), (2050, 0.25, 16)])


def thunk(amp=0.5):
    t = np.arange(int(0.3 * SR)) / SR
    return amp * np.exp(-t * 20) * (np.sin(2 * np.pi * 62 * t) + 0.5 * np.sin(2 * np.pi * 125 * t))


def main():
    log = json.load(open(sys.argv[1]))
    fps, fr = log["fps"], np.array(log["frames"], dtype=float)
    n = int(len(fr) / fps * SR)
    tf = np.arange(len(fr)) / fps
    ts = np.arange(n) / SR
    psi = np.interp(ts, tf, fr[:, 8])
    rate = np.interp(ts, tf, fr[:, 0])
    lowering = np.interp(ts, tf, fr[:, 5])
    load = np.interp(ts, tf, fr[:, 7])
    w = np.gradient(psi) * SR                          # visible worm speed, degrees per second
    spin = lowpass(np.clip(np.abs(w) / 300, 0, 1.5), 8)  # how hard the gearbox is working, 0..1.5
    out = np.zeros(n + SR)

    def add(sig, i):
        out[i:i + len(sig)] += sig[: len(out) - i]

    # motor: hum + whine, pitch from the motor rpm, phase-continuous
    f0 = 70 + rate / 1450 * 90 - 12 * lowering
    ph = 2 * np.pi * np.cumsum(f0) / SR
    whine = 0.5 * np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.18 * np.sin(5.03 * ph) + 0.08 * np.sin(11.1 * ph)
    rough = 1 + 0.25 * lowering * np.sin(2 * np.pi * 9 * ts)
    on = lowpass(np.clip(np.abs(w) / 30, 0, 1), 6)
    out[:n] += 0.35 * on * (0.5 + 0.5 * np.clip(spin, 0, 1)) * whine * rough

    # thread sliding over the teeth: band noise pulsing once per worm turn
    turn = np.mod(psi, 360) / 360
    pulse = 0.6 + 0.4 * np.cos(2 * np.pi * turn) ** 2
    out[:n] += 0.22 * spin * pulse * band(rng.standard_normal(n), 900, 3200)

    # one tooth gone by: every full turn of the worm, either way
    k = np.floor(psi / 360)
    for i in np.flatnonzero(np.diff(k) != 0):
        add(tock(0.32 + 0.05 * load[i]), i)

    # rope and drum creak: low growl, heavier with the load
    creak = band(rng.standard_normal(n), 60, 260) * (0.7 + 0.3 * np.sin(2 * np.pi * 3.1 * ts))
    out[:n] += 0.2 * spin * (0.5 + 0.35 * load) * creak

    # load changes: clank; motor stopping (playing 1 -> 0, not lowering): thunk
    ld = fr[:, 7]
    for f in np.flatnonzero(np.diff(ld) != 0):
        add(clank(0.5), int((f + 1) / fps * SR))
    pl, lw = fr[:, 4], fr[:, 5]
    for f in np.flatnonzero((np.diff(pl) < 0) & (lw[1:] < 0.5)):
        add(thunk(0.55), int((f + 1) / fps * SR))

    out = out[:n]
    out /= max(1e-6, np.max(np.abs(out))) / 0.8
    wavfile.write(sys.argv[2], SR, (out * 32767).astype(np.int16))
    print(f"wrote {sys.argv[2]}: {n / SR:.2f}s")


if __name__ == "__main__":
    main()
