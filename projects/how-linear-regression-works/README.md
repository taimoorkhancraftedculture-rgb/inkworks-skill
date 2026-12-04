# How linear regression works

An interactive 3D "how it works" page for linear regression, built with the Inkworks kit in `skills/inkworks`.
Linear regression is an idea, not a machine, so the kit's "cycle" is one complete fit of a line to ten houses
(size along the bottom, price up the side), in four phases:

- **Guess**: the houses appear and the model starts from a flat line, price = 0 × size + $80k.
- **Measure**: each house's miss (the residual) is drawn as a bar and squared, drawn as a shaded square.
  The average of the squares is the error (mean squared error). The gauge shows it as a share of the first guess's error.
- **Descend**: 20 steps of gradient descent. On the right, the error bowl holds one point for every slope and intercept;
  the blue ball is the current line, the red arrow is the next step downhill and the trail is every step so far.
  The line on the graph tilts into place and the squares shrink as the ball rolls down.
- **Predict**: the fitted (least-squares) line prices a 330 m² house it has never seen.

Everything is closed form in the fit angle, so play, step, scrub and the recorder all work as they do for machines:
gradient descent on a quadratic error has an exact solution for step k, `w_k = w* + V diag((1 - eta*lambda)^k) V^T (w0 - w*)`.
The descent runs on (slope, line height at a size just left of the average house). This is the usual feature scaling,
so the bowl is a gently tilted oval instead of a thin trench. The readouts always show the real slope and intercept.

- **Learning rate** slider (log scale): too small stops short of the bottom, too big overshoots and zigzags
  (it stays below the point where it would blow up).
- **New data** draws a new set of houses. **Add outlier** adds a big house that sold cheaply and shows how
  squaring lets one odd point pull the whole line.
- Layers: **Squares** and **Bowl**.
- The mechanism lives in `js/mechanisms/linear-regression.js`. Everything else is the stock kit.

## Run it

```bash
python3 serve.py 9081
```

Then open http://localhost:9081/ (or http://localhost:9081/?layout=figure for the clean card layout).

## Check it

```bash
pip install playwright==1.63.0
python3 tools/smoke.py --url http://localhost:9081/ --browser chromium
```

## Narrated video

`video/` holds the narration script (`narration.json`), the spoken length of each line (`durations.json`),
the start time of each line in the clip (`timeline.json`, written by the plan) and English subtitles
(`how-linear-regression-works.srt`). The clip plan is `tools/clips/regression_narrated.py`; it zooms the camera
in on the error bowl with page JavaScript (`Script.js()` in `tools/record.py`) and hides the graph board while zoomed
so it does not slide over the left-hand panel. The rendered MP4 is not committed (it is large).

1. Voice: each line of `narration.json` spoken with the open Kokoro TTS model (voice `af_heart`, speed 0.95,
   model files from https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0), lengths saved to `durations.json`.
2. Picture: `python3 tools/record.py out.mp4 --plan tools/clips/regression_narrated.py --browser chromium --fps 30`
3. Sound: the same plan with `--dry --log state.json`, then `python3 tools/regression_sound.py state.json fit.wav`
   (a pluck per house, a blip per measured miss, a marble tok per gradient step that drops in pitch as the error falls,
   a chime for the prediction, a swish for slider drags, a thud for new data, and a quiet pad).
4. Mix and subtitles: `python3 tools/mix_narration.py VOICE_DIR fit.wav mix.wav video/how-linear-regression-works.srt`,
   then ffmpeg muxes the picture, the mix (loudness-normalised to -16 LUFS) and the subtitles as a soft track.
