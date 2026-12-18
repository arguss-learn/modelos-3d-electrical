/* =========================================================================
   Mechanism: 2/2 normally closed direct-acting solenoid valve (water).
   24 V DC coil pulls a spring-loaded plunger off a 4 mm seat orifice.
   Inlet pressure pushes the plunger closed, so pickup voltage rises with
   pressure. Flow follows the orifice area and the square root of pressure.
   Driver variable theta = degrees of one operate-release cycle.
   Everything is closed-form from theta plus the two sliders.
   ========================================================================= */
import { HUES, D2R, mod, clamp01, smooth } from '../kit.js';

const CYCLE = 360;
const V_MAX = 24;                        // coil voltage range, V DC
const V_NOM = 24;                        // coil rated voltage, V DC
const R_COIL = 72;                       // coil resistance, ohms (~8 W, 333 mA)
const I_NOM = V_NOM / R_COIL;            // rated coil current, A
const P_MAX = 8;                         // inlet pressure range, bar
const BAR_N = 1e5;                       // Pa per bar
const F_MAX = 120;                       // pull force at 24 V and closed gap, N
const F_SPRING = 14;                     // return-spring preload, N
const K_SPRING = 16;                     // return-spring rate, N/mm
const X_MAX = 1.2;                       // full stroke, mm
const PLUNGER_D = 0.010;                 // plunger seal diameter, m
const SEAT_D = 0.004;                    // seat orifice diameter, m
const A_PLUNGER = Math.PI * PLUNGER_D * PLUNGER_D / 4;
const A_SEAT = Math.PI * SEAT_D * SEAT_D / 4;
const CD = 0.50;                         // discharge coefficient
const RHO = 1000;                        // water density, kg/m3
const ON0 = 60, ON1 = 285;               // coil supply window, cycle degrees
const RISE_TAU = 5.0;                    // current rise, normalized ON time
const DECAY_TAU = 3.2;                   // current decay after cutoff

const voltsOf = (x) => V_MAX * x;
const pressOf = (x) => P_MAX * x;
const coilNorm = (phi, s) => {
  const peak = voltsOf(s.input) / V_NOM;
  if (phi >= ON0 && phi < ON1) {
    const t = (phi - ON0) / (ON1 - ON0);
    return peak * (1 - Math.exp(-RISE_TAU * t));
  }
  if (phi >= ON1) {
    const t = (phi - ON1) / (CYCLE - ON1);
    return peak * Math.exp(-DECAY_TAU * t);
  }
  return 0;
};
const liftAt = (c, P) => {
  const Fm = F_MAX * c * c;
  const Fp = P * BAR_N * A_PLUNGER;
  return Math.min(X_MAX, Math.max(0, (Fm - F_SPRING - Fp) / K_SPRING));
};
const flowAt = (c, P) => {
  const lift = liftAt(c, P);
  if (lift <= 1e-6 || P <= 1e-6) return 0;
  const area = Math.min(A_SEAT, Math.PI * SEAT_D * (lift / 1000));
  return CD * area * Math.sqrt(2 * P * BAR_N / RHO) * 60000; // L/min
};
const solve = (phi, s) => {
  const c = coilNorm(phi, s);
  const V = voltsOf(s.input);
  const P = pressOf(s.inputs?.pressure ?? 0.625);
  const Fm = F_MAX * c * c;
  const lift = liftAt(c, P);
  const Q = flowAt(c, P);
  return { c, V, P, I: c * I_NOM, Fm, lift, Q, open: lift / X_MAX };
};
const phaseAt = (phi) => {
  if (phi < 60) return 0;
  if (phi < 110) return 1;
  if (phi < 170) return 2;
  if (phi < 285) return 3;
  return 4;
};

/* dial face texture for the little pressure gauge on the supply pipe */
function dialTexture(THREE) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const x = cv.getContext('2d');
  const cx = 128, cy = 128, R = 118;
  x.fillStyle = '#f8f9fb';
  x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#161b26'; x.lineWidth = 7;
  x.beginPath(); x.arc(cx, cy, R - 4, 0, Math.PI * 2); x.stroke();
  // red arc for 6.4 to 8 bar
  x.strokeStyle = '#e5482f'; x.lineWidth = 9;
  x.beginPath();
  x.arc(cx, cy, R - 20, -Math.PI / 2 - (2.1 - 0.525 * 6.4), -Math.PI / 2 - (2.1 - 0.525 * 8));
  x.stroke();
  for (let v = 0; v <= 8.001; v += 0.5) {
    const phi = 2.1 - 0.525 * v;
    const major = Math.abs(v - Math.round(v)) < 1e-6;
    const r0 = R - (major ? 32 : 24), r1 = R - 13;
    const dx = -Math.sin(phi), dy = -Math.cos(phi);
    x.strokeStyle = '#161b26'; x.lineWidth = major ? 5 : 2.5;
    x.beginPath(); x.moveTo(cx + dx * r0, cy + dy * r0); x.lineTo(cx + dx * r1, cy + dy * r1); x.stroke();
    if (major && v % 2 === 0) {
      x.fillStyle = '#161b26';
      x.font = '600 26px Geist Mono, monospace';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(v), cx + dx * (R - 52), cy + dy * (R - 52));
    }
  }
  x.fillStyle = 'rgba(22,27,38,.6)';
  x.font = '600 20px Geist Mono, monospace';
  x.textAlign = 'center';
  x.fillText('bar', cx, cy + 52);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default {
  id: 'electrovalvula',
  meta: {
    pageTitle: 'Cómo funciona una electroválvula 2/2 NC de 24 V DC',
    fig: 'Fig. 11',
    caption: 'Electroválvula 2/2 NC · acción directa · 24 V DC · agua hasta 8 bar',
    title: 'Cómo una <em>electroválvula</em> abre el paso del agua',
    lede: 'Una bobina de 24 V DC atrae un vástago y lo separa del asiento. El resorte lo devuelve cuando se corta la corriente. La presión de entrada empuja en contra, así que cuanto más presión hay, más tensión hace falta para abrir.',
    titleBlock: { title: 'Electroválvula 2/2 NC 24 V DC', dwg: 'SOLV-22-NC' },
    alt: 'Modelo 3D interactivo de una electroválvula 2/2 normalmente cerrada de acción directa: cuerpo de latón en corte, bobina de 24 V DC, núcleo fijo, vástago con junta de goma, resorte de retorno, asiento de 4 mm, manómetro de entrada, conducto de salida con chorro de agua y vaso colector',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 20,
  bounds: () => [0, ON0, 110, 170, ON1],
  phaseAt,
  phases: [
    {
      name: 'Reposo', nick: 'bobina sin tensión', list: 'OFF', short: 'REPOSO', key: 'Reposo',
      color: HUES.grey,
      text: 'La bobina está sin tensión. El resorte empuja el vástago hacia abajo, la junta de goma apoya en el asiento de 4 mm y no pasa agua.',
    },
    {
      name: 'Atracción', nick: 'campo crece', list: 'ON', short: 'ATRAE', key: 'Atracción',
      color: HUES.blue,
      text: 'A los 60° se aplica tensión a la bobina y la corriente crece. La fuerza magnética debe superar el resorte (14 N) y la presión de entrada sobre el vástago.',
    },
    {
      name: 'Apertura', nick: 'vástago sube', list: 'ABRE', short: 'ABRE', key: 'Apertura',
      color: HUES.ochre,
      text: 'La corriente sigue creciendo y el vástago empieza a levantarse. Si la fuerza magnética vence al resorte y a la presión, la junta se separa del asiento y el orificio queda libre.',
    },
    {
      name: 'Caudal', nick: 'caudal máximo', list: 'Q', short: 'CAUDAL', key: 'Caudal',
      color: HUES.blue,
      text: 'Con la bobina a régimen el vástago queda arriba y el caudal crece con la presión: Q = Cd·A·√(2P/ρ). Si la tensión no basta, la presión mantiene la válvula cerrada.',
    },
    {
      name: 'Cierre', nick: 'resorte y agua', list: 'OFF', short: 'CIERRE', key: 'Cierre',
      color: HUES.red,
      text: 'A los 285° se corta la alimentación. La corriente decae, el resorte devuelve el vástago y la junta cierra el orificio. El caudal cae a cero.',
    },
  ],
  instances: { count: 1, label: 'Electroválvula', short: 'Válvula', offset: [0] },
  driver: {
    inputLabel: 'Tensión de bobina',
    inputHint: 'Con 24 V vence resorte y presión hasta 8 bar. A menos tensión, una presión alta impide abrir la válvula.',
    input: 1.0,
    target: () => 30,                    // one cycle every 2 s at 1x, independent of voltage
    inputFormat: (x) => `${voltsOf(x).toFixed(1)} V`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  inputs: [
    {
      key: 'pressure', label: 'Presión de entrada', input: 5 / P_MAX,
      format: (x) => `${pressOf(x).toFixed(1)} bar`,
      hint: 'Agua a presión en la entrada, de 0 a 8 bar. Más presión exige más fuerza magnética para abrir.',
    },
  ],
  speeds: [30, 8, 4, 1],
  speed: 8,
  gauge: {
    max: 20, red: 15, minor: 2, major: 5, label: 'CAUDAL · L/MIN', unit: 'L/min',
    value: (s) => solve(mod(s.theta, CYCLE), s).Q,
    readout: (v) => v.toFixed(1),
  },
  plot: {
    label: 'Caudal frente a presión',
    draw(ctx, W, H, state, { INK_HEX, PAPER_HEX }) {
      const padL = 68, padB = 56, padT = 18, padR = 18;
      const pw = W - padL - padR, ph = H - padB - padT;
      const X = (p) => padL + pw * clamp01(p / P_MAX);
      const Y = (q) => H - padB - ph * clamp01(q / 20);
      const q = solve(mod(state.theta, CYCLE), state);

      // grid
      ctx.strokeStyle = 'rgba(22,27,38,.14)';
      ctx.lineWidth = 1;
      for (const qv of [5, 10, 15, 20]) {
        ctx.beginPath(); ctx.moveTo(padL, Y(qv)); ctx.lineTo(W - padR, Y(qv)); ctx.stroke();
      }
      for (const pv of [2, 4, 6, 8]) {
        ctx.beginPath(); ctx.moveTo(X(pv), padT); ctx.lineTo(X(pv), H - padB); ctx.stroke();
      }

      // axes
      ctx.strokeStyle = 'rgba(22,27,38,.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB);
      ctx.stroke();

      // ticks and labels
      ctx.fillStyle = 'rgba(22,27,38,.62)';
      ctx.font = '500 19px Geist Mono';
      ctx.textAlign = 'right';
      for (const qv of [0, 5, 10, 15, 20]) ctx.fillText(String(qv), padL - 8, Y(qv) + 6);
      ctx.textAlign = 'center';
      for (const pv of [0, 2, 4, 6, 8]) ctx.fillText(String(pv), X(pv), H - padB + 21);
      ctx.font = '500 19px Geist Mono';
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.fillText('presión de entrada · bar', padL + pw / 2, H - 9);
      ctx.save();
      ctx.translate(18, padT + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText('caudal · L/min', 0, 0);
      ctx.restore();

      // Q-P curve for the present coil current
      ctx.strokeStyle = HUES.blue;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const N = 80;
      for (let k = 0; k <= N; k++) {
        const p = P_MAX * k / N;
        const x = X(p), y = Y(flowAt(q.c, p));
        k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // operating point
      const px = X(q.P), py = Y(q.Q);
      ctx.fillStyle = PAPER_HEX;
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK_HEX;
      ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();

      // point annotation
      const txt = `${q.Q.toFixed(1)} L/min`;
      ctx.font = '500 19px Geist Mono';
      const tw = ctx.measureText(txt).width;
      const rightSide = px > W - tw - 26;
      ctx.textAlign = rightSide ? 'right' : 'left';
      const tx = rightSide ? Math.min(px + 12, W - padR - 4) : Math.max(px - 12, padL + 4);
      const ty = py < padT + 42 ? py + 27 : py - 16;
      ctx.fillText(txt, tx, ty);
    },
  },
  chart: {
    label: 'Ciclo de apertura · 5 fases',
    note: 'Arrastra para recorrer el ciclo. La bobina recibe tensión entre 60° y 285°; el vástago abre cuando la fuerza magnética vence al resorte y a la presión.',
    markers: [
      { at: 60, kind: 'tick' },
      { at: 110, kind: 'spark' },
      { at: 170, kind: 'tick' },
      { at: 285, kind: 'tick' },
      { at: 316, kind: 'tick' },
    ],
  },
  layers: [
    { key: 'cuerpo', label: 'Cuerpo', on: true },
    { key: 'bobina', label: 'Bobina', on: true },
    { key: 'mecanismo', label: 'Mecanismo', on: true },
    { key: 'fluido', label: 'Fluido', on: true },
  ],
  view: {
    target: [0.28, 0.08, 0.15], dir: [1.55, 2.0, 9],
    radius: 4.7, radiusFigure: 4.4, radiusCompact: 4.85,
    minDist: 6, maxDist: 40,
    box: [[-4.25, -1.9, -0.5], [4.75, 2.12, 1.3]],
  },
  compactCallouts: [1, 4, 6, 8, 12],

  build(kit, { state }) {
    const { THREE, part, ghost, ghostRings, toon, M, xCyl, springGeometry, flash, stream, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      cuerpo: state.layers?.cuerpo !== false,
      bobina: state.layers?.bobina !== false,
      mecanismo: state.layers?.mecanismo !== false,
      fluido: state.layers?.fluido !== false,
    };

    /* ---------- palette and key positions ---------- */
    const VX = 0.2, VZ = 0.15;
    const BASE_TOP = -1.58;
    const SEAT_Y = -0.26;
    const LIFT_SCENE = 0.30;

    const brass = toon('#c9a56d');
    const brassDark = toon('#a9854f');
    const waterMat = toon('#54a7f5', {
      transparent: true, opacity: 0.58, depthWrite: false, polygonOffset: false,
    });
    const waterDeep = toon('#2f7de1', {
      transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: false,
    });
    const pipeMat = toon('#6fb5f2', {
      transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: false,
    });

    /* ---------- base bench ---------- */
    const base = part(new THREE.BoxGeometry(8.95, 0.20, 2.6), M.dark);
    base.position.set(0.25, -1.76, 0.15);
    root.add(base);
    const baseTop = part(new THREE.BoxGeometry(9.05, 0.08, 2.7), M.alloy);
    baseTop.position.set(0.25, -1.62, 0.15);
    root.add(baseTop);

    /* ---------- valve body: cutaway brass block ---------- */
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    const bodyGhost = ghost(new THREE.BoxGeometry(2.7, 1.04, 0.85));
    bodyGhost.position.set(VX, -0.49, 0.125);
    bodyGroup.add(bodyGhost);

    const addBody = (w, h, d, x, y, z, mat = brass) => {
      const p = part(new THREE.BoxGeometry(w, h, d), mat);
      p.position.set(x, y, z);
      bodyGroup.add(p);
      return p;
    };
    const bodyZ = 0.215, bodyD = 0.67;
    // back wall, bottom wall
    addBody(2.7, 1.04, 0.18, VX, -0.49, -0.21);
    addBody(2.7, 0.16, bodyD, VX, -0.92, bodyZ);
    // top wall, split around the plunger opening at VX
    addBody(1.05, 0.14, bodyD, -0.625, -0.05, bodyZ);
    addBody(1.05, 0.14, bodyD, 1.025, -0.05, bodyZ);
    // left end, split around the inlet bore (centre y = -0.58)
    addBody(0.30, 0.44, bodyD, -1.0, -0.20, bodyZ);
    addBody(0.30, 0.26, bodyD, -1.0, -0.87, bodyZ);
    // right end, split around the outlet bore (centre y = -0.20)
    addBody(0.30, 0.08, bodyD, 1.4, -0.02, bodyZ);
    addBody(0.30, 0.62, bodyD, 1.4, -0.69, bodyZ);
    // top collar that carries the solenoid and the pedestal below the body
    const collar = part(new THREE.CylinderGeometry(0.52, 0.56, 0.16, 36), brassDark);
    collar.position.set(VX, 0.09, VZ);
    bodyGroup.add(collar);
    const pedestal = part(new THREE.BoxGeometry(2.0, 0.60, 0.68), M.dark);
    pedestal.position.set(VX, -1.28, VZ);
    bodyGroup.add(pedestal);

    /* ---------- seat, orifice ring and fluid volumes (mecanismo + fluido) ---------- */
    const mechGroup = new THREE.Group();
    root.add(mechGroup);
    const fluidGroup = new THREE.Group();
    fluidGroup.visible = flags.fluido;
    root.add(fluidGroup);

    const seatL = part(new THREE.BoxGeometry(0.24, 0.10, 0.48), toon('#e6b878'));
    seatL.position.set(VX - 0.20, -0.31, VZ);
    mechGroup.add(seatL);
    const seatR = part(new THREE.BoxGeometry(0.24, 0.10, 0.48), toon('#e6b878'));
    seatR.position.set(VX + 0.20, -0.31, VZ);
    mechGroup.add(seatR);
    const seatRing = part(new THREE.TorusGeometry(0.115, 0.032, 8, 26), toon('#f0c987'), { edges: false });
    seatRing.rotation.x = Math.PI / 2;
    seatRing.position.set(VX, -0.255, VZ);
    mechGroup.add(seatRing);

    // dark recessed back plate so the cutaway, water and seal read clearly
    const backPlate = part(new THREE.BoxGeometry(2.42, 0.84, 0.04), toon('#59677c'), { edges: 30 });
    backPlate.position.set(VX, -0.47, -0.105);
    bodyGroup.add(backPlate);

    // translucent water volumes: inlet passage, lower chamber, orifice, upper chamber, outlet passage
    const addWaterBox = (w, h, d, x, y, z, mat = waterMat) => {
      const m = part(new THREE.BoxGeometry(w, h, d), mat, { outline: false });
      m.position.set(x, y, z);
      fluidGroup.add(m);
      return m;
    };
    addWaterBox(1.10, 0.30, 0.46, -0.60, -0.58, VZ);          // inlet passage inside the body
    addWaterBox(0.70, 0.36, 0.46, VX, -0.56, VZ);             // lower chamber below seat
    addWaterBox(1.10, 0.23, 0.46, 0.75, -0.20, VZ);           // upper chamber and outlet passage
    const throat = part(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 18), waterDeep, { edges: false, outline: false });
    throat.position.set(VX, -0.29, VZ);
    fluidGroup.add(throat);

    /* ---------- inlet pipe, supply riser, pressure gauge (fluido) ---------- */
    const pipeCX = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.15, -1.52, VZ),
      new THREE.Vector3(-3.15, -1.05, VZ),
      new THREE.Vector3(-3.13, -0.72, VZ),
      new THREE.Vector3(-2.95, -0.58, VZ),
      new THREE.Vector3(-2.62, -0.58, VZ),
      new THREE.Vector3(-1.15, -0.58, VZ),
    ]);
    const pipeGeo = new THREE.TubeGeometry(pipeCX, 72, 0.145, 14, false);
    const inletPipe = part(pipeGeo, pipeMat, { edges: false, outline: false });
    fluidGroup.add(inletPipe);
    fluidGroup.add(ghostRings(pipeCX, 0.152, 9));
    // solid metal flanges where the pipe meets the body and the supply block
    const flange = (x, y, z, axis = 'x', r = 0.19) => {
      const g = new THREE.TorusGeometry(r, 0.052, 8, 28);
      if (axis === 'x') g.rotateY(Math.PI / 2);
      const p = part(g, M.steel, { edges: false });
      p.position.set(x, y, z);
      root.add(p);
    };
    flange(-1.19, -0.58, VZ);
    flange(-2.98, -0.58, VZ);

    // supply block on the bench
    const supply = part(new THREE.BoxGeometry(0.66, 0.38, 0.66), M.dark);
    supply.position.set(-3.15, -1.40, VZ);
    root.add(supply);
    const supplyCap = part(new THREE.BoxGeometry(0.72, 0.08, 0.72), M.alloy);
    supplyCap.position.set(-3.15, -1.20, VZ);
    root.add(supplyCap);

    // pressure gauge with a live needle
    const gaugeGroup = new THREE.Group();
    gaugeGroup.position.set(-2.45, -0.22, VZ + 0.26);
    root.add(gaugeGroup);
    const gaugeBody = part(new THREE.CylinderGeometry(0.30, 0.30, 0.14, 36).rotateX(Math.PI / 2), M.steel);
    gaugeGroup.add(gaugeBody);
    const dialMat = new THREE.MeshBasicMaterial({ map: dialTexture(THREE), transparent: true });
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.285, 40), dialMat);
    dial.position.z = 0.075;
    gaugeGroup.add(dial);
    const needleGroup = new THREE.Group();
    needleGroup.position.z = 0.09;
    gaugeGroup.add(needleGroup);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.21, 0.012), new THREE.MeshBasicMaterial({ color: 0xe5482f }));
    needle.position.y = 0.075;
    needleGroup.add(needle);
    const needleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x161b26 }));
    needleCap.position.z = 0.10;
    gaugeGroup.add(needleCap);
    const gaugeStem = part(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 16), M.steel);
    gaugeStem.position.set(-2.45, -0.49, VZ + 0.08);
    root.add(gaugeStem);

    /* ---------- outlet pipe, nozzle and glass beaker (fluido) ---------- */
    const outletPts = [
      new THREE.Vector3(VX + 0.35, -0.20, VZ),
      new THREE.Vector3(0.95, -0.20, VZ),
      new THREE.Vector3(1.55, -0.20, VZ),
      new THREE.Vector3(2.02, -0.20, VZ),
      new THREE.Vector3(2.24, -0.09, VZ),
      new THREE.Vector3(2.36, 0.04, VZ),
    ];
    const outletCX = new THREE.CatmullRomCurve3(outletPts);
    const outletPipe = part(new THREE.TubeGeometry(outletCX, 56, 0.145, 14, false), pipeMat, { edges: false, outline: false });
    fluidGroup.add(outletPipe);
    fluidGroup.add(ghostRings(outletCX, 0.152, 6));
    // flanges on outlet and nozzle tip
    flange(1.59, -0.20, VZ);
    const nozzleDir = new THREE.Vector3(0.12, 0.13, 0).normalize();
    const nozzle = part(new THREE.CylinderGeometry(0.115, 0.145, 0.24, 24), M.steel);
    nozzle.position.set(2.40, 0.07, VZ);
    nozzle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nozzleDir);
    root.add(nozzle);

    const BX = 3.55;
    const beakerH = 1.0, beakerR = 0.54;
    const beaker = part(
      new THREE.CylinderGeometry(beakerR, beakerR - 0.03, beakerH, 40, 1, true),
      toon('#dfeaf6', { transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, polygonOffset: false }),
      { edges: false, outline: false },
    );
    beaker.position.set(BX, BASE_TOP + beakerH / 2, VZ);
    root.add(beaker);
    const beakerInk = (y, r) => {
      const ring = part(new THREE.TorusGeometry(r, 0.022, 8, 48).rotateX(Math.PI / 2), M.dark, { edges: false, outline: false });
      ring.position.set(BX, y, VZ);
      root.add(ring);
    };
    beakerInk(BASE_TOP + 0.02, beakerR - 0.02);
    beakerInk(BASE_TOP + beakerH, beakerR);
    [0.25, 0.50].forEach((y) => {
      const ring = part(new THREE.TorusGeometry(beakerR - 0.015, 0.012, 6, 40).rotateX(Math.PI / 2), M.dark, { edges: false, outline: false });
      ring.position.set(BX, BASE_TOP + beakerH * y, VZ);
      ring.scale.setScalar(0.999);
      root.add(ring);
    });
    const waterLevel = 0.40;
    const beakerWater = part(new THREE.CylinderGeometry(beakerR - 0.06, beakerR - 0.07, waterLevel, 36), waterDeep, { edges: false, outline: false });
    beakerWater.position.set(BX, BASE_TOP + waterLevel / 2 + 0.03, VZ);
    fluidGroup.add(beakerWater);
    // graduations on the beaker front
    [0.38, 0.60, 0.82].forEach((y) => {
      const tick = part(new THREE.BoxGeometry(0.20, 0.022, 0.012), M.dark, { edges: false, outline: false });
      tick.position.set(BX - 0.18, BASE_TOP + y, VZ + beakerR - 0.04);
      root.add(tick);
    });

    /* ---------- flow stream along the whole water path (fluido) ---------- */
    const flowPath = [
      new THREE.Vector3(-3.15, -1.50, VZ),
      new THREE.Vector3(-3.15, -1.00, VZ),
      new THREE.Vector3(-3.06, -0.66, VZ),
      new THREE.Vector3(-2.75, -0.58, VZ),
      new THREE.Vector3(-2.10, -0.58, VZ),
      new THREE.Vector3(-1.30, -0.58, VZ),
      new THREE.Vector3(-0.45, -0.58, VZ),
      new THREE.Vector3(VX - 0.10, -0.58, VZ),
      new THREE.Vector3(VX, -0.47, VZ),
      new THREE.Vector3(VX, -0.30, VZ),
      new THREE.Vector3(VX, -0.17, VZ),
      new THREE.Vector3(VX + 0.32, -0.20, VZ),
      new THREE.Vector3(0.95, -0.20, VZ),
      new THREE.Vector3(1.55, -0.20, VZ),
      new THREE.Vector3(2.02, -0.20, VZ),
      new THREE.Vector3(2.24, -0.09, VZ),
      new THREE.Vector3(2.42, 0.08, VZ),
      new THREE.Vector3(2.72, 0.10, VZ),
      new THREE.Vector3(3.02, -0.16, VZ),
      new THREE.Vector3(3.28, -0.62, VZ),
      new THREE.Vector3(3.48, -1.05, VZ),
      new THREE.Vector3(3.53, -1.28, VZ),
    ];
    const flowStream = stream(flowPath, '#2f7de1', { count: 64, size: 5, parent: fluidGroup });

    /* ---------- solenoid coil (bobina) with a front cutaway ---------- */
    const coilGroup = new THREE.Group();
    root.add(coilGroup);
    const coilMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0 });
    const RING_GAP = 1.6;
    const ringGeo = new THREE.TorusGeometry(0.44, 0.062, 10, 30, Math.PI * 2 - RING_GAP)
      .rotateZ(Math.PI / 2 + RING_GAP / 2)
      .rotateX(Math.PI / 2);
    const coilRings = [];
    const RING_Y0 = 0.36, RING_DY = 0.13, RING_N = 6;
    for (let k = 0; k < RING_N; k++) {
      const r = part(ringGeo, coilMat);
      r.position.set(VX, RING_Y0 + k * RING_DY, VZ);
      coilGroup.add(r);
      coilRings.push(r);
    }
    const coilCapGeo = new THREE.TorusGeometry(0.50, 0.065, 10, 38).rotateX(Math.PI / 2);
    [0.27, 1.16].forEach((y) => {
      const cap = part(coilCapGeo, M.dark);
      cap.position.set(VX, y, VZ);
      coilGroup.add(cap);
    });
    // thin outline of the solenoid envelope
    const coilEnv = ghost(new THREE.CylinderGeometry(0.53, 0.53, 1.0, 32), 24);
    coilEnv.position.set(VX, 0.72, VZ);
    coilGroup.add(coilEnv);

    // dashed field loops around the solenoid
    const fieldGroup = new THREE.Group();
    root.add(fieldGroup);
    const fieldMats = [];
    [[0.78, 0.86, 0.24], [0.78, 0.86, -0.06], [0.94, 0.70, 0.10]].forEach(([rx, ry, dz]) => {
      const pts = [];
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        pts.push(new THREE.Vector3(VX + Math.cos(a) * rx, 0.78 + Math.sin(a) * ry, VZ + dz));
      }
      const m = new THREE.LineDashedMaterial({ color: HUES.blue, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0 });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m);
      line.computeLineDistances();
      fieldMats.push(m);
      fieldGroup.add(line);
    });

    /* ---------- fixed core, plunger, seal, spring (mecanismo) ---------- */
    const core = part(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 28), M.steel);
    core.position.set(VX, 1.75, VZ);
    mechGroup.add(core);
    const coreCap = part(new THREE.CylinderGeometry(0.30, 0.30, 0.10, 32), M.dark);
    coreCap.position.set(VX, 1.98, VZ);
    mechGroup.add(coreCap);
    const rodTop = part(new THREE.CylinderGeometry(0.10, 0.10, 0.12, 20), M.steel);
    rodTop.position.set(VX, 2.06, VZ);
    mechGroup.add(rodTop);

    const plunger = new THREE.Group();
    mechGroup.add(plunger);
    const shaft = part(new THREE.CylinderGeometry(0.165, 0.165, 1.02, 24), M.steel);
    shaft.position.set(VX, 0.42, VZ);
    plunger.add(shaft);
    const plungerFlange = part(new THREE.CylinderGeometry(0.215, 0.215, 0.08, 28), M.dark);
    plungerFlange.position.set(VX, 0.95, VZ);
    plunger.add(plungerFlange);
    const retainer = part(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 28), M.steel);
    retainer.position.set(VX, -0.135, VZ);
    plunger.add(retainer);
    const sealMat = toon('#2f3644');
    const seal = part(new THREE.CylinderGeometry(0.235, 0.245, 0.12, 28), sealMat);
    seal.position.set(VX, -0.20, VZ);
    plunger.add(seal);
    const plug = part(new THREE.CylinderGeometry(0.10, 0.09, 0.16, 20), sealMat);
    plug.position.set(VX, -0.34, VZ);
    plunger.add(plug);

    const SPRING_Y0 = 0.99, SPRING_TOP = 1.54, SPRING_LEN = SPRING_TOP - SPRING_Y0;
    const spring = part(springGeometry(0.225, 6, 0.028), M.steel, { edges: false, outline: false });
    spring.position.set(VX, SPRING_Y0, VZ);
    spring.scale.y = SPRING_LEN;
    mechGroup.add(spring);

    /* ---------- 24 V DC control box, terminals and coil wires ---------- */
    const boxX = -1.95, boxZ = 0.74;
    const controlBox = part(new THREE.BoxGeometry(0.78, 0.48, 0.50), M.dark);
    controlBox.position.set(boxX, -1.34, boxZ);
    root.add(controlBox);
    const boxFace = part(new THREE.BoxGeometry(0.68, 0.34, 0.04), toon('#e8edf4'));
    boxFace.position.set(boxX, -1.33, boxZ + 0.27);
    root.add(boxFace);
    const ledMat = toon('#8a96a8', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0 });
    const led = part(new THREE.SphereGeometry(0.055, 16, 10), ledMat, { edges: false });
    led.position.set(boxX + 0.22, -1.26, boxZ + 0.30);
    root.add(led);
    const boxLabel = part(new THREE.BoxGeometry(0.30, 0.06, 0.02), toon('#465a7a'), { edges: false });
    boxLabel.position.set(boxX - 0.08, -1.26, boxZ + 0.30);
    root.add(boxLabel);

    const wireTube = (pts, color) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      root.add(part(new THREE.TubeGeometry(curve, 40, 0.032, 8, false), toon(color), { edges: false, outline: false }));
    };
    const termGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.16, 16);
    const coilTerm = (dx, color, pts) => {
      const post = part(termGeo, toon(color));
      post.position.set(VX + dx, 1.45, VZ + 0.02);
      root.add(post);
      wireTube(pts, color);
    };
    coilTerm(-0.28, HUES.red, [
      [-2.16, -1.10, boxZ], [-2.30, -0.30, 0.55], [-1.90, 0.75, 0.34],
      [-0.95, 1.48, 0.18], [VX - 0.28, 1.53, VZ + 0.02],
    ]);
    coilTerm(0.28, '#2f6fd0', [
      [-1.74, -1.10, boxZ], [-1.70, -0.20, 0.72], [-1.25, 0.85, 0.46],
      [-0.45, 1.56, 0.30], [VX + 0.28, 1.53, VZ + 0.02],
    ]);

    let lastTheta = state.theta ?? 0;

    /* ---------- pose: closed-form from theta ---------- */
    function pose(theta) {
      const phi = mod(theta, CYCLE);
      const q = solve(phi, state);
      const lift = q.open * LIFT_SCENE;

      plunger.position.y = lift;
      spring.position.y = SPRING_Y0 + lift;
      spring.scale.y = Math.max(0.06, SPRING_LEN - lift);

      const cNorm = clamp01(q.c);
      coilMat.emissiveIntensity = 0.85 * cNorm;
      coilRings.forEach((r) => { r.visible = flags.bobina; });

      const fieldA = cNorm * 0.72;
      fieldMats.forEach((m) => { m.opacity = fieldA; });
      fieldGroup.visible = flags.bobina && fieldA > 0.005;

      // control box LED and pressure gauge needle
      ledMat.emissiveIntensity = cNorm > 0.02 ? 1.1 : 0;
      ledMat.color.set(cNorm > 0.02 ? '#fff0c0' : '#8a96a8');
      needleGroup.rotation.z = 2.1 - 0.525 * q.P;

      // water stream and jet
      let d = mod(theta - lastTheta + CYCLE / 2, CYCLE) - CYCLE / 2;
      lastTheta = theta;
      const flowN = clamp01(q.Q / 19);
      flowStream.advance((d / CYCLE) * 8 * flowN);
      flowStream.mat.opacity = 0.86 * smooth(0.02, 1.2, q.Q);
      flowStream.points.visible = flags.fluido && q.Q > 0.03;

      // layer visibility that changes at runtime
      bodyGroup.visible = flags.cuerpo;
      coilGroup.visible = flags.bobina;
      mechGroup.visible = flags.mecanismo;
      fluidGroup.visible = flags.fluido;
      waterMat.opacity = 0.48 + 0.12 * flowN;
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        flags[key] = on;
      },
      callouts: [
        { n: 1, name: 'Bobina de 24 V DC', at: (v) => v.set(VX + 0.46, 0.82, VZ + 0.16) },
        { n: 2, name: 'Cuerpo de latón en corte', at: (v) => v.set(-0.72, -0.10, 0.44) },
        { n: 3, name: 'Núcleo fijo', at: (v) => v.set(VX, 1.82, VZ + 0.18) },
        { n: 4, name: 'Vástago móvil', at: (v) => plunger.localToWorld(v.set(VX, 0.55, VZ + 0.17)) },
        { n: 5, name: 'Junta de goma', at: (v) => plunger.localToWorld(v.set(VX + 0.14, -0.20, VZ + 0.24)) },
        { n: 6, name: 'Asiento Ø 4 mm', at: (v) => v.set(VX + 0.26, -0.31, VZ + 0.24) },
        { n: 7, name: 'Resorte de retorno', at: (v) => v.set(VX + 0.16, 1.26, VZ + 0.20) },
        { n: 8, name: 'Entrada a presión', at: (v) => v.set(-1.72, -0.58, VZ + 0.16) },
        { n: 9, name: 'Salida de agua', at: (v) => v.set(1.88, -0.20, VZ + 0.16) },
        { n: 10, name: 'Manómetro', at: (v) => v.set(-2.45, -0.18, VZ + 0.34) },
        { n: 11, name: 'Control 24 V DC', at: (v) => v.set(-1.95, -1.26, boxZ + 0.34) },
        { n: 12, name: 'Chorro y vaso colector', at: (v) => v.set(3.50, -1.02, VZ + 0.20) },
      ],
      readouts: [
        {
          label: 'Tensión de bobina', value: ({ s }) => `${voltsOf(s.input).toFixed(1)} V`,
        },
        {
          label: 'Corriente de bobina', value: ({ s }) => `${(solve(mod(s.theta, CYCLE), s).I * 1000).toFixed(0)} mA`,
        },
        {
          label: 'Presión de entrada', value: ({ s }) => `${pressOf(s.inputs?.pressure ?? 0.625).toFixed(1)} bar`,
        },
        {
          label: 'Carrera del vástago', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).lift.toFixed(2)} mm`,
        },
        {
          label: 'Caudal de agua', value: ({ s }) => {
            const q = solve(mod(s.theta, CYCLE), s);
            return { text: `${q.Q.toFixed(1)} L/min`, cls: 'on' };
          },
        },
      ],
    };
  },
};
