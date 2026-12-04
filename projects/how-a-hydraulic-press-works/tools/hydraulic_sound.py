"""Mechanical sound track for a hydraulic press clip, synthesised from the clip's per-frame state.

  python3 tools/record.py x --plan tools/clips/hydraulic_narrated.py --browser chromium --fps 30 --dry --log state.json
  python3 tools/hydraulic_sound.py state.json press.wav

Everything follows the logged handle angle, so the sound lands on the exact frames:
  - a ticking click each time a check valve's ball lifts off or drops back onto its seat
  - a low hydraulic groan while the plunger pushes oil under the ram (louder with a heavier load)
  - a soft suck of oil while the plunger draws
  - a dull knock at each end of the handle stroke
  - a hiss and gurgle while the release valve is open, and a metal clank when the load changes
Needs numpy and scipy.
"""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
OPEN = 186                     # outlet valve opens (matches the mechanism)
rng = np.random.default_rng(7)


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lowpass(x, f):
    return sosfilt(butter(2, f, btype="low", fs=SR, output="sos"), x)


def click(freq, dur=0.03, amp=0.5):
    t = np.arange(int(dur * SR)) / SR
    env = np.exp(-t * 180)
    return amp * env * (np.sin(2 * np.pi * freq * t) + 0.6 * band(rng.standard_normal(len(t)), 1500, 6000))


def knock(amp=0.5):
    t = np.arange(int(0.18 * SR)) / SR
    return amp * np.exp(-t * 28) * (np.sin(2 * np.pi * 70 * t) + 0.4 * np.sin(2 * np.pi * 143 * t))


def clank(amp=0.6):
    t = np.arange(int(0.9 * SR)) / SR
    tone = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in [(310, 1, 6), (787, 0.6, 9), (1253, 0.4, 12), (2110, 0.25, 16)])
    return amp * 0.6 * tone


def main():
    log = json.load(open(sys.argv[1]))
    fps, frames = log["fps"], np.array(log["frames"], dtype=float)
    n = int(len(frames) / fps * SR)
    tf = np.arange(len(frames)) / fps
    ts = np.arange(n) / SR
    theta = np.interp(ts, tf, frames[:, 2])
    releasing = np.interp(ts, tf, frames[:, 5])
    load = frames[:, 7]
    phi = np.mod(theta, 360)
    dth = np.gradient(theta) * SR                     # degrees per second
    fwd = np.clip(dth, 0, None)
    out = np.zeros(n + SR)

    def add(sig, i):
        out[i:i + len(sig)] += sig[: len(out) - i]

    # crossings, forward motion only (a scrub back stays quiet)
    prev = np.roll(phi, 1)
    prev[0] = phi[0]
    moving = fwd > 1
    def crossed(a):
        wrap = prev > phi + 180
        return moving & (((prev < a) & (phi >= a) & ~wrap) | (wrap & ((prev < a) | (phi >= a))))
    loadk = np.interp(ts, tf, load) / 3.0
    for i in np.flatnonzero(crossed(8)):    add(click(2600, amp=0.22), i)          # inlet lifts
    for i in np.flatnonzero(crossed(176)):  add(click(2200, amp=0.3), i)           # inlet seats
    for i in np.flatnonzero(crossed(OPEN + 2)): add(click(1800, amp=0.32), i)      # outlet lifts
    for i in np.flatnonzero(crossed(356)):  add(click(2000, amp=0.3), i)           # outlet seats
    for a in (0.5, 180):
        for i in np.flatnonzero(crossed(a)): add(knock(0.32), i)

    # oil: groan while pushing, suck while drawing, both scaled by plunger speed
    speed = np.abs(np.sin(np.radians(phi))) * np.clip(fwd / 240, 0, 1.6)
    pushing = ((phi >= OPEN) & (phi < 358) & (releasing < 0.5)).astype(float)
    drawing = ((phi > 6) & (phi < 176) & (releasing < 0.5)).astype(float)
    smooth = lambda x: lowpass(x, 25)
    noise = rng.standard_normal(n)
    groan = band(noise, 90, 380) + 0.5 * np.sin(2 * np.pi * (110 + 40 * loadk) * ts) * band(noise, 5, 40) * 4
    out[:n] += 0.55 * smooth(pushing * speed) * (0.6 + 0.6 * loadk) * groan
    out[:n] += 0.22 * smooth(drawing * speed) * band(rng.standard_normal(n), 500, 1400)

    # release valve: hiss + low gurgle
    rel = smooth(releasing)
    out[:n] += rel * (0.08 * band(rng.standard_normal(n), 2500, 7000) + 0.25 * band(rng.standard_normal(n), 120, 500) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * ts)))
    # release knob turn: a short ratchet at the moment it opens
    for i in np.flatnonzero(np.diff((releasing > 0.5).astype(int)) == 1):
        for k in range(6):
            add(click(3200, dur=0.015, amp=0.15), i + int(k * 0.035 * SR))

    # load changes: metal clank
    for f in np.flatnonzero(np.diff(load) != 0):
        add(clank(0.5), int((f + 1) / fps * SR))
        add(knock(0.5), int((f + 1) / fps * SR))

    out = out[:n]
    out /= max(1e-6, np.max(np.abs(out))) / 0.8
    wavfile.write(sys.argv[2], SR, (out * 32767).astype(np.int16))
    print(f"wrote {sys.argv[2]}: {n / SR:.2f}s")


if __name__ == "__main__":
    main()
