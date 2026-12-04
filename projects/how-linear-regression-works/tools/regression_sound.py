"""Sound track for a linear regression clip, synthesised from the clip's per-frame state.

  python3 tools/record.py x --plan tools/clips/regression_narrated.py --browser chromium --fps 30 --dry --log state.json
  python3 tools/regression_sound.py state.json fit.wav

Every sound is tied to the logged fit angle (theta), so it lands on the exact frames:
  - a soft pluck as each house appears on the graph (rising notes, one per house)
  - a short glassy "measure" blip as each house's miss is measured, louder for bigger errors
  - a wooden marble "tok" for each gradient descent step, pitched lower as the error falls,
    so the run literally sounds like rolling downhill
  - a two-note chime when the prediction lands on the line
  - a soft swish while the error moves with the fit paused (dragging the learning-rate slider)
  - a low thud when the data changes (the outlier)
  - a very quiet low pad under everything
Needs numpy and scipy.
"""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
rng = np.random.default_rng(7)
PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], btype="band", fs=SR, output="sos"), x)


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t * d)


def pluck(f, amp):
    n = int(0.5 * SR); t = np.arange(n) / SR
    return amp * env(n, 0.004, 9) * (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t))


def blip(f, amp):
    n = int(0.25 * SR); t = np.arange(n) / SR
    glide = f * (1 + 0.25 * t / 0.25)
    return amp * env(n, 0.003, 18) * np.sin(2 * np.pi * np.cumsum(glide) / SR)


def tok(f, amp):
    n = int(0.16 * SR); t = np.arange(n) / SR
    body = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t)
    click = band(rng.standard_normal(n), 1500, 5000) * np.exp(-t * 160)
    return amp * (env(n, 0.001, 32) * body + 0.4 * click)


def chime(amp):
    out = np.zeros(int(1.6 * SR))
    for k, (f, dly) in enumerate([(880, 0.0), (1318.5, 0.14)]):
        n = int(1.4 * SR); t = np.arange(n) / SR
        s = env(n, 0.002, 3.2) * (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2.01 * f * t))
        i = int(dly * SR); out[i:i + n] += amp * s
    return out


def thud(amp):
    n = int(0.4 * SR); t = np.arange(n) / SR
    return amp * np.exp(-t * 14) * (np.sin(2 * np.pi * 70 * t) + 0.4 * band(rng.standard_normal(n), 100, 600))


def crossed(th0, th1, at):
    """Did the fit move forward over angle `at` (any cycle) between these two frames?"""
    if not (0 < th1 - th0 < 60):
        return False
    k = np.ceil((th0 - at) / 360.0)
    return th0 < at + 360 * k <= th1 or th0 < at + 360 * (k + 1) <= th1


def main():
    log = json.load(open(sys.argv[1]))
    fps, fr = log["fps"], np.array(log["frames"], dtype=float)
    n = int(len(fr) / fps * SR) + SR
    out = np.zeros(n + 2 * SR)

    def put(sig, t):
        i = int(t * SR)
        out[i:i + len(sig)] += sig[: len(out) - i]

    for j in range(1, len(fr)):
        th0, th1 = fr[j - 1][2], fr[j][2]
        t = j / fps
        nh = 10 + int(fr[j][7])
        pct = fr[j][5]
        for i in range(nh):
            if crossed(th0, th1, 45 * (i / nh * 0.5 + 0.09)):
                put(pluck(261.6 * 2 ** (PENTA[i] / 12), 0.22), t)
            if crossed(th0, th1, 45 + 75 * (i / nh * 0.88 + 0.06)):
                put(blip(520 + 40 * i, 0.14), t)
        for k in range(20):
            if crossed(th0, th1, 120 + 9 * k):
                f = 180 + 3.2 * min(100, pct)          # lower as the error falls
                put(tok(f, 0.32), t)
        if crossed(th0, th1, 300 + 60 * 0.27):
            put(chime(0.16), t)
        if fr[j][6] != fr[j - 1][6] or fr[j][7] != fr[j - 1][7]:
            put(thud(0.5), t)

    # swish while the error changes with the fit standing still (slider drags)
    tf = np.arange(len(fr)) / fps
    still = np.abs(np.diff(fr[:, 2], prepend=fr[0, 2])) < 1e-6
    dp = np.abs(np.diff(fr[:, 5], prepend=fr[0, 5])) * still
    sw = np.convolve(np.clip(dp / 3, 0, 1), np.ones(4) / 4, mode="same")
    ts = np.arange(n) / SR
    out[:n] += band(rng.standard_normal(n), 900, 4000) * np.interp(ts, tf, sw) * 0.25

    # quiet pad: A minor 9, slowly breathing
    pad = sum(np.sin(2 * np.pi * f * ts + p) for f, p in [(110, 0), (164.8, 1), (261.6, 2), (246.9, 3)])
    out[:n] += 0.018 * pad * (0.75 + 0.25 * np.sin(2 * np.pi * ts / 9))
    out = out[:n]
    fade = np.minimum(1, np.minimum(ts / 1.0, (ts[-1] - ts) / 1.5))
    out *= fade
    out /= max(1e-6, np.abs(out).max() / 0.8)
    wavfile.write(sys.argv[2], SR, (out * 32767).astype(np.int16))
    print(f"wrote {sys.argv[2]} ({n / SR:.1f}s)")


if __name__ == "__main__":
    main()
