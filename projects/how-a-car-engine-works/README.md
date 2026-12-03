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
