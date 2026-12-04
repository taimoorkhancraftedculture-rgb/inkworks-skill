"""Lay the voice-over on the clip's timeline, duck the machine sound under it, and write subtitles.

  python3 tools/mix_narration.py VOICE_DIR press.wav mix.wav video/how-a-hydraulic-piston-works.srt

VOICE_DIR holds one <id>.wav per line of video/narration.json; video/timeline.json (written by the
clip plan) says when each line starts. Subtitle cues split each line by sentence and share out its
spoken length by character count.
"""
import json, os, re, sys
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly


def box(x, w):
    c = np.cumsum(np.concatenate([[0.0], x]))
    h = w // 2
    i = np.clip(np.arange(len(x)) - h, 0, len(x)); j = np.clip(np.arange(len(x)) + h, 0, len(x))
    return (c[j] - c[i]) / max(1, w)

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.join(HERE, "..", "video")


def stamp(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def main():
    vdir, mech_path, out_path, srt_path = sys.argv[1:5]
    narr = json.load(open(os.path.join(VIDEO, "narration.json")))
    tl = json.load(open(os.path.join(VIDEO, "timeline.json")))
    mech, msr = sf.read(mech_path)
    assert msr == SR
    n = max(len(mech), int((tl["end"] + 1) * SR))
    voice = np.zeros(n)
    cues = []
    for line in narr:
        a, sr = sf.read(os.path.join(vdir, f"{line['id']}.wav"))
        if a.ndim > 1:
            a = a.mean(axis=1)
        a = resample_poly(a, SR, sr)
        i = int(tl["starts"][line["id"]] * SR)
        voice[i:i + len(a)] += a[: n - i]
        # subtitle cues: one per sentence, sharing the spoken time by length
        parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", line["text"]) if p.strip()]
        t, total = tl["starts"][line["id"]], len(a) / SR
        chars = sum(len(p) for p in parts)
        for p in parts:
            d = total * len(p) / chars
            cues.append((t, t + d, p))
            t += d
    # duck the machine under the voice
    env = box(np.abs(voice), int(0.25 * SR))
    gain = np.where(env > 0.01, 0.3, 1.0)
    gain = box(gain, int(0.3 * SR))
    m = np.zeros(n)
    m[: len(mech)] = mech
    mix = 0.95 * voice / max(1e-6, np.abs(voice).max()) + 0.42 * m * gain
    mix /= max(1.0, np.abs(mix).max() / 0.97)
    sf.write(out_path, mix, SR, subtype="PCM_16")
    with open(srt_path, "w") as fh:
        for k, (a, b, text) in enumerate(cues, 1):
            fh.write(f"{k}\n{stamp(a)} --> {stamp(b)}\n{text}\n\n")
    print(f"wrote {out_path} ({n / SR:.1f}s) and {len(cues)} cues to {srt_path}")


if __name__ == "__main__":
    main()
