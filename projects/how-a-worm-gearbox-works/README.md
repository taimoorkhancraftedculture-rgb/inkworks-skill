# How a worm gearbox works

An interactive 3D "how it works" page for a worm and worm-wheel gearbox driving a small winch, built with the Inkworks kit in `skills/inkworks`.

A single-start steel worm on the motor shaft turns a 40-tooth bronze worm wheel. One turn of the worm moves the wheel exactly one tooth, so the ratio is 40:1. The wheel shares its shaft with a winch drum that lifts a load off the floor.

- The cycle is one tooth's trip across the worm: three worm turns (1,080 degrees) in three phases, **Enter**, **Drive** and **Leave**. Three teeth are always in the mesh, one in each phase, so they are the page's three units (like the cylinders of an engine). The three teeth in the mesh wear their phase colour.
- The plot shows the share of the push on the followed tooth as it crosses the worm (drawn as a smooth hump so the three teeth always add up to 100%; real contact is less tidy).
- Live readouts: what the followed tooth is doing, worm and wheel speed, motor and wheel torque (40:1 with about 55% efficiency, so about 22 times the torque), the load and how high it is, and what happens if the motor stops.
- **Self-locking:** the thread's lead angle is about 4.6 degrees. With static friction of 0.1 the load cannot turn the worm backwards, so pausing leaves the load hanging where it is.
- **Change load** cycles 100, 250 and 500 kg. **Lower the load** runs the motor in reverse until the load is back on the floor. Scrubbing the chart backwards also turns the worm backwards and lowers the load.
- The mechanism lives in `js/mechanisms/worm-gearbox.js`. Everything else is the stock kit.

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
