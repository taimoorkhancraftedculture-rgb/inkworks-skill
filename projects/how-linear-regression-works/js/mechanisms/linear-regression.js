/* =========================================================================
   LINEAR REGRESSION: fitting a straight line by least squares and gradient descent.

   Not a machine, so the "cycle" is one complete fit:
     Guess   (0-45)    the houses appear and the model starts from a flat guess
     Measure (45-120)  each miss (residual) is measured and squared, one house at a time
     Descend (120-300) N gradient descent steps roll the guess down the error bowl
     Predict (300-360) the fitted line prices a house it has never seen

   Everything is closed form in theta. Gradient descent on a quadratic error has an exact
   solution for step k: w_k = w* + V diag((1 - eta*lambda_j)^k) V^T (w0 - w*), so the page can
   scrub and step backwards like any other Inkworks mechanism.

   The model is price = slope * size + intercept. Internally the descent works on
   (slope, line height at size X0), the same line with the size axis shifted by X0. This is the
   usual "feature scaling" trick: it keeps the error bowl from being a thin trench. The readouts
   always show the real slope and intercept.
   ========================================================================= */
import { HUES, mod, clamp01, smooth } from '../kit.js';

// ---------- the cycle ----------
const B = [0, 45, 120, 300];          // phase start angles
const NSTEP = 20;                     // gradient descent steps in Descend
let X0 = 1.4;                         // size shift for the descent (set per data set, see analyse)
let MU0 = 1;                          // largest curvature of the current bowl (for the slider readout)
const LR = (x) => 0.04 * Math.pow(1.9 / 0.04, x);   // slider 0..1 -> eta x largest curvature, log scale
const GUESS = { m: 0, b: 0.8 };       // the first guess: a flat line at $80k
const XNEW = 3.3;                     // the new house we predict at the end (330 m2)

// ---------- data: house size (100 m2) vs price ($100k), seeded so "New data" is repeatable ----------
function rng(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function makeData(seed, outlier) {
  const r = rng(seed), n = 10, pts = [];
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const slope = 0.52 + 0.2 * r(), icpt = 0.6 + 0.4 * r();
  for (let i = 0; i < n; i++) {
    const x = 0.5 + 3.4 * (i + 0.2 + 0.6 * r()) / n;
    pts.push({ x, y: Math.min(4.0, Math.max(0.25, slope * x + icpt + 0.32 * gauss())) });
  }
  if (outlier) pts.push({ x: 3.55, y: 0.7, outlier: true });   // a big house that sold cheap
  return pts.sort((a, b) => a.x - b.x);
}

// ---------- the fit: everything the page needs about one data set ----------
function analyse(pts, f) {
  const n = pts.length;
  X0 = pts.reduce((a, p) => a + p.x, 0) / n - 0.35;   // a little off centre, so the bowl is a gently tilted oval
  let sxx = 0, sx = 0, sxy = 0, sy = 0;
  for (const p of pts) { const u = p.x - X0; sxx += u * u; sx += u; sxy += u * p.y; sy += p.y; }
  sxx /= n; sx /= n; sxy /= n; sy /= n;
  // error = mean((m*u + c - y)^2) = w^T A w - 2 g^T w + const, with A = [[sxx, sx], [sx, 1]]
  const det = sxx - sx * sx;
  const mStar = (sxy - sx * sy) / det, cStar = sy - mStar * sx;
  const err = (m, c) => { let e = 0; for (const p of pts) { const d = m * (p.x - X0) + c - p.y; e += d * d; } return e / n; };
  const eMin = err(mStar, cStar);
  // eigen of A (symmetric 2x2)
  const tr = sxx + 1, disc = Math.sqrt(((sxx - 1) / 2) ** 2 + sx * sx);
  const mu = [tr / 2 + disc, tr / 2 - disc];
  const vec = (l) => { const v = Math.abs(sx) > 1e-9 ? [sx, l - sxx] : (l === sxx ? [1, 0] : [0, 1]); const h = Math.hypot(...v); return [v[0] / h, v[1] / h]; };
  const V = [vec(mu[0]), vec(mu[1])];
  // learning rate: f = eta * largest curvature (2 * mu0). Stable while f < 2.
  const eta = f / (2 * mu[0]);
  MU0 = mu[0];
  const w0 = [GUESS.m, GUESS.b + GUESS.m * X0];
  const d0 = [w0[0] - mStar, w0[1] - cStar];
  const z0 = V.map((v) => v[0] * d0[0] + v[1] * d0[1]);
  const stepW = (k) => {
    const g = mu.map((l, j) => z0[j] * Math.pow(1 - eta * 2 * l, k));
    return [mStar + V[0][0] * g[0] + V[1][0] * g[1], cStar + V[0][1] * g[0] + V[1][1] * g[1]];
  };
  const steps = Array.from({ length: NSTEP + 1 }, (_, k) => stepW(k));
  const e0 = err(...w0);
  const shallow = Math.abs(Math.pow(1 - eta * 2 * mu[1], NSTEP));
  return { pts, n, mStar, cStar, eMin, err, mu, V, eta, f, w0, steps, e0, shallow, Ainv: [1 / det, sxx / det] };
}

// ---------- where in the fit we are, for any phi (pure, so the plot can sample it) ----------
function at(F, phi) {
  phi = mod(phi, 360);
  const o = { phi, w: F.w0, show: 1, line: 1, reveal: 1, step: -1, frac: 0, predict: 0, measured: 0 };
  if (phi < B[1]) {
    const u = phi / (B[1] - B[0]);
    o.show = u; o.line = smooth(0.55, 0.95, u); o.reveal = 0;
  } else if (phi < B[2]) {
    const u = (phi - B[1]) / (B[2] - B[1]);
    o.reveal = u;
  } else if (phi < B[3]) {
    const s = (phi - B[2]) / (B[3] - B[2]) * NSTEP;
    const k = Math.min(NSTEP - 1, Math.floor(s)), fr = smooth(0, 0.55, s - k);
    const a = F.steps[k], b = F.steps[k + 1];
    o.w = [a[0] + (b[0] - a[0]) * fr, a[1] + (b[1] - a[1]) * fr];
    o.step = k; o.frac = fr;
  } else {
    o.w = F.steps[NSTEP]; o.step = NSTEP;
    o.predict = smooth(0, 0.5, (phi - B[3]) / (360 - B[3]));
  }
  // error measured so far: every house's squared miss, counted as it is revealed
  let e = 0;
  F.pts.forEach((p, i) => {
    const d = o.w[0] * (p.x - X0) + o.w[1] - p.y;
    e += d * d * revealOf(o.reveal, i, F.n);
  });
  o.error = e / F.n;
  o.pct = 100 * o.error / F.e0;
  return o;
}
// house i is measured during its own slice of the Measure phase
const revealOf = (u, i, n) => smooth(i / n * 0.88, i / n * 0.88 + 0.12, u);

// world placement
const BX = -4.9, BY = 0;                                   // the graph board: data (0,0) sits here
const BOWL = { x: 2.55, y: 0.25, z: 0.4, half: 1.9, depth: 1.9 };
const YMAX = 4.4, XMAX = 4.3;

export default {
  id: 'linear-regression',
  meta: {
    pageTitle: 'How Linear Regression Works',
    fig: 'Fig. 04',
    caption: 'Linear regression · least squares by gradient descent',
    title: 'How linear regression <em>finds the line</em>',
    lede: 'Ten houses, their sizes and their prices. The model is one straight line, and learning means rolling down a bowl of error until the line fits best.',
    titleBlock: { title: 'Linear regression', dwg: 'LR-04-001', scale: 'n = 10' },
    alt: 'Interactive 3D linear regression: data points, a fitted line, squared errors and the error bowl',
    layout: 'sheet',
  },
  cycle: 360,
  start: 8,
  phases: [
    { name: 'Guess', nick: 'start', list: 'Guess', short: 'GUESS', key: 'First guess', color: HUES.grey,
      text: 'Each dot is one house: its size along the bottom, its price up the side. The model is just a straight line, price = slope × size + intercept, and it starts from a bad guess: a flat line.' },
    { name: 'Measure', nick: 'miss', list: 'Measure', short: 'MEASURE', key: 'Squared misses', color: HUES.ochre,
      text: 'For every house, measure how far the line misses its real price. That gap is the residual. Square it (the shaded square) so big misses count extra and misses above and below cannot cancel. The average of the squares is the error.' },
    { name: 'Descend', nick: 'learn', list: 'Descend', short: 'DESCEND', key: 'Gradient descent', color: HUES.blue,
      text: 'Every slope and intercept gives a different error, and together they make a bowl. Gradient descent feels which way is downhill and takes a step, again and again. The ball rolls down, the line tilts into place and the squares shrink.' },
    { name: 'Predict', nick: 'use', list: 'Predict', short: 'PREDICT', key: 'Prediction', color: HUES.red,
      text: 'At the bottom of the bowl the squared error is as small as it can be: this is the least-squares line. Give it a size it has never seen and it reads off a price.' },
  ],
  bounds: () => B,
  instances: { count: 1, label: 'Model', short: 'Fit', offset: [0] },
  driver: {
    inputLabel: 'Learning rate',
    inputHint: 'How big a step downhill each time.',
    input: 0.42,
    target: (x) => LR(x),       // the rate is the step size itself; it does not change the playback speed
    inputFormat: (x) => (LR(x) / (2 * MU0)).toFixed(2),
    inertia: 2,
    degPerSec: () => 30,               // one full fit in 12 s at 1x
  },
  speeds: [4, 2, 1],
  speed: 2,
  gauge: { max: 100, minor: 5, major: 25, label: 'ERROR', unit: '%', value: (s) => s.mech.cur?.pct ?? 0, readout: (v) => Math.round(v) },
  plot: { label: 'Error through one fit', x: (phi) => phi / 360, y: (phi, s) => (s.mech.F ? at(s.mech.F, phi).pct : 0), yUnit: 'error %', xTicks: ['guess', 'descend', 'predict'], yMin: 100 },
  chart: { label: 'Fit chart', note: 'Drag to scrub through one fit. Each tick is one gradient step.',
    markers: Array.from({ length: NSTEP }, (_, k) => ({ at: B[2] + (B[3] - B[2]) * k / NSTEP, kind: 'tick' })) },
  layers: [{ key: 'squares', label: 'Squares', on: true }, { key: 'bowl', label: 'Bowl', on: true }],
  actions: [
    { label: 'New data', run: (s) => { s.mech.seed += 1; s.mech.rebuild(); } },
    { label: 'Add outlier', run: (s) => {
      s.mech.outlier = !s.mech.outlier; s.mech.rebuild();
      const b = document.getElementById('act1'); if (b) b.textContent = s.mech.outlier ? 'Remove outlier' : 'Add outlier';
    } },
  ],
  view: { target: [-0.9, 2.0, 0.3], dir: [1.3, 0.95, 6.2], radius: 4.9, radiusFigure: 5.1, radiusCompact: 5.6, minDist: 6, maxDist: 40,
    box: [[-5.1, -0.1, -1.6], [4.4, 4.5, 2.3]] },
  compactCallouts: [1, 2, 3, 5, 6],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, lineMat, ghostLine, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);
    state.mech.seed = 1;
    state.mech.outlier = false;
    const P = (x, y, z = 0) => new THREE.Vector3(BX + x, BY + y, z);

    // ---------- materials ----------
    const ochre = toon(HUES.ochre), blue = toon(HUES.blue), red = toon(HUES.red);
    const sqFill = new THREE.MeshBasicMaterial({ color: HUES.ochre, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
    const sqEdge = new THREE.LineBasicMaterial({ color: '#a86d00', transparent: true, opacity: 0.8 });
    const bowlMat = toon('#8dbcf2', { transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: false, side: THREE.DoubleSide });
    const faint = new THREE.LineBasicMaterial({ color: kit.INK, transparent: true, opacity: 0.12 });
    const redLine = new THREE.LineDashedMaterial({ color: HUES.red, dashSize: 0.1, gapSize: 0.07 });
    const contourMat = new THREE.LineBasicMaterial({ color: kit.INK, transparent: true, opacity: 0.5 });

    // ---------- the graph board ----------
    const board = new THREE.Group();
    root.add(board);
    const panel = ghost(new THREE.BoxGeometry(XMAX + 0.4, YMAX + 0.3, 0.06));
    panel.position.copy(P((XMAX + 0.4) / 2 - 0.25, (YMAX + 0.3) / 2 - 0.2, -0.08));
    board.add(panel);
    for (let k = 1; k <= 4; k++) {   // faint grid every unit
      board.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([P(k, 0, -0.02), P(k, YMAX, -0.02)]), faint));
      board.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([P(0, k, -0.02), P(XMAX, k, -0.02)]), faint));
    }
    const xAxis = part(new THREE.BoxGeometry(XMAX, 0.05, 0.05), M.dark); xAxis.position.copy(P(XMAX / 2, 0)); board.add(xAxis);
    const yAxis = part(new THREE.BoxGeometry(0.05, YMAX, 0.05), M.dark); yAxis.position.copy(P(0, YMAX / 2)); board.add(yAxis);
    for (let k = 1; k <= 4; k++) {
      const t1 = part(new THREE.BoxGeometry(0.03, 0.16, 0.03), M.dark, { outline: false }); t1.position.copy(P(k, 0)); board.add(t1);
      const t2 = part(new THREE.BoxGeometry(0.16, 0.03, 0.03), M.dark, { outline: false }); t2.position.copy(P(0, k)); board.add(t2);
    }
    // axis titles, drawn on canvas planes so they sit in the drawing
    function label(text, w, h, px = 64) {
      const cv = document.createElement('canvas'); cv.width = Math.round(w * 256); cv.height = Math.round(h * 256);
      const x = cv.getContext('2d');
      x.fillStyle = '#4a5263'; x.font = `500 ${px}px Geist Mono, monospace`; x.textBaseline = 'middle';
      x.fillText(text, 4, cv.height / 2);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      const redraw = () => { x.clearRect(0, 0, cv.width, cv.height); x.fillText(text, 4, cv.height / 2); tex.needsUpdate = true; };
      if (document.fonts) document.fonts.ready.then(redraw);
      return mesh;
    }
    const xl = label('SIZE  (100 m²) →', 2.2, 0.3); xl.position.copy(P(XMAX - 1.05, -0.3, 0)); board.add(xl);
    const yl = label('PRICE  ($100k) →', 2.2, 0.3); yl.rotation.z = Math.PI / 2; yl.position.copy(P(-0.5, YMAX - 1.1, 0)); board.add(yl);

    // ---------- houses, residual bars, squares (11 slots: 10 houses + the outlier) ----------
    const dotGeo = new THREE.SphereGeometry(0.085, 20, 14);
    const barGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 10).translate(0, 0.5, 0);
    const slots = Array.from({ length: 11 }, () => {
      const dot = part(dotGeo, M.steel); board.add(dot);
      const bar = part(barGeo, ochre, { outline: false }); board.add(bar);
      const sq = new THREE.Group();
      sq.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), sqFill));
      sq.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0)), sqEdge));
      board.add(sq);
      return { dot, bar, sq };
    });
    const outlierMat = toon('#e8a597');

    // ---------- the line ----------
    const lineGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 14).rotateZ(Math.PI / 2);
    const line = part(lineGeo, M.copper);
    board.add(line);

    // ---------- prediction marker ----------
    const pred = new THREE.Group(); board.add(pred);
    const predUp = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), redLine);
    const predLeft = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(-1, 0, 0)]), redLine);
    predUp.computeLineDistances(); predLeft.computeLineDistances();
    const predDot = part(new THREE.SphereGeometry(0.11, 20, 14), red);
    const predFoot = part(new THREE.ConeGeometry(0.09, 0.18, 16).rotateX(Math.PI), red);
    pred.add(predUp, predLeft, predDot, predFoot);

    // ---------- the error bowl ----------
    const bowl = new THREE.Group(); root.add(bowl);
    let bowlParts = [];
    const ball = part(new THREE.SphereGeometry(0.14, 24, 16), blue); root.add(ball);
    const minMark = new THREE.Group(); bowl.add(minMark);
    minMark.add(kit.inkRing(0.13, 0, new THREE.LineBasicMaterial({ color: HUES.red })));
    minMark.add(kit.inkRing(0.06, 0, new THREE.LineBasicMaterial({ color: HUES.red })));
    const trailLine = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((NSTEP + 1) * 3), 3)),
      new THREE.LineBasicMaterial({ color: HUES.blue }));
    root.add(trailLine);
    const crumbGeo = new THREE.SphereGeometry(0.055, 12, 8);
    const crumbs = Array.from({ length: NSTEP + 1 }, () => { const c = new THREE.Mesh(crumbGeo, blue); root.add(c); return c; });
    const arrow = new THREE.Group(); root.add(arrow);
    const shaft = part(new THREE.CylinderGeometry(0.03, 0.03, 1, 10).translate(0, 0.5, 0), red, { outline: false });
    const head = part(new THREE.ConeGeometry(0.08, 0.2, 14), red, { outline: false });
    arrow.add(shaft, head);
    let toBowl = null;     // (m, c) -> world point on the bowl surface

    function rebuild() {
      const F = analyse(makeData(state.mech.seed, state.mech.outlier), LR(state.input));
      state.mech.F = F;
      state.mech.fBuilt = F.f;
      // houses
      slots.forEach((s, i) => {
        const p = F.pts[i];
        s.dot.visible = s.bar.visible = s.sq.visible = !!p;
        if (!p) return;
        s.dot.position.copy(P(p.x, p.y, 0.02));
        s.dot.children[0].material = p.outlier ? outlierMat : M.steel;
      });
      // bowl: error - min = |z|^2 in whitened coordinates; rim at 1.2x the first guess
      bowlParts.forEach((o) => { bowl.remove(o); o.traverse((c) => c.geometry?.dispose()); });
      bowlParts = [];
      const rMax = 1.2 * Math.sqrt(F.e0 - F.eMin);
      const sx = BOWL.half / (rMax * Math.sqrt(F.Ainv[0])), sz = BOWL.half / (rMax * Math.sqrt(F.Ainv[1]));
      const zToD = (z1, z2) => [F.V[0][0] * z1 / Math.sqrt(F.mu[0]) + F.V[1][0] * z2 / Math.sqrt(F.mu[1]),
        F.V[0][1] * z1 / Math.sqrt(F.mu[0]) + F.V[1][1] * z2 / Math.sqrt(F.mu[1])];
      const world = (dm, dc, rr, v = new THREE.Vector3()) => v.set(BOWL.x + sx * dm, BOWL.y + BOWL.depth * rr / (rMax * rMax), BOWL.z - sz * dc);
      toBowl = (m, c, v) => { const e = F.err(m, c) - F.eMin; return world(m - F.mStar, c - F.cStar, e, v); };
      const RS = 22, AS = 72, pos = [], idx = [];
      for (let i = 0; i <= RS; i++) for (let j = 0; j <= AS; j++) {
        const r = rMax * i / RS, a = j / AS * Math.PI * 2, d = zToD(r * Math.cos(a), r * Math.sin(a));
        const v = world(d[0], d[1], r * r); pos.push(v.x, v.y, v.z);
      }
      for (let i = 0; i < RS; i++) for (let j = 0; j < AS; j++) {
        const a = i * (AS + 1) + j, b = a + AS + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const surf = new THREE.Mesh(g, bowlMat); surf.renderOrder = 1;
      bowlParts.push(surf);
      for (let k = 1; k <= 5; k++) {   // equal-error contour rings: each is one error level
        const r = rMax * Math.sqrt(k / 5), pts = [];
        for (let j = 0; j <= 96; j++) { const a = j / 96 * Math.PI * 2, d = zToD(r * Math.cos(a), r * Math.sin(a)); pts.push(world(d[0], d[1], r * r)); }
        bowlParts.push(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), k === 5 ? lineMat : contourMat));
      }
      for (let j = 0; j < 8; j++) {    // dashed meridians so it reads as a surface
        const a = j / 8 * Math.PI * 2, pts = [];
        for (let i = 0; i <= 24; i++) { const r = rMax * i / 24, d = zToD(r * Math.cos(a), r * Math.sin(a)); pts.push(world(d[0], d[1], r * r)); }
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ghostLine); l.computeLineDistances();
        bowlParts.push(l);
      }
      // a ghost floor tray under the bowl
      const tray = ghost(new THREE.BoxGeometry(BOWL.half * 2.3, 0.05, BOWL.half * 2.3));
      tray.position.set(BOWL.x, BOWL.y - 0.05, BOWL.z);
      bowlParts.push(tray);
      bowlParts.forEach((o) => bowl.add(o));
      minMark.position.set(BOWL.x, BOWL.y + 0.012, BOWL.z);
    }
    state.mech.rebuild = rebuild;
    rebuild();

    const tA = new THREE.Vector3(), tB = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let showSquares = true;

    function pose(theta, dt, s) {
      // the learning-rate slider changes the descent: recompute when it moves
      const f = LR(s.input);
      if (Math.abs(f - s.mech.fBuilt) > 1e-4) rebuild();
      const F = s.mech.F, o = at(F, theta);
      s.mech.cur = o;
      const [m, c] = o.w, yhat = (x) => m * (x - X0) + c;

      // houses pop in during Guess
      F.pts.forEach((p, i) => {
        const sl = slots[i];
        const k = smooth(i / F.n * 0.5, i / F.n * 0.5 + 0.18, o.show);
        sl.dot.scale.setScalar(Math.max(0.001, k));
        const rv = revealOf(o.reveal, i, F.n), d = p.y - yhat(p.x), len = d * rv;
        sl.bar.visible = rv > 0.002;
        sl.bar.position.copy(P(p.x, yhat(p.x), 0.01));
        sl.bar.scale.set(1, Math.abs(len) || 0.001, 1);
        sl.bar.rotation.z = len < 0 ? Math.PI : 0;
        sl.sq.visible = showSquares && rv > 0.002;
        // the square sits on the bar, on the side with more room
        const side = p.x + Math.abs(d) > XMAX + 0.2 ? -1 : 1;
        const lo = Math.min(yhat(p.x), yhat(p.x) + len);
        sl.sq.position.copy(P(p.x, lo, -0.03));
        sl.sq.scale.set(side * Math.max(0.001, Math.abs(len)), Math.max(0.001, Math.abs(len)), 1);
      });

      // the line, clipped to the board
      let x0 = 0, x1 = XMAX;
      if (Math.abs(m) > 1e-6) {
        const xa = (0 - c) / m + X0, xb = (YMAX - c) / m + X0;
        x0 = Math.max(x0, Math.min(xa, xb)); x1 = Math.min(x1, Math.max(xa, xb));
      }
      if (x1 <= x0) { x0 = 0; x1 = 0.001; }
      const xm = (x0 + x1) / 2, len = Math.hypot(x1 - x0, m * (x1 - x0)) * o.line;
      line.visible = o.line > 0.01;
      line.position.copy(P(xm, yhat(xm), 0.03));
      line.rotation.z = Math.atan(m);
      line.scale.set(Math.max(0.001, len), 1, 1);

      // prediction
      pred.visible = o.predict > 0.001;
      if (pred.visible) {
        const yp = yhat(XNEW), k = o.predict;
        pred.position.copy(P(XNEW, 0, 0.05));
        predUp.scale.set(1, Math.max(0.001, yp * smooth(0, 0.6, k)), 1);
        predLeft.position.set(0, yp, 0); predLeft.scale.set(Math.max(0.001, XNEW * smooth(0.55, 1, k)), 1, 1);
        predLeft.visible = k > 0.55;
        predDot.position.set(0, yp, 0); predDot.scale.setScalar(Math.max(0.001, smooth(0.45, 0.65, k)));
        predFoot.position.set(0, 0.12, 0);
      }

      // the ball on the bowl, the trail of steps behind it, the downhill arrow
      toBowl(m, c, ball.position); ball.position.y += 0.13;
      ball.scale.setScalar(Math.max(0.001, smooth(0.2, 0.6, o.show)));
      const done = o.step < 0 ? -1 : Math.min(NSTEP, o.step + (o.frac > 0.999 ? 1 : 0));
      const tp = trailLine.geometry.attributes.position;
      for (let k = 0; k <= NSTEP; k++) {
        const w = F.steps[k];
        toBowl(w[0], w[1], tA); tA.y += 0.03;
        tp.setXYZ(k, tA.x, tA.y, tA.z);
        crumbs[k].position.copy(tA);
        crumbs[k].visible = bowl.visible && k <= done;
      }
      tp.needsUpdate = true;
      trailLine.visible = bowl.visible && done >= 0;
      trailLine.geometry.setDrawRange(0, Math.max(0, done + 1));
      // during the step: draw the trail up to the ball
      if (o.step >= 0 && o.step < NSTEP && o.frac > 0) { tp.setXYZ(o.step + 1, ball.position.x, ball.position.y - 0.1, ball.position.z); trailLine.geometry.setDrawRange(0, o.step + 2); }
      arrow.visible = bowl.visible && o.step >= 0 && o.step < NSTEP;
      if (arrow.visible) {
        const nx = F.steps[o.step + 1];
        toBowl(nx[0], nx[1], tB); tB.y += 0.13;
        tA.copy(tB).sub(ball.position);
        const L = tA.length();
        arrow.visible = L > 0.12;
        if (arrow.visible) {
          arrow.position.copy(ball.position);
          arrow.quaternion.setFromUnitVectors(up, tA.normalize());
          shaft.scale.set(1, Math.max(0.01, L - 0.2), 1);
          head.position.set(0, L - 0.1, 0);
        }
      }
    }

    const fmtPrice = (y) => `$${Math.round(y * 100)}k`;
    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'squares') showSquares = on;
        if (key === 'bowl') { bowl.visible = on; ball.visible = on; }
      },
      callouts: [
        { n: 1, name: 'House (size, price)', at: (v) => { const p = state.mech.F.pts[1]; return v.copy(P(p.x, p.y, 0.05)); } },
        { n: 2, name: 'Model line', at: (v) => { const [m, c] = state.mech.cur?.w ?? [0, 1]; return v.copy(P(0.7, m * (0.7 - X0) + c, 0.05)); } },
        { n: 3, name: 'Residual (miss)', at: (v) => { const F = state.mech.F, p = F.pts[F.n - 3], [m, c] = state.mech.cur?.w ?? F.w0; return v.copy(P(p.x, (p.y + m * (p.x - X0) + c) / 2, 0.03)); } },
        { n: 4, name: 'Squared miss', at: (v) => { const F = state.mech.F, p = F.pts[F.n - 3], [m, c] = state.mech.cur?.w ?? F.w0, d = Math.abs(p.y - (m * (p.x - X0) + c)); return v.copy(P(p.x + Math.min(d, XMAX - p.x) * 0.6, Math.min(p.y, m * (p.x - X0) + c) + d * 0.3, 0)); } },
        { n: 5, name: 'Error bowl', at: (v) => v.set(BOWL.x + BOWL.half * 0.95, BOWL.y + BOWL.depth * 0.75, BOWL.z) },
        { n: 6, name: 'Current guess', at: (v) => v.copy(ball.position) },
        { n: 7, name: 'Lowest error', at: (v) => v.set(BOWL.x, BOWL.y + 0.02, BOWL.z) },
        { n: 8, name: 'Prediction', at: (v) => { const [m, c] = state.mech.cur?.w ?? [0, 1]; return v.copy(P(XNEW, m * (XNEW - X0) + c, 0.05)); } },
      ],
      readouts: [
        { label: 'Doing', value: ({ s }) => {
          const o = s.mech.cur; if (!o) return '';
          if (o.phi < B[1]) return 'plotting the houses';
          if (o.phi < B[2]) return `measuring house ${Math.min(s.mech.F.n, 1 + Math.floor(o.reveal / 0.88 * s.mech.F.n))} of ${s.mech.F.n}`;
          if (o.phi < B[3]) return { text: `step ${o.step + 1} of ${NSTEP}`, cls: 'on' };
          return { text: 'predicting', cls: 'hot' };
        } },
        { label: 'Line', value: ({ s }) => { const [m, c] = s.mech.cur?.w ?? [0, 1]; const b = c - m * X0; return `price = ${m.toFixed(2)} × size ${b < 0 ? '−' : '+'} ${Math.abs(b).toFixed(2)}`; } },
        { label: 'Error (avg sq. miss)', value: ({ s }) => { const o = s.mech.cur; if (!o) return ''; return o.phi < B[1] ? 'not measured yet' : `${o.error.toFixed(3)}  (best ${s.mech.F.eMin.toFixed(3)})`; } },
        { label: 'Step size', value: ({ s }) => {
          const F = s.mech.F;
          if (F.f > 1.55) return { text: 'too big, it bounces', cls: 'hot' };
          if (F.f > 1.02) return { text: 'big, it zigzags', cls: 'hot' };
          if (F.shallow > 0.15) return 'too small, stops short';
          return { text: 'just right', cls: 'on' };
        } },
        { label: 'Price of a 330 m² house', value: ({ s }) => { const o = s.mech.cur; if (!o) return ''; const [m, c] = o.w; return o.predict > 0.3 ? { text: fmtPrice(m * (XNEW - X0) + c), cls: 'hot' } : 'after training'; } },
      ],
    };
  },
};
