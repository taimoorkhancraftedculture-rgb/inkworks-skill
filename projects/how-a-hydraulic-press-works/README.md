# How a hydraulic piston works

An interactive 3D "how it works" page for a hand-pumped hydraulic press (the inside of a bottle jack, laid out flat), built with the Inkworks kit in `skills/inkworks`.

It shows Pascal's law at work: a 12 mm plunger pushes oil under a 60 mm ram. The ram has 25 times the area, so the same oil pressure gives it 25 times the force, and it rises 1/25 as far (about 1 mm per stroke).

- Two phases per handle stroke: **Draw** (inlet check valve opens, oil comes up from the reservoir) and **Push** (outlet check valve opens, oil goes under the ram).
- Live readouts: which valve is open, oil pressure, the force on the handle, the force on the ram and how far it has lifted.
- **Change load** cycles 500, 1,000, 2,000 and 3,000 kg, so the pressure and handle force change with it.
- **Open release valve** lets the oil run back to the reservoir and the ram come down. The reservoir level falls as the ram rises, because the oil just moves from one to the other.
- The mechanism lives in `js/mechanisms/hydraulic-press.js`. Everything else is the stock kit.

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
