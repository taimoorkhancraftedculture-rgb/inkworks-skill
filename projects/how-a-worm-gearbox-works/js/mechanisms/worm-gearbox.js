/* =========================================================================
   Mechanism: worm gearbox driving a winch (a small hoist).
   A single-start steel worm on the motor shaft turns a 40-tooth bronze worm wheel.
   The wheel shares its shaft with a winch drum that lifts a load off the floor.

   Driver variable theta = worm (motor shaft) angle in degrees.
   One worm turn moves the wheel exactly one tooth, so a tooth takes three worm turns to cross
   the mesh. That journey is the cycle: 1080 degrees, three phases of one turn each
   (Enter, Drive, Leave). Three teeth are always in the mesh, one in each phase, so they are
   the three "instances", offset by one worm turn each, like the cylinders of an engine.

   Real behaviour, simplified numbers:
     - ratio = teeth / starts = 40 / 1 = 40:1
     - lead angle of the thread about 4.6 degrees (tan = lead / worm pitch circumference)
     - efficiency with sliding friction mu 0.06 and a 20 degree pressure angle: about 55%
     - back-driving with static friction mu 0.1 needs tan(lead) > mu cos(20): it is not, so the
       load cannot turn the worm (self-locking)
     - the load share of one tooth across the mesh is drawn as (2/3) sin^2, so the three
       teeth always add up to 100%. Real contact is more irregular; the sharing is the point.

   The load height is state (state.mech.lift). It follows how far the worm turns, both ways:
   play and forward scrubs lift it, scrubbing back lowers it. "Lower the load" pauses the cycle
   and runs the motor in reverse (state.mech.back) until the load is on the floor again; the
   reverse run always ends on a whole number of worm turns so the teeth line up with the
   cycle again.
   ========================================================================= */
import { HUES, mod, clamp01, smooth, D2R } from '../kit.js';

// ---------- real numbers (for the readouts) ----------
const TEETH = 40, STARTS = 1, RATIO = TEETH / STARTS;
const MU_RUN = 0.06, MU_STATIC = 0.1, PRESSURE = 20 * D2R;
const LOADS = [100, 250, 500];                      // kg
const DRUM_R_REAL = 0.05;                           // m
const G = 9.81;

// ---------- drawing (scene units) ----------
const R = 1.3;                                      // wheel pitch radius
const PITCH = (2 * Math.PI) / TEETH;                // angle between teeth
const p = R * PITCH;                                // circular pitch = worm lead (single start)
const MOD = p / Math.PI;                            // module
const RW = 0.4;                                     // worm pitch radius
const TAN_LEAD = (p * STARTS) / (2 * Math.PI * RW);  // about 0.081: 4.6 degrees
const EFF = (Math.cos(PRESSURE) - MU_RUN * TAN_LEAD) / (Math.cos(PRESSURE) + MU_RUN / TAN_LEAD);
const LOCKS = Math.cos(PRESSURE) - MU_STATIC / TAN_LEAD < 0;   // back-drive efficiency below zero
const YW = 0.8;                                     // worm axis height
const YC = YW + R + RW;                             // wheel centre height (centre distance 1.7)
const DZ = 2.0;                                     // drum position along the output shaft
const RD = 0.24;                                    // drum radius
const LIFT_PER_DEG = (RD * D2R) / RATIO;            // load rise per worm degree
const SLAB_H = 0.2;
const CYCLE = 1080;

const C = { enter: HUES.blue, drive: HUES.red, leave: HUES.ochre };
const share = (phi) => (2 / 3) * Math.sin((Math.PI * mod(phi, CYCLE)) / CYCLE) ** 2;   // of the load, 0..2/3
const toothPos = (phi) => (mod(phi, CYCLE) - 540) / 360;                              // pitches from the centre of the mesh
const loadKg = (m) => LOADS[m.loadIdx ?? 1];
const outNm = (m) => loadKg(m) * G * DRUM_R_REAL;
const inNm = (m) => outNm(m) / (RATIO * EFF);
const PH = ['entering', 'driving', 'leaving'];

export default {
  id: 'worm-gearbox',
  meta: {
    pageTitle: 'How a Worm Gearbox Works',
    fig: 'Fig. 04',
    caption: 'Single-start worm · 40-tooth bronze wheel · 40:1 hoist',
    title: 'How a <em>worm gearbox</em> slows a motor down',
    lede: 'A screw on the motor shaft pushes a bronze gear along one tooth per turn. Forty turns of the motor make one turn of the wheel, with about twenty times the turning force, and the load cannot drive it backwards.',
    titleBlock: { title: 'Worm gearbox', dwg: 'WRM-GB-004' },
    alt: 'Interactive 3D cutaway of a worm and worm-wheel gearbox lifting a load with a winch',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 150,
  phases: [
    { name: 'Enter', nick: 'touch', list: 'Enter', short: 'ENTER', key: 'Tooth entering the thread', color: C.enter,
      text: 'A tooth of the bronze wheel slides into the groove of the spinning thread. At first the thread only touches the edge of the tooth, so it carries a small share of the load.' },
    { name: 'Drive', nick: 'push', list: 'Drive', short: 'DRIVE', key: 'Thread pushing the tooth', color: C.drive,
      text: 'At the centre of the mesh the thread presses squarely on the tooth. Like a nut on a turning screw, the tooth is pushed along one tooth-width per turn of the worm. The thread slides across the tooth rather than rolling, so the gearbox runs in oil.' },
    { name: 'Leave', nick: 'hand over', list: 'Leave', short: 'LEAVE', key: 'Tooth leaving the thread', color: C.leave,
      text: 'The tooth slides out of the thread on the far side while the next one is already in the middle. Three teeth always share the work, which keeps a worm gear smooth and quiet.' },
  ],
  instances: { count: 3, label: 'Tooth', short: 'Tooth', offset: [0, 360, 720] },
  driver: {
    inputLabel: 'Motor speed',
    inputHint: 'How fast the motor turns the worm. The wheel turns 40 times slower.',
    input: 0.5,
    target: (x) => 200 + 1250 * x,                   // worm rpm
    inputFormat: (x) => `${Math.round(200 + 1250 * x)} rpm`,
    inertia: 2.2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  speeds: [40, 10, 2],
  speed: 40,
  gauge: { max: 1600, red: 1450, minor: 50, major: 200, tick: (v) => v / 100, label: 'RPM ×100', unit: 'rpm',
    value: (s) => s.rate, readout: (v) => Math.round(v) },
  plot: { label: 'Share of the load on one tooth', x: (phi) => mod(phi, CYCLE) / CYCLE, y: (phi) => share(phi) * 100,
    yUnit: '%', xTicks: ['enters', 'across the worm', 'leaves'], yMin: 80 },
  chart: {
    label: 'Mesh chart',
    note: 'Each row is one tooth crossing the worm. One worm turn moves the wheel one tooth, so a tooth takes three turns to cross.',
    markers: [{ at: 540, kind: 'tick' }],
  },
  layers: [{ key: 'casing', label: 'Housing', on: true }, { key: 'oil', label: 'Oil bath', on: true }],
  actions: [
    { label: 'Change load', run: (s) => { s.mech.loadIdx = ((s.mech.loadIdx ?? 1) + 1) % LOADS.length;} },
    { label: 'Lower the load', run: (s) => {
      if (s.mech.lift > 0.005 && !s.mech.lowering) { s.mech.lowering = true; window.__sheet?.setPlaying(false); }
    } },
  ],
  view: { target: [0.45, 1.95, 0.75], dir: [4.2, 1.9, 3.9], radius: 3.2, radiusCompact: 3.9, radiusFigure: 3.35, minDist: 5, maxDist: 40,
    box: [[-1.6, 0, -0.75], [3.2, 4.15, 2.5]] },
  compactCallouts: [1, 3, 5, 9, 11],

  build(kit, { state }) {
    const { THREE, part, ghost, M, lineMat, xCyl, inkRing, toon, markLine, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);
    Object.assign(state.mech, { lift: 0, back: 0, lowering: false, loadIdx: 1, psi: state.theta });
    const casing = new THREE.Group();
    root.add(casing);
    const zCyl = (r, len, seg = 40) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
    const bronze = M.copper;
    const tint = { enter: toon(C.enter), drive: toon(C.drive), leave: toon(C.leave) };
    const tints = [tint.enter, tint.drive, tint.leave];

    /* ---------- floor + base plate ---------- */
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.0, 0, 0), new THREE.Vector3(3.4, 0, 0)]), lineMat));
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.4, 0, 2.6), new THREE.Vector3(-1.4, 0, -0.8)]), lineMat));
    const base = part(new THREE.BoxGeometry(4.9, 0.12, 1.3), M.dark);
    base.position.set(0.75, 0.06, 0);
    root.add(base);

    /* ---------- housing: lower box round the worm, round cover over the wheel ---------- */
    const lower = ghost(new THREE.BoxGeometry(3.1, YW + 0.55 - 0.12, 1.0));
    lower.position.set(0, (YW + 0.55 + 0.12) / 2, 0);
    casing.add(lower);
    const cover = ghost(zCyl(R + MOD + 0.18, 0.86, 64));
    cover.position.set(0, YC, 0);
    casing.add(cover);
    const feet = part(new THREE.BoxGeometry(3.3, 0.06, 1.1), M.dark);
    feet.position.set(0, 0.15, 0);
    root.add(feet);

    /* ---------- oil bath: the worm dips in oil and carries it up into the mesh ---------- */
    const oilMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(HUES.ochre), transparent: true, opacity: 0.16, depthWrite: false });
    const oil = new THREE.Mesh(new THREE.BoxGeometry(3.0, YW + 0.05 - 0.2, 0.92), oilMat);
    oil.position.set(0, (YW + 0.05 + 0.2) / 2, 0);
    oil.renderOrder = 2;
    root.add(oil);
    const oilTop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1.5, YW + 0.05, -0.46), new THREE.Vector3(1.5, YW + 0.05, -0.46), new THREE.Vector3(1.5, YW + 0.05, 0.46), new THREE.Vector3(-1.5, YW + 0.05, 0.46)]),
    new THREE.LineBasicMaterial({ color: new THREE.Color(HUES.ochre), transparent: true, opacity: 0.6 }));
    root.add(oilTop);

    /* ---------- the worm: a steel screw on the motor shaft ---------- */
    const worm = new THREE.Group();
    worm.position.set(0, YW, 0);
    root.add(worm);
    const rootR = RW - 1.25 * MOD, tipR = RW + MOD;
    const tanP = Math.tan(PRESSURE);
    const wRoot = p / 2 + 2 * 1.25 * MOD * tanP, wTip = p / 2 - 2 * MOD * tanP;
    const TURNS = 6;
    function threadGeometry() {
      // a trapezoid profile swept along a helix; the tip height tapers to nothing at both ends
      const seg = 56, steps = TURNS * seg, x0 = -(TURNS / 2) * p;
      const prof = (h) => [[rootR - 0.01, -wRoot / 2], [rootR + (tipR - rootR) * h, -wTip / 2 - (wRoot - wTip) / 2 * (1 - h)],
        [rootR + (tipR - rootR) * h, wTip / 2 + (wRoot - wTip) / 2 * (1 - h)], [rootR - 0.01, wRoot / 2]];
      const pos = [];
      const pt = (i, j) => {
        const a = (i / seg) * Math.PI * 2, f = i / steps;
        const hgt = smooth(0, 0.07, f) * (1 - smooth(0.93, 1, f));
        const [r, dx] = prof(hgt)[j % 4];
        return [x0 + (p * a) / (2 * Math.PI) + dx, r * Math.cos(a), r * Math.sin(a)];
      };
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < steps; i++) {
          const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
          pos.push(...a, ...b, ...c, ...a, ...c, ...d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    }
    const threadGeo = threadGeometry();
    worm.add(part(threadGeo, M.steel, { edges: 40, outline: false }));
    worm.add(part(xCyl(rootR, TURNS * p + 0.1, 40), M.steel));
    const shaft = part(xCyl(0.12, 4.5, 24), M.steel);
    shaft.position.x = 0.65;
    worm.add(shaft);
    const wormMark = markLine(0.08, 0.12);
    wormMark.position.x = -1.68;
    worm.add(wormMark);
    // the worm's bearings sit in the housing walls
    const bearings = [-1.55, 1.55].map((x) => {
      const b = part(xCyl(0.22, 0.2, 32), M.dark);
      b.position.set(x, YW, 0);
      root.add(b);
      return b;
    });

    /* ---------- motor + coupling on the left ---------- */
    const motor = new THREE.Group();
    motor.position.set(2.55, YW, 0);
    root.add(motor);
    motor.add(part(xCyl(0.42, 1.05, 40), M.alloy));
    for (let k = 0; k < 7; k++) {
      const fin = part(xCyl(0.46, 0.04, 40), M.steel, { outline: false });
      fin.position.x = -0.42 + k * 0.14;
      motor.add(fin);
    }
    const endBell = part(xCyl(0.36, 0.14, 40), M.steel);
    endBell.position.x = -0.59;
    motor.add(endBell);
    const fanCap = part(xCyl(0.3, 0.2, 40), M.dark);
    fanCap.position.x = 0.62;
    motor.add(fanCap);
    const termBox = part(new THREE.BoxGeometry(0.34, 0.16, 0.3), M.steel);
    termBox.position.set(0, 0.48, 0);
    motor.add(termBox);
    const motorFoot = part(new THREE.BoxGeometry(0.8, YW - 0.12 - 0.25, 0.6), M.dark);
    motorFoot.position.set(2.55, (YW - 0.25 + 0.12) / 2, 0);
    root.add(motorFoot);
    const coupling = new THREE.Group();
    coupling.position.set(1.85, YW, 0);
    root.add(coupling);
    coupling.add(part(xCyl(0.2, 0.26, 24), M.steel));
    const cMark = markLine(0.07, 0.2);
    coupling.add(cMark);

    /* ---------- the worm wheel: bronze teeth on a steel web ---------- */
    const wheel = new THREE.Group();
    wheel.position.set(0, YC, 0);
    root.add(wheel);
    const FACE = 0.42;
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, R - 1.25 * MOD + 0.005, 0, Math.PI * 2, false);
    const ringHole = new THREE.Path();
    ringHole.absarc(0, 0, R - 0.36, 0, Math.PI * 2, true);
    ringShape.holes.push(ringHole);
    const rim = part(new THREE.ExtrudeGeometry(ringShape, { depth: FACE, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, -FACE / 2), bronze, { edges: 40 });
    wheel.add(rim);
    const webShape = new THREE.Shape();
    webShape.absarc(0, 0, R - 0.36 + 0.01, 0, Math.PI * 2, false);
    for (let k = 0; k < 6; k++) {
      const hole = new THREE.Path();
      const a = (k / 6) * Math.PI * 2;
      hole.absarc(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.17, 0, Math.PI * 2, true);
      webShape.holes.push(hole);
    }
    const hubHole = new THREE.Path();
    hubHole.absarc(0, 0, 0.1, 0, Math.PI * 2, true);
    webShape.holes.push(hubHole);
    wheel.add(part(new THREE.ExtrudeGeometry(webShape, { depth: 0.14, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, -0.07), M.steel, { edges: 40 }));
    wheel.add(part(zCyl(0.24, 0.5, 32), M.dark));
    const wheelMark = markLine(0.3, 0.26);
    wheelMark.position.z = 0.26;
    wheel.add(wheelMark);
    // teeth, one mesh each so the three in the mesh can wear their phase colour
    const tRoot = R - 1.25 * MOD - 0.01, tTip = R + MOD;
    const toothShape = new THREE.Shape();
    const tw = (w, r) => (w / 2) / r;                     // half-width -> angle at radius r
    const tp = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
    const pts = [tp(tRoot, -tw(wRoot, tRoot)), tp(R, -tw(p / 2, R)), tp(tTip, -tw(wTip, tTip)), tp(tTip, tw(wTip, tTip)), tp(R, tw(p / 2, R)), tp(tRoot, tw(wRoot, tRoot))];
    toothShape.moveTo(...pts[0]);
    pts.slice(1).forEach((q) => toothShape.lineTo(...q));
    toothShape.closePath();
    const toothGeo = new THREE.ExtrudeGeometry(toothShape, { depth: FACE, bevelEnabled: false }).translate(0, 0, -FACE / 2);
    const teeth = [];
    for (let k = 0; k < TEETH; k++) {
      const t = part(toothGeo, bronze, { edges: 40 });
      t.rotation.z = -Math.PI / 2 + (k + 0.5) * PITCH;
      wheel.add(t);
      teeth.push(t);
    }
    const toothMesh = (k) => teeth[mod(k, TEETH)].children[0];

    /* ---------- output shaft, wheel bearings, winch drum, rope and load ---------- */
    const out = new THREE.Group();
    out.position.set(0, YC, 0);
    root.add(out);
    const outShaft = part(zCyl(0.1, 2.6, 24), M.steel);
    outShaft.position.z = 0.65;
    out.add(outShaft);
    [-0.5, 0.5].forEach((z) => {
      const b = part(zCyl(0.2, 0.14, 32), M.dark);
      b.position.set(0, YC, z);
      root.add(b);
    });
    const drum = new THREE.Group();
    drum.position.z = DZ;
    out.add(drum);
    drum.add(part(zCyl(RD, 0.5, 40), M.alloy));
    [-0.27, 0.27].forEach((z) => { const f = part(zCyl(RD + 0.14, 0.04, 40), M.steel); f.position.z = z; drum.add(f); });
    const wrapPts = [];
    for (let k = 0; k <= 5 * 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      wrapPts.push(new THREE.Vector3(Math.cos(a) * (RD + 0.02), Math.sin(a) * (RD + 0.02), -0.2 + (k / (5 * 48)) * 0.4));
    }
    drum.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wrapPts), lineMat));
    const drumMark = markLine(0.12, RD + 0.03);
    drumMark.position.z = 0.25;
    drum.add(drumMark);
    const RX = -RD - 0.02;                                     // the rope leaves the drum on the left
    const rope = part(new THREE.CylinderGeometry(0.022, 0.022, 1, 10).translate(0, -0.5, 0), M.rubber, { edges: false });
    rope.position.set(RX, YC, DZ);
    root.add(rope);
    const loadG = new THREE.Group();
    loadG.position.set(RX, 0, DZ);
    root.add(loadG);
    const hook = new THREE.Group();
    loadG.add(hook);
    hook.add(part(new THREE.TorusGeometry(0.09, 0.025, 10, 24, Math.PI * 1.4).rotateZ(-Math.PI * 0.95), M.steel, { edges: false }));
    const hookBlock = part(new THREE.BoxGeometry(0.16, 0.14, 0.12), M.dark);
    hookBlock.position.y = 0.16;
    hook.add(hookBlock);
    const slabs = LOADS.map((_, k) => {
      const sl = part(new THREE.BoxGeometry(0.78 - k * 0.08, SLAB_H - 0.015, 0.6), M.steel);
      loadG.add(sl);
      return sl;
    });
    const chains = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat);
    loadG.add(chains);

    /* ---------- pose ---------- */
    let lastTheta = state.theta;
    let loadTop = 0;
    const tinted = new Set();
    function pose(theta, dt, s) {
      const m = s.mech;
      const dTheta = theta - lastTheta;
      lastTheta = theta;
      const step = Math.abs(dTheta) < CYCLE / 2 ? dTheta : 0;

      // lowering: the motor runs backwards with the cycle paused, until the load is down
      // and the worm has come back to a whole number of turns
      if (m.lowering) {
        const rate = Math.max(1080, (s.rate / 60) * 360 / s.slow);
        let d = rate * dt;
        if (m.lift <= 0) {
          const target = Math.ceil((m.back - 1e-6) / 360) * 360;   // the next whole turn (tolerant of float drift)
          if (m.back + d >= target - 1e-6) {
            d = 0; m.back = target; m.lowering = false;
            window.__sheet?.setPlaying(true);
          }
        }
        m.back += d;
        m.lift = Math.max(0, m.lift - d * LIFT_PER_DEG);
      } else if (step) {
        m.lift = Math.max(0, m.lift + step * LIFT_PER_DEG);   // forward lifts, scrubbing back lowers
        const liftMax = YC - 0.55 - ((m.loadIdx + 1) * SLAB_H + 0.28) - 0.24;   // hook stops short of the drum
        if (m.lift >= liftMax) { m.lift = liftMax; m.lowering = true; window.__sheet?.setPlaying(false); }
      }
      const psi = theta - m.back;                             // the worm's real angle
      m.psi = psi;
      worm.rotation.x = psi * D2R;
      coupling.rotation.x = psi * D2R;
      const beta = -(psi * D2R) / RATIO;
      wheel.rotation.z = beta;
      out.rotation.z = beta;

      // rope + load: the load sits on the floor at lift 0
      const n = m.loadIdx + 1;
      slabs.forEach((sl, k) => { sl.visible = k < n; sl.position.y = SLAB_H / 2 + k * SLAB_H; });
      const stackH = n * SLAB_H;
      loadTop = stackH + 0.28;
      const w = slabs[n - 1].children[0].geometry.parameters.width / 2 - 0.04;
      chains.geometry.setFromPoints([new THREE.Vector3(-w, stackH, 0.2), new THREE.Vector3(0, loadTop - 0.08, 0), new THREE.Vector3(w, stackH, 0.2), new THREE.Vector3(0, loadTop - 0.08, 0),
        new THREE.Vector3(-w, stackH, -0.2), new THREE.Vector3(0, loadTop - 0.08, 0), new THREE.Vector3(w, stackH, -0.2), new THREE.Vector3(0, loadTop - 0.08, 0)]);
      hook.position.y = loadTop;
      loadG.position.y = m.lift;
      rope.scale.y = Math.max(0.05, YC - (m.lift + loadTop + 0.24));

      // tint the three teeth in the mesh by their phase (only when the worm is on a whole turn)
      for (const t of tinted) t.material = bronze;
      tinted.clear();
      if (Math.abs(mod(m.back, 360)) < 1e-6 || Math.abs(mod(m.back, 360) - 360) < 1e-6) {
        for (let i = 0; i < 3; i++) {
          const phi = s.phi[i], u = toothPos(phi);
          const k = Math.round(-u - 0.5 + psi / 360);
          const mesh = toothMesh(k);
          const ph = Math.min(2, Math.floor(mod(phi, CYCLE) / 360));
          mesh.material = tints[ph];
          tinted.add(mesh);
        }
      }
    }

    const toothTip = (i, v, s) => {
      const u = toothPos(s.phi[i]);
      const a = -Math.PI / 2 - u * PITCH;
      return v.set(Math.cos(a) * (R + MOD * 0.4), YC + Math.sin(a) * (R + MOD * 0.4), FACE / 2);
    };
    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'casing') casing.visible = on;
        if (key === 'oil') { oil.visible = on; oilTop.visible = on; }
      },
      tagAnchor(i, v, where) {
        const u = toothPos(state.phi[i]);
        if (where === 'point') return toothTip(i, v, state);
        if (where === 'above') return v.set(-u * 1.05, YW - 0.8, 0.6);
        return v.set(-u * 0.62, YW - 0.62, 0.6);
      },
      callouts: [
        { n: 1, name: 'Electric motor', at: (v) => v.set(2.75, YW + 0.42, 0.1) },
        { n: 2, name: 'Coupling', at: (v) => v.set(1.85, YW + 0.2, 0) },
        { n: 3, name: 'Worm (steel screw)', at: (v) => v.set(0.45, YW - 0.1, tipR - 0.08) },
        { n: 4, name: 'Worm bearing', at: (v) => v.set(-1.55, YW + 0.22, 0) },
        { n: 5, name: 'Worm wheel (bronze)', at: (v) => v.set(-0.85, YC + 0.95, FACE / 2) },
        { n: 6, name: 'Output shaft', at: (v) => v.set(0, YC + 0.1, 1.0) },
        { n: 7, name: 'Oil bath', at: (v) => v.set(1.1, 0.4, 0.46) },
        { n: 8, name: 'Housing', at: (v) => v.set(1.05, YC + 1.0, 0.43) },
        { n: 9, name: 'Winch drum', at: (v) => v.set(0.25, YC + RD, DZ + 0.1) },
        { n: 10, name: 'Rope', at: (v) => v.set(RX, (YC + state.mech.lift + loadTop) / 2 + 0.2, DZ) },
        { n: 11, name: 'Load', at: (v) => v.set(RX - 0.3, state.mech.lift + SLAB_H * 0.6, DZ + 0.3) },
      ],
      readouts: [
        { label: 'Followed tooth', value: ({ phi, s }) => {
          if (s.mech.lowering) return 'running backwards';
          const k = Math.min(2, Math.floor(mod(phi, CYCLE) / 360));
          return { text: `${PH[k]} · ${Math.round(share(phi) * 100)}% of the push`, cls: k === 1 ? 'hot' : '' };
        } },
        { label: 'Worm → wheel', value: ({ s }) => `${Math.round(s.rate)} → ${(s.rate / RATIO).toFixed(1)} rpm (40:1)` },
        { label: 'Torque', value: ({ s }) => `motor ${inNm(s.mech).toFixed(1)} → wheel ${Math.round(outNm(s.mech))} N·m` },
        { label: 'Load', value: ({ s }) => `${loadKg(s.mech)} kg · ${Math.round(s.mech.lift / RD * DRUM_R_REAL * 1000)} mm up` },
        { label: 'If the motor stops', value: ({ s }) => {
          if (s.mech.lowering) return { text: 'motor reversed, lowering', cls: 'hot' };
          if (!s.playing && s.mech.lift > 0.01) return { text: 'holding: self-locking', cls: 'on' };
          return LOCKS ? 'the load stays put' : 'the load would fall';
        } },
      ],
    };
  },
};
