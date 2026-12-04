/* =========================================================================
   Mechanism: hand-pumped hydraulic press (the inside of a bottle jack, laid out flat).
   Driver variable theta = handle cycle degrees. One cycle = 360 (one up + one down stroke).
   phi 0 = plunger at the bottom, 180 = at the top.
   Path of the oil: reservoir -> inlet check valve -> pump chamber -> outlet check valve -> under the ram.
   The release valve sends oil from under the ram back to the reservoir.

   Pascal's law: the pressure is the same everywhere in the trapped oil, so
     force on the ram = force on the plunger x (ram area / plunger area).
   Real numbers: plunger 12 mm, ram 60 mm across, so the ram has 25 times the area.
   The drawing keeps that 1:5 diameter ratio, so the ram rises exactly 1/25 of the plunger stroke.

   State that builds up (how far the ram has risen) only advances while theta moves forward
   through the push phase; scrubbing back does not lower the ram. The release valve lowers it.
   ========================================================================= */
import { HUES, mod, clamp01, smooth, D2R } from '../kit.js';

// ---------- real sizes (for the numbers on the page) ----------
const PLUNGER_D = 0.012, RAM_D = 0.06;                 // metres
const A1 = Math.PI * (PLUNGER_D / 2) ** 2;             // plunger area, m^2
const A2 = Math.PI * (RAM_D / 2) ** 2;                 // ram area, m^2
const AREA_RATIO = A2 / A1;                            // 25
const STROKE_MM = 25;                                  // plunger stroke
const LOADS = [500, 1000, 2000, 3000];                 // kg on the ram
const G = 9.81;

// ---------- drawing (scene units) ----------
const PY = 0.28;                       // height of the oil lines in the base
const PB0 = 0.55, S = 0.6;             // plunger bottom face at the bottom of the stroke, stroke length
const PLEN = 2.0, RP = 0.14;           // plunger length and radius
const RR = RP * Math.sqrt(AREA_RATIO); // ram radius: 0.7, same 1:5 ratio as the real parts
const RAM_LEN = 2.0, RAM_Y0 = 0.55;    // ram length, ram bottom face when fully down
const RAM_MAX = 1.1;                   // ram travel
const RAM_START = 0.3;
const RX = 2.55;                       // ram centre line
const RES = { x: -2.2, r: 0.85, top: 1.4 };
const LEVEL0 = 1.22;                   // reservoir oil level with the ram fully down
const LEVEL_DROP = (RR * RR) / ((RES.r - 0.05) ** 2);   // oil leaving the tank fills the ram: volume is kept
const LINK = 0.35, PIN = 0.7, HANDLE_LEN = 3.0;          // link length, pivot->pin, pivot->grip
const PIVX = 0.67;                                      // pivot sits so the pin swings either side of the plunger axis
const YP = PB0 + PLEN + S / 2 + LINK;                   // pivot height: lever level at mid stroke
const LEVER = HANDLE_LEN / PIN;                         // handle leverage, about 4.3

const h = (phi) => (1 - Math.cos(phi * D2R)) / 2;       // plunger height 0..1
const loadKg = (m) => LOADS[m.loadIdx ?? 1];
const ramBar = (m) => (loadKg(m) * G / A2) / 1e5;      // oil pressure needed to hold the load (bar, gauge)
const OPEN = 186;                                        // outlet opens once the pump side matches the ram side
function chamber(phi, m) {                               // pump chamber pressure (bar, gauge)
  if (phi < 180) return 0;                               // a slight suction while drawing; shown as 0
  return ramBar(m) * smooth(180, OPEN, phi);             // oil barely squashes, so it matches the ram within a few degrees
}

const C = { lo: HUES.blue, hi: HUES.red, back: HUES.ochre };

export default {
  id: 'hydraulic-press',
  meta: {
    pageTitle: 'How a Hydraulic Piston Works',
    fig: 'Fig. 03',
    caption: 'Hand pump · two check valves · 25:1 ram',
    title: 'How a <em>hydraulic piston</em> multiplies force',
    lede: 'A thin plunger pushes oil under a piston with 25 times its area. The pressure is the same everywhere in the oil, so a gentle push on the handle lifts a car.',
    titleBlock: { title: 'Hydraulic press', dwg: 'HYD-PR-003' },
    alt: 'Interactive 3D cutaway of a hand-pumped hydraulic press lifting a load',
    layout: 'sheet',
  },
  cycle: 360,
  start: 40,
  phases: [
    { name: 'Draw', nick: 'fill', list: 'Draw', short: 'DRAW', key: 'Oil drawn in', color: C.lo,
      text: 'Lift the handle and the small plunger rises. That leaves room under it, so oil from the reservoir pushes the inlet check valve open and fills the pump. The outlet valve stays shut, so the oil under the big ram cannot come back and the load stays up.' },
    { name: 'Push', nick: 'lift', list: 'Push', short: 'PUSH', key: 'Oil pushed under the ram', color: C.hi,
      text: 'Push the handle down. Oil hardly squashes, so the pressure jumps until it matches the oil under the ram, the inlet valve is pressed shut and the outlet valve opens. That same pressure acts on 25 times the area, so the ram gets 25 times the force. The price: it rises only 1/25 as far, about 1 mm a stroke.' },
  ],
  bounds: () => [0, 180],
  instances: { count: 1, label: 'Pump', short: 'Pump', offset: [0] },
  driver: {
    inputLabel: 'Pumping speed',
    inputHint: 'How fast you work the handle, in strokes per minute.',
    input: 0.45,
    target: (x) => 20 + 60 * x,                 // strokes per minute
    inputFormat: (x) => `${Math.round(20 + 60 * x)}/min`,
    inertia: 2.5,
    degPerSec: (spm) => (spm / 60) * 360,
  },
  speeds: [4, 2, 1],
  speed: 2,
  gauge: { max: 120, red: 100, minor: 5, major: 20, label: 'PUMP · BAR', unit: 'bar',
    value: (s) => chamber(s.phi[0], s.mech), readout: (v) => v.toFixed(0) },
  plot: { label: 'Pump pressure vs plunger height', x: (phi) => h(phi), y: (phi, s) => chamber(phi, s.mech),
    yUnit: 'bar', xTicks: ['bottom', 'plunger', 'top'], yMin: 20 },
  chart: {
    label: 'Stroke chart',
    note: 'Same pressure everywhere in the oil. The ram has 25 times the plunger\'s area, so it gets 25 times the force and moves 1/25 as far.',
    markers: [],
  },
  layers: [{ key: 'casing', label: 'Cylinders', on: true }, { key: 'flow', label: 'Oil flow', on: true }],
  actions: [
    { label: 'Change load', run: (s) => { s.mech.loadIdx = ((s.mech.loadIdx ?? 1) + 1) % LOADS.length; } },
    { label: 'Open release valve', run: (s) => { if (s.mech.ram > 0.001) s.mech.releasing = true; } },
  ],
  view: { target: [0.15, 2.4, 0], dir: [1.0, 0.5, 4.2], radius: 3.6, radiusCompact: 4.4, radiusFigure: 3.8, minDist: 6, maxDist: 40,
    box: [[-3.1, 0, -0.95], [3.3, 5.1, 0.95]] },
  compactCallouts: [1, 3, 5, 6, 8, 10],

  build(kit, { state }) {
    const { THREE, part, ghost, ghostRings, M, lineMat, xCyl, inkRing, stream, scene, springGeometry } = kit;
    const root = new THREE.Group();
    scene.add(root);
    state.mech.ram = RAM_START;
    state.mech.loadIdx = 1;
    state.mech.releasing = false;
    state.mech.strokes = 0;
    const C_LO = new THREE.Color(C.lo), C_HI = new THREE.Color(C.hi);
    const tmpColor = new THREE.Color();
    const casing = new THREE.Group();
    root.add(casing);
    const oilMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const column = (r, mat) => {                     // unit-height oil column, grows from its base
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 40).translate(0, 0.5, 0), mat);
      m.renderOrder = 2;
      return m;
    };
    const pipeCurve = (pts) => new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
    function pipe(curve, r = 0.075) {
      const g = new THREE.Group();
      g.add(part(new THREE.TubeGeometry(curve, 48, r, 14), M.glass, { edges: false, outline: false }));
      g.add(ghostRings(curve, r, 6));
      casing.add(g);
      return g;
    }
    function pipeOil(curve, mat) {
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.05, 10), mat);
      m.renderOrder = 2;
      root.add(m);
      return m;
    }

    /* ---------- floor + base plate ---------- */
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-3.6, 0, 0), new THREE.Vector3(3.9, 0, 0)]), lineMat));
    const base = part(new THREE.BoxGeometry(6.6, 0.12, 1.9), M.dark);
    base.position.set(0.15, 0.06, 0);
    root.add(base);

    /* ---------- reservoir (glass tank, oil level falls as the ram rises) ---------- */
    const resGlass = part(new THREE.CylinderGeometry(RES.r, RES.r, RES.top - 0.12, 48, 1, true), M.glass, { edges: false, outline: false });
    resGlass.position.set(RES.x, (RES.top + 0.12) / 2, 0);
    casing.add(resGlass);
    const resLines = ghost(new THREE.CylinderGeometry(RES.r + 0.005, RES.r + 0.005, RES.top - 0.12, 48, 1, true));
    resLines.position.copy(resGlass.position);
    casing.add(resLines);
    [0.12, RES.top].forEach((y) => { const r = inkRing(RES.r + 0.005, y, lineMat, 64); r.position.x = RES.x; casing.add(r); });
    const lid = part(new THREE.CylinderGeometry(RES.r + 0.04, RES.r + 0.04, 0.1, 48), M.dark);
    lid.position.set(RES.x, RES.top + 0.05, 0);
    root.add(lid);
    const breather = part(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16), M.rubber);
    breather.position.set(RES.x + 0.35, RES.top + 0.18, 0.2);
    root.add(breather);
    const resOilMat = oilMat(C_LO, 0.42);
    const resOil = column(RES.r - 0.05, resOilMat);
    resOil.position.set(RES.x, 0.12, 0);
    root.add(resOil);

    /* ---------- pump: body, barrel, plunger ---------- */
    const pumpBody = ghost(new THREE.BoxGeometry(0.5, 0.3, 0.5));
    pumpBody.position.set(0, 0.27, 0);
    casing.add(pumpBody);
    const pumpBarrel = part(new THREE.CylinderGeometry(0.2, 0.2, 1.75 - 0.42, 32, 1, true), M.glass, { edges: false, outline: false });
    pumpBarrel.position.set(0, (1.75 + 0.42) / 2, 0);
    casing.add(pumpBarrel);
    const pumpLines = ghost(new THREE.CylinderGeometry(0.205, 0.205, 1.75 - 0.42, 32, 1, true));
    pumpLines.position.copy(pumpBarrel.position);
    casing.add(pumpLines);
    casing.add(inkRing(0.205, 0.42, lineMat, 40));
    const gland = part(new THREE.CylinderGeometry(0.25, 0.25, 0.15, 32), M.dark);
    gland.position.set(0, 1.82, 0);
    root.add(gland);
    const plunger = new THREE.Group();
    root.add(plunger);
    const plungerRod = part(new THREE.CylinderGeometry(RP, RP, PLEN, 24), M.steel);
    plungerRod.position.y = PLEN / 2;
    plunger.add(plungerRod);
    const plungerSeal = part(new THREE.TorusGeometry(RP + 0.005, 0.025, 8, 32).rotateX(Math.PI / 2), M.rubber, { edges: false });
    plungerSeal.position.y = 0.12;
    plunger.add(plungerSeal);
    const clevis = part(new THREE.BoxGeometry(0.16, 0.1, 0.16), M.dark);
    clevis.position.y = PLEN + 0.04;
    plunger.add(clevis);
    const pumpOilMat = oilMat(C_LO, 0.35);
    const pumpOil = column(0.16, pumpOilMat);
    pumpOil.position.set(0, 0.2, 0);
    root.add(pumpOil);

    /* ---------- lever: pivot post, lever, link ---------- */
    const post = part(new THREE.BoxGeometry(0.14, YP - 0.12, 0.14), M.dark);
    post.position.set(PIVX, (YP + 0.12) / 2, -0.22);
    root.add(post);
    const pivotPin = part(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 16).rotateX(Math.PI / 2), M.steel);
    pivotPin.position.set(PIVX, YP, -0.1);
    root.add(pivotPin);
    const lever = new THREE.Group();
    lever.position.set(PIVX, YP, 0);
    root.add(lever);
    const leverBar = part(xCyl(0.06, HANDLE_LEN + 0.25), M.steel);
    leverBar.position.x = -(HANDLE_LEN + 0.25) / 2 + 0.2;
    lever.add(leverBar);
    const leverBoss = part(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 24).rotateX(Math.PI / 2), M.dark);
    lever.add(leverBoss);
    const grip = part(xCyl(0.11, 0.6, 24), M.rubber);
    grip.position.x = -HANDLE_LEN + 0.15;
    lever.add(grip);
    const pinBoss = part(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 16).rotateX(Math.PI / 2), M.dark);
    pinBoss.position.x = -PIN;
    lever.add(pinBoss);
    const link = part(new THREE.CylinderGeometry(0.04, 0.04, 1, 12), M.steel);
    root.add(link);

    /* ---------- check valves (ball, seat, spring) in the lines ---------- */
    function checkValve(x) {
      const g = new THREE.Group();
      g.position.set(x, PY, 0);
      root.add(g);
      const body = ghost(xCyl(0.15, 0.42, 24));
      casing.add(body);
      body.position.set(x, PY, 0);
      const seat = part(new THREE.TorusGeometry(0.075, 0.03, 10, 24).rotateY(Math.PI / 2), M.steel, { edges: false });
      seat.position.x = -0.12;
      g.add(seat);
      const ball = part(new THREE.SphereGeometry(0.085, 20, 14), M.ceramic);
      g.add(ball);
      const spring = part(springGeometry(0.06, 5, 0.012), M.steel, { edges: false, outline: false });
      spring.rotation.z = -Math.PI / 2;            // the spring's +Y runs along +X
      g.add(spring);
      const stop = part(xCyl(0.1, 0.03, 20), M.steel, { edges: false });
      stop.position.x = 0.19;
      g.add(stop);
      const set = (lift) => {                       // lift 0 shut .. 1 open: the ball moves off its seat, the spring squashes
        ball.position.x = -0.08 + 0.07 * lift;
        spring.position.x = ball.position.x + 0.08;
        spring.scale.y = Math.max(0.02, 0.175 - spring.position.x);
      };
      set(0);
      return { g, ball, set };
    }
    const inlet = checkValve(-0.55);
    const outlet = checkValve(1.05);

    /* ---------- oil lines ---------- */
    const inletCurve = pipeCurve([new THREE.Vector3(RES.x + 0.7, PY, 0), new THREE.Vector3(-0.8, PY, 0), new THREE.Vector3(-0.15, PY, 0)]);
    const pumpOutCurve = pipeCurve([new THREE.Vector3(0.15, PY, 0), new THREE.Vector3(0.55, PY, 0), new THREE.Vector3(0.84, PY, 0)]);
    const ramInCurve = pipeCurve([new THREE.Vector3(1.26, PY, 0), new THREE.Vector3(1.9, PY, 0), new THREE.Vector3(RX - 0.3, PY, 0)]);
    const returnCurve = pipeCurve([new THREE.Vector3(RX - 0.35, PY, -0.45), new THREE.Vector3(RX - 0.6, PY, -0.45), new THREE.Vector3(0.5, PY, -0.45),
      new THREE.Vector3(RES.x + 0.55, PY, -0.45)]);
    pipe(inletCurve); pipe(pumpOutCurve); pipe(ramInCurve); pipe(returnCurve, 0.065);
    const loOilMat = oilMat(C_LO, 0.32), hiOilMat = oilMat(C_HI, 0.5), midOilMat = oilMat(C_LO, 0.35), backOilMat = oilMat(C_LO, 0.25);
    pipeOil(inletCurve, loOilMat); pipeOil(pumpOutCurve, midOilMat); pipeOil(ramInCurve, hiOilMat); pipeOil(returnCurve, backOilMat);

    /* ---------- ram cylinder, ram, saddle, load ---------- */
    const ramBlock = ghost(new THREE.CylinderGeometry(RR + 0.15, RR + 0.15, 0.3, 48));
    ramBlock.position.set(RX, 0.27, 0);
    casing.add(ramBlock);
    const ramGlass = part(new THREE.CylinderGeometry(RR + 0.1, RR + 0.1, 2.4 - 0.42, 48, 1, true), M.glass, { edges: false, outline: false });
    ramGlass.position.set(RX, (2.4 + 0.42) / 2, 0);
    casing.add(ramGlass);
    const ramLines = ghost(new THREE.CylinderGeometry(RR + 0.105, RR + 0.105, 2.4 - 0.42, 48, 1, true));
    ramLines.position.copy(ramGlass.position);
    casing.add(ramLines);
    [0.42, 2.4].forEach((y) => { const r = inkRing(RR + 0.105, y, lineMat, 64); r.position.x = RX; casing.add(r); });
    const ramGland = part(new THREE.CylinderGeometry(RR + 0.14, RR + 0.14, 0.12, 48, 1, true), M.dark);
    ramGland.position.set(RX, 2.46, 0);
    root.add(ramGland);
    const ram = new THREE.Group();
    ram.position.x = RX;
    root.add(ram);
    const ramBody = part(new THREE.CylinderGeometry(RR, RR, RAM_LEN, 48), M.alloy);
    ramBody.position.y = RAM_LEN / 2;
    ram.add(ramBody);
    const ramSeal = part(new THREE.TorusGeometry(RR + 0.02, 0.035, 8, 48).rotateX(Math.PI / 2), M.rubber, { edges: false });
    ramSeal.position.y = 0.14;
    ram.add(ramSeal);
    const saddle = part(new THREE.CylinderGeometry(0.5, 0.55, 0.12, 40), M.dark);
    saddle.position.y = RAM_LEN + 0.06;
    ram.add(saddle);
    const loadGroup = new THREE.Group();
    loadGroup.position.y = RAM_LEN + 0.12;
    ram.add(loadGroup);
    const slabs = LOADS.map((_, k) => {
      const sl = part(new THREE.BoxGeometry(1.55 - k * 0.06, 0.28, 1.0), M.steel);
      sl.position.y = 0.14 + k * 0.29;
      loadGroup.add(sl);
      return sl;
    });
    const ramOilMat = oilMat(C_HI, 0.45);
    const ramOil = column(RR + 0.08, ramOilMat);
    ramOil.position.set(RX, 0.2, 0);
    root.add(ramOil);

    /* ---------- release valve on the return line ---------- */
    const relX = 1.65;
    const relBody = part(xCyl(0.12, 0.3, 20), M.dark);
    relBody.position.set(relX, PY, -0.45);
    root.add(relBody);
    const relStem = part(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), M.steel);
    relStem.position.set(relX, PY + 0.3, -0.45);
    root.add(relStem);
    const knob = new THREE.Group();
    knob.position.set(relX, PY + 0.58, -0.45);
    root.add(knob);
    knob.add(part(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 6), M.dark));
    const knobMark = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.045, 0), new THREE.Vector3(0.15, 0.045, 0)]),
      new THREE.LineBasicMaterial({ color: 0xe5482f }));
    knob.add(knobMark);

    /* ---------- pressure gauge on the pump side ---------- */
    const teeX = 0.48;
    const tee = part(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 12), M.steel);
    tee.position.set(teeX, PY + 0.21, 0.08);
    root.add(tee);
    const gauge = new THREE.Group();
    gauge.position.set(teeX, PY + 0.55, 0.16);
    gauge.rotation.x = Math.PI / 2 - 0.25;
    root.add(gauge);
    gauge.add(part(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 40), M.dark));
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    face.position.y = 0.042;
    gauge.add(face);
    const ticks = [];
    for (let k = 0; k <= 12; k++) {
      const a = (-225 + 270 * k / 12) * D2R, r0 = k % 2 === 0 ? 0.12 : 0.14;
      ticks.push(new THREE.Vector3(Math.cos(a) * r0, 0.045, -Math.sin(a) * r0), new THREE.Vector3(Math.cos(a) * 0.17, 0.045, -Math.sin(a) * 0.17));
    }
    gauge.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks), lineMat));
    const needle = new THREE.Group();
    needle.position.y = 0.048;
    needle.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.15, 0, 0)]), new THREE.LineBasicMaterial({ color: 0xe5482f })));
    gauge.add(needle);

    /* ---------- oil flow ---------- */
    const flow = new THREE.Group();
    root.add(flow);
    const drawStream = stream([new THREE.Vector3(RES.x - 0.2, 0.75, 0.2), new THREE.Vector3(RES.x + 0.3, 0.4, 0.1), new THREE.Vector3(RES.x + 0.75, PY, 0),
      new THREE.Vector3(-0.8, PY, 0), new THREE.Vector3(-0.3, PY, 0), new THREE.Vector3(0, PY + 0.1, 0), new THREE.Vector3(0, 0.8, 0)], C_LO, { parent: flow, count: 38 });
    const pushStream = stream([new THREE.Vector3(0, 0.75, 0), new THREE.Vector3(0, PY + 0.08, 0), new THREE.Vector3(0.3, PY, 0),
      new THREE.Vector3(1.05, PY, 0), new THREE.Vector3(1.9, PY, 0), new THREE.Vector3(RX - 0.2, PY + 0.05, 0), new THREE.Vector3(RX, 0.5, 0.1),
      new THREE.Vector3(RX + 0.1, 0.65, 0.2)], C_HI, { parent: flow, count: 44 });
    const backStream = stream([new THREE.Vector3(RX, 0.5, -0.1), new THREE.Vector3(RX - 0.35, PY, -0.45), new THREE.Vector3(relX, PY, -0.45),
      new THREE.Vector3(0.5, PY, -0.45), new THREE.Vector3(RES.x + 0.55, PY, -0.45), new THREE.Vector3(RES.x + 0.2, 0.55, -0.2)], new THREE.Color(C.back), { parent: flow, count: 40 });
    let drawFlow = 0, pushFlow = 0, backFlow = 0, knobTurn = 0;

    /* ---------- pose ---------- */
    let lastTheta = state.theta;
    const vA = new THREE.Vector3(), vB = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let yb = PB0;
    function pose(theta, dt, s) {
      const dTheta = theta - lastTheta;
      lastTheta = theta;
      const m = s.mech;
      const phi = s.phi[0];
      const hh = h(phi);

      // plunger, lever, link: all from phi
      yb = PB0 + S * hh;
      plunger.position.y = yb;
      const sinA = Math.max(-1, Math.min(1, (yb + PLEN + 0.06 + LINK - YP) / PIN));
      const alpha = Math.asin(sinA);
      lever.rotation.z = -alpha;
      lever.localToWorld(vA.set(-PIN, 0, 0));
      vB.set(0, yb + PLEN + 0.06, 0);
      link.position.copy(vA).add(vB).multiplyScalar(0.5);
      link.scale.y = vA.distanceTo(vB);
      link.quaternion.setFromUnitVectors(up, vA.clone().sub(vB).normalize());

      // the ram only rises while theta moves forward through the push stroke (never on wall time)
      const step = Math.abs(dTheta) < 180 ? dTheta : 0;
      if (step > 0 && !m.releasing) {
        const prevPhi = mod(phi - step, 360);
        const segs = prevPhi <= phi ? [[prevPhi, phi]] : [[prevPhi, 360], [0, phi]];
        for (const [a, b] of segs) {
          const lo = Math.max(a, OPEN);
          if (b > lo) m.ram += (S / AREA_RATIO) * (h(lo) - h(b));
        }
        if (prevPhi > phi) m.strokes += 1;
        if (m.ram >= RAM_MAX) { m.ram = RAM_MAX; m.releasing = true; }   // full height: let it back down so the page keeps teaching
      }
      if (m.releasing) { m.ram = Math.max(0, m.ram - dt * 0.45); if (m.ram <= 0) m.releasing = false; }
      ram.position.y = RAM_Y0 + m.ram;
      slabs.forEach((sl, k) => { sl.visible = k <= m.loadIdx; });
      ramOil.scale.y = RAM_Y0 + m.ram + 0.02 - 0.2;
      resOil.scale.y = Math.max(0.05, LEVEL0 - m.ram * LEVEL_DROP - 0.12);

      // valves
      const inLift = phi < 180 ? smooth(2, 12, phi) * (1 - smooth(168, 180, phi)) : 0;
      const outLift = phi >= OPEN ? smooth(OPEN, OPEN + 8, phi) * (1 - smooth(350, 360, phi)) : 0;
      inlet.set(m.releasing ? 0 : inLift);
      outlet.set(m.releasing ? 0 : outLift);

      // oil colours: blue = low pressure, red = holding the load
      pumpOil.scale.y = yb - 0.2;
      const k = clamp01(chamber(phi, m) / Math.max(1, ramBar(m)));
      pumpOilMat.color.copy(tmpColor.copy(C_LO).lerp(C_HI, k));
      midOilMat.color.copy(pumpOilMat.color);
      pumpOilMat.opacity = midOilMat.opacity = 0.3 + 0.25 * k;

      // flows follow the handle; the release flow follows the valve
      drawFlow += ((inLift > 0.3 && !m.releasing ? 1 : 0) - drawFlow) * Math.min(1, dt * 8);
      pushFlow += ((outLift > 0.3 && !m.releasing ? 1 : 0) - pushFlow) * Math.min(1, dt * 8);
      backFlow += ((m.releasing ? 1 : 0) - backFlow) * Math.min(1, dt * 6);
      drawStream.advance(Math.max(0, step) * 0.006);
      pushStream.advance(Math.max(0, step) * 0.006);
      backStream.advance(m.releasing ? dt * 0.5 : 0);
      drawStream.mat.opacity = drawFlow * 0.95;
      pushStream.mat.opacity = pushFlow * 0.95;
      backStream.mat.opacity = backFlow * 0.95;

      knobTurn += ((m.releasing ? 1 : 0) - knobTurn) * Math.min(1, dt * 6);
      knob.rotation.y = -knobTurn * 2.2;
      needle.rotation.y = (-225 + 270 * clamp01(chamber(phi, m) / 120)) * D2R;
    }

    const valve = (open) => (open ? { text: 'open', cls: 'on' } : 'shut');
    const kN = (m) => (loadKg(m) * G / 1000).toFixed(1);
    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'casing') casing.visible = on;
        if (key === 'flow') { flow.visible = on; [resOil, pumpOil, ramOil].forEach((o) => { o.visible = on; }); }
      },
      callouts: [
        { n: 1, name: 'Handle', at: (v) => grip.getWorldPosition(v) },
        { n: 2, name: 'Pivot', at: (v) => v.set(PIVX, YP, 0) },
        { n: 3, name: 'Small plunger', at: (v) => v.set(-RP, yb + 1.45, 0) },
        { n: 4, name: 'Pump cylinder', at: (v) => v.set(-0.2, 1.1, 0.05) },
        { n: 5, name: 'Inlet check valve', at: (v) => inlet.ball.getWorldPosition(v) },
        { n: 6, name: 'Outlet check valve', at: (v) => outlet.ball.getWorldPosition(v) },
        { n: 7, name: 'Oil reservoir', at: (v) => v.set(RES.x - 0.45, 0.75, RES.r * 0.85) },
        { n: 8, name: 'Big ram', at: (v) => v.set(RX - RR, ram.position.y + 1.75, 0.1) },
        { n: 9, name: 'Ram cylinder', at: (v) => v.set(RX + RR + 0.1, 1.0, 0) },
        { n: 10, name: 'Load', at: (v) => v.set(RX + 0.7, ram.position.y + RAM_LEN + 0.26, 0.4) },
        { n: 11, name: 'Release valve', at: (v) => knob.getWorldPosition(v) },
        { n: 12, name: 'Pressure gauge', at: (v) => gauge.localToWorld(v.set(0, 0.05, 0)) },
      ],
      readouts: [
        { label: 'Valves', value: ({ phi, s }) => {
          if (s.mech.releasing) return { text: 'releasing', cls: 'hot' };
          if (phi < 180) return { text: 'inlet open', cls: 'on' };
          return phi >= OPEN ? { text: 'outlet open', cls: 'on' } : 'both shut';
        } },
        { label: 'Oil pressure', value: ({ phi, s }) => `${chamber(phi, s.mech).toFixed(0)} bar` },
        { label: 'Your push', value: ({ phi, s }) => (phi >= 180
          ? `${Math.round(chamber(phi, s.mech) * 1e5 * A1 / LEVER)} N`
          : 'lifting, ~0 N') },
        { label: 'Ram force', value: ({ s }) => `${kN(s.mech)} kN (${loadKg(s.mech).toLocaleString('en')} kg)` },
        { label: 'Ram lift', value: ({ s }) => ({ text: `${Math.round(s.mech.ram / S * STROKE_MM)} mm`, cls: s.mech.ram >= RAM_MAX - 0.01 ? 'hot' : '' }) },
      ],
    };
  },
};
