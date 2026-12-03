# How a car engine works

An interactive 3D cutaway of a four-cylinder petrol engine, built with the Inkworks kit
(`skills/inkworks`) from the `engine` worked example, with the words rewritten for
someone who has never looked inside an engine.

Open it locally:

```bash
python3 projects/how-a-car-engine-works/serve.py 9081
# then visit http://localhost:9081/   (add ?layout=figure for the clean card layout)
```

What you can do on the page: pause, step one stroke at a time (suck, squeeze, bang, blow),
drag the firing chart to scrub, pick a cylinder to follow, press the accelerator slider to
rev it up, and drag the model to orbit (tick "Orbit").

Checked with `tools/smoke.py --browser chromium`: all checks pass in both layouts at
1440x900, 1280x720 and 390x844.

## Narrated video

`video/` holds the narration script (`narration.json`), the spoken length of each line
(`durations.json`), the start time of each line in the clip (`timeline.json`, written by the plan)
and English subtitles (`how-a-car-engine-works.srt`). The clip plan is
`tools/clips/engine_narrated.py`; `tools/record.py` gained `--browser chromium` and `--fps` so it
renders on Linux without a GPU.

How the 1 min 46 s video was made:

1. Voice: each line of `narration.json` spoken with the open Kokoro TTS model (voice `af_heart`,
   speed 0.95), and its length saved to `durations.json`.
2. Picture: `python3 tools/record.py out.mp4 --plan tools/clips/engine_narrated.py --browser chromium --fps 30`
3. Engine sound: the same plan with `--dry --log state.json`, then `tools/engine_sound.py`.
4. Mix: voice lines placed at their `timeline.json` times, the engine ducked under the voice,
   loudness-normalised to -16 LUFS, muxed with the subtitles as a soft track.
