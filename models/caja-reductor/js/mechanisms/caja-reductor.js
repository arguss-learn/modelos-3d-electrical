/* =========================================================================
   Mechanism: two-stage spur gearbox / reducer (caja de engranajes).
   Motor 230 V~, 50 Hz, 1500 rpm → stage 1: 18/54 teeth (3:1) →
   stage 2: 16/64 teeth (4:1) → output shaft 125 rpm, total ratio 12:1.
   The output drum pays out the cable and lowers a weight; the load-torque slider
   sets the resisting torque. Torque rises with the ratio, speed falls.
   Driver theta = degrees of one output-shaft revolution (4 phases).
   Everything is closed-form from theta plus the load-torque slider.
   ========================================================================= */
import { HUES, mod, clamp01, smooth } from '../kit.js';

// ---------- electrical, mechanical and gear constants ----------
const CYCLE = 360;
const PHASE = 90;                         // degrees per phase, 4 phases
const Z1 = 18, Z2 = 54, Z3 = 16, Z4 = 64; // tooth counts
const I1 = Z2 / Z1;                       // 3
const I2 = Z4 / Z3;                       // 4
const I = I1 * I2;                        // 12
const ETA_STAGE = 0.96;                   // efficiency per mesh
const ETA = ETA_STAGE * ETA_STAGE;        // 0.9216
const N_MOTOR = 1500;                     // rpm
const N_INT = N_MOTOR / I1;               // 500 rpm
const N_OUT = N_MOTOR / I;                // 125 rpm
const T_MAX = 120;                        // load-torque slider top, N·m
const T_DEFAULT = 60;                     // default load torque, N·m
const T_NOM = 100;                        // nominal output torque, N·m
const DRUM_R = 0.25;                      // drum radius, m
const G = 9.81;                           // m/s²

// ---------- geometry constants (YZ cutaway plane, viewed from -X) ----------
const MODULE = 0.035;
const R1 = MODULE * Z1 / 2;               // 0.315
const R2 = MODULE * Z2 / 2;               // 0.945
const R3 = MODULE * Z3 / 2;               // 0.28
const R4 = MODULE * Z4 / 2;               // 1.12
const D1 = R1 + R2;                       // 1.26
const D2 = R3 + R4;                       // 1.40
const P1 = { y: -0.40, z: -1.85 };        // input pinion / motor shaft
const P2 = { y: -0.40, z: P1.z + D1 };    // intermediate wheel + pinion
const P3 = { y: P2.y + 0.58, z: P2.z + Math.sqrt(D2 * D2 - 0.58 * 0.58) }; // output wheel
const GAMMA1 = Math.atan2(P2.y - P1.y, P2.z - P1.z);
const GAMMA2 = Math.atan2(P3.y - P2.y, P3.z - P2.z);
const X_STAGE1 = 0.14;                    // axial plane of pinion 1 + wheel 2
const X_STAGE2 = -0.12;                   // axial plane of pinion 3 + wheel 4
const DRUM_X = -0.98;
const DRUM_VIS_R = 0.58;
const WEIGHT_Z = P3.z + DRUM_VIS_R;
const WEIGHT_BASE_Y = -1.09;              // weight block centre at zero lift
const CABLE_TOP_Y = P3.y;
const WEIGHT_TOP_Y = -0.92;
const LIFT_MAX = 0.22;

const torqueOf = (x) => Math.round(T_MAX * clamp01(x));

function solve(phi, s) {
  const p = mod(phi, CYCLE);
  const phase = Math.min(3, Math.floor(p / PHASE));
  const u = (p - phase * PHASE) / PHASE;
  const loadN = torqueOf(s.input ?? T_DEFAULT / T_MAX);
  const T_in = loadN / (I * ETA);
  const T_mid = T_in * I1 * ETA_STAGE;
  const kg = loadN / (G * DRUM_R);
  // the drum turns so the cable unwinds: the weight descends over the whole output turn
  const lift = LIFT_MAX * (1 - p / CYCLE);
  return {
    p, phase, u, loadN,
    T_in, T_mid, T_out: loadN, kg, lift,
    rpmMotor: N_MOTOR, rpmMid: N_INT, rpmOut: N_OUT,
    ratio: I,
  };
}

// Gear rotation about X: local angle a (from +Z toward +Y) appears at a - theta.
// A pinion tooth at the line of centres meets a wheel tooth space.
const meshAngle = (thPin, zA, zB, gamma) => -thPin * (zA / zB) - gamma * (1 + zA / zB) + Math.PI / zB;
function shaftAngles(thetaDeg) {
  const thP1 = thetaDeg * I * Math.PI / 180;          // motor: 12 turns per output turn
  const thW2 = meshAngle(thP1, Z1, Z2, GAMMA1);
  const thP3 = thW2;                                  // pinion 3 shares the intermediate shaft
  const thW4 = meshAngle(thP3, Z3, Z4, GAMMA2);
  return { thP1, thW2, thP3, thW4 };
}

const fmt = (v, d = 0) => v.toFixed(d);
const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');

const PHASE_TEXT = {
  0: (s) => {
    const q = solve(s.theta, s);
    if (q.loadN < 1) return `El motor de 230 V~ gira a 1500 rpm en vacío: no hay par que vencer. El tambor no opone resistencia.`;
    return `El motor de 230 V~ gira a 1500 rpm y entrega ${fmt1(q.T_in)} N·m al eje de entrada. Esa energía pasa al piñón de 18 dientes.`;
  },
  1: (s) => {
    const q = solve(s.theta, s);
    if (q.loadN < 1) return `Etapa 1 (18 → 54 dientes): el eje intermedio gira a 500 rpm. Sin carga no hay par que multiplicar.`;
    return `Etapa 1 (18 → 54 dientes): la velocidad baja de 1500 a 500 rpm y el par sube de ${fmt1(q.T_in)} a ${fmt1(q.T_mid)} N·m.`;
  },
  2: (s) => {
    const q = solve(s.theta, s);
    if (q.loadN < 1) return `Etapa 2 (16 → 64 dientes): el eje de salida gira a 125 rpm. Sin carga el tambor gira libre.`;
    return `Etapa 2 (16 → 64 dientes): la velocidad baja de 500 a 125 rpm y el par sube de ${fmt1(q.T_mid)} a ${fmt1(q.T_out)} N·m.`;
  },
  3: (s) => {
    const q = solve(s.theta, s);
    if (q.loadN < 1) return `El tambor de 0,25 m gira a 125 rpm sin carga: el cable no sostiene ningún peso. Relación total 12:1 = 3 × 4.`;
    return `El tambor de 0,25 m gira a 125 rpm con ${fmt1(q.T_out)} N·m y suelta cable con unos ${fmt1(q.kg)} kg colgando. Relación total 12:1; el par se multiplica por 12.`;
  },
};

export default {
  id: 'caja-reductor',
  meta: {
    pageTitle: 'Caja de engranajes / reductor 12:1 · 1500/125 rpm · Modelos 3D',
    fig: 'Fig. 17',
    caption: 'Caja de engranajes / reductor · 2 etapas · 1500 → 125 rpm · 12:1',
    title: 'Cómo una <em>caja de engranajes</em> reduce la velocidad y multiplica el par',
    lede: 'Un motor eléctrico de 1500 rpm entra en un reductor de dos etapas: un piñón de 18 dientes mueve una rueda de 54 y un piñón de 16 mueve una rueda de 64. La salida gira a 125 rpm con 12 veces más par para mover el tambor.',
    titleBlock: { title: 'Reductor 2 etapas · 1500/125 rpm · 12:1', dwg: 'RED-2E-12' },
    alt: 'Modelo 3D interactivo de una caja de engranajes reductora de dos etapas: motor eléctrico de 230 V, piñón de entrada de 18 dientes, rueda intermedia de 54 dientes, piñón intermedio de 16 dientes, rueda de salida de 64 dientes, ejes con cojinetes, carcasa con tapa translúcida, tambor con cable y peso colgante',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 20,
  bounds: () => [0, 90, 180, 270],
  phaseAt: (phi) => Math.min(3, Math.floor(mod(phi, CYCLE) / PHASE)),
  phases: [
    {
      name: 'Motor', nick: '1500 rpm · par de entrada', list: 'MOT', short: 'MOTOR', key: 'Motor',
      color: HUES.blue,
      text: PHASE_TEXT[0],
    },
    {
      name: 'Etapa 1', nick: '18 → 54 dientes · 3:1', list: 'E1', short: 'ETAPA 1', key: 'Etapa 1',
      color: HUES.ochre,
      text: PHASE_TEXT[1],
    },
    {
      name: 'Etapa 2', nick: '16 → 64 dientes · 4:1', list: 'E2', short: 'ETAPA 2', key: 'Etapa 2',
      color: HUES.red,
      text: PHASE_TEXT[2],
    },
    {
      name: 'Carga', nick: 'tambor · 125 rpm', list: 'CAR', short: 'CARGA', key: 'Carga',
      color: HUES.grey,
      text: PHASE_TEXT[3],
    },
  ],
  instances: { count: 1, label: 'Reductor', short: 'Reductor', offset: [0] },
  driver: {
    inputLabel: 'Par de carga',
    inputHint: 'Ajusta el par que opone el tambor. El motor gira fijo a 1500 rpm; la salida baja a 125 rpm y multiplica el par 12 veces, con un rendimiento total de 0,92.',
    input: T_DEFAULT / T_MAX,
    target: () => N_OUT,                 // output shaft: one turn every 14.4 s at 1/30 speed
    inputFormat: (x) => `${torqueOf(x)} N·m`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  inputs: [],
  speeds: [120, 30, 12, 4],
  speed: 30,
  gauge: {
    max: T_MAX, red: T_NOM, minor: 10, major: 30, label: 'PAR DE SALIDA · N·m', unit: 'N·m',
    tick: (v) => v.toFixed(0),
    value: (s) => solve(s.theta, s).T_out,
    readout: (v) => v.toFixed(0),
  },
  plot: {
    label: 'Par por eje · N·m',
    draw(ctx, W, H, state, { INK_HEX, PAPER_HEX }) {
      const q = solve(state.theta, state);
      const padL = 62, padR = 18, padT = 40, padB = 68;
      const pw = W - padL - padR, ph = H - padT - padB;
      const YMAX = 130;
      const Y = (v) => padT + ph * (1 - clamp01(v / YMAX));

      // grid and scale
      ctx.lineWidth = 1;
      ctx.font = '500 15px Geist Mono';
      ctx.textAlign = 'right';
      for (const v of [0, 30, 60, 90, 120]) {
        const y = Y(v);
        ctx.strokeStyle = 'rgba(22,27,38,.14)';
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
        ctx.fillStyle = 'rgba(22,27,38,.58)';
        ctx.fillText(String(v), padL - 8, y + 5);
      }

      // rated output torque line
      ctx.save();
      ctx.strokeStyle = 'rgba(229,72,47,.72)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(padL, Y(T_NOM)); ctx.lineTo(W - padR, Y(T_NOM)); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = HUES.red;
      ctx.font = '500 14px Geist Mono';
      ctx.textAlign = 'right';
      ctx.fillText('nominal 100', W - padR - 2, Y(T_NOM) - 5);

      // axes
      ctx.strokeStyle = 'rgba(22,27,38,.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB); ctx.stroke();

      // three shaft bars: torque grows as speed falls
      const bars = [
        { label: 'Motor', rpm: '1500 rpm', val: q.T_in, color: HUES.blue },
        { label: 'Intermedio', rpm: '500 rpm', val: q.T_mid, color: HUES.ochre },
        { label: 'Salida', rpm: '125 rpm', val: q.T_out, color: HUES.red },
      ];
      const slot = pw / 3;
      bars.forEach((b, i) => {
        const cx = padL + slot * (i + 0.5);
        const bw = Math.min(76, slot * 0.50);
        const y = Y(b.val);
        ctx.fillStyle = b.color;
        ctx.fillRect(cx - bw / 2, y, bw, padT + ph - y);
        ctx.fillStyle = INK_HEX;
        ctx.font = '600 19px Geist Mono';
        ctx.textAlign = 'center';
        ctx.fillText(fmt1(b.val), cx, Math.max(padT - 10, y - 9));
        ctx.fillStyle = 'rgba(22,27,38,.74)';
        ctx.font = '500 16px Geist Mono';
        ctx.fillText(b.label, cx, H - 36);
        ctx.fillStyle = 'rgba(22,27,38,.52)';
        ctx.font = '500 14px Geist Mono';
        ctx.fillText(b.rpm, cx, H - 16);
      });

      // y-axis title
      ctx.save();
      ctx.translate(18, padT + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.font = '500 16px Geist Mono';
      ctx.fillText('par · N·m', 0, 0);
      ctx.restore();
    },
  },
  chart: {
    label: 'Ciclo del reductor: motor, etapas y carga',
    note: 'Arrastra para recorrer una vuelta del eje de salida. El motor da 12 vueltas por cada vuelta del tambor: la velocidad se divide por 12 y el par se multiplica por 12 menos las pérdidas.',
    markers: [
      { at: 90, kind: 'tick' },
      { at: 180, kind: 'tick' },
      { at: 270, kind: 'tick' },
    ],
  },
  layers: [
    { key: 'motor', label: 'Motor', on: true },
    { key: 'engranajes', label: 'Engranajes', on: true },
    { key: 'carga', label: 'Carga', on: true },
    { key: 'carcasa', label: 'Carcasa', on: true },
  ],
  view: {
    target: [-0.12, 0.0, -0.2], dir: [-7.6, 3.0, 4.0],
    radius: 4.1, radiusFigure: 3.9, radiusCompact: 5.0,
    minDist: 2.4, maxDist: 40,
    box: [[-1.3, -1.9, -3.3], [1.3, 1.72, 3.1]],
  },
  compactCallouts: [1, 3, 4, 7, 11, 12],

  build(kit, { state }) {
    const { THREE, part, toon, M, scene } = kit;
    const xCyl = kit.xCyl;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      motor: state.layers?.motor !== false,
      engranajes: state.layers?.engranajes !== false,
      carga: state.layers?.carga !== false,
      carcasa: state.layers?.carcasa !== false,
    };

    /* ---------- palette ---------- */
    const housingMat = toon('#6f7d92');
    const housingDark = toon('#4d5a6e');
    const shaftMat = toon('#aab4c3');
    const bearingMat = toon('#3f4a5c');
    const hubMat = toon('#4b586c');
    const motorMat = toon('#4a5d7d', { emissive: new THREE.Color(HUES.blue), emissiveIntensity: 0.03 });
    const finMat = toon('#c3ccd8');
    const terminalMat = toon('#d9a15f');
    const matP1 = toon('#d9a15f', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.02 });
    const matW2 = toon('#bcc7d6', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.02 });
    const matP3 = toon('#d9a15f', { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0.02 });
    const matW4 = toon('#a9bdd6', { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0.02 });
    const drumMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.02 });
    const weightMat = toon('#d9a15f', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.02, transparent: true });
    const hookMat = toon('#c3ccd8', { transparent: true });
    const cableMat = toon('#2f3747');
    const cableVertMat = toon('#2f3747', { transparent: true });
    const redMat = toon(HUES.red, { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0.16 });

    /* ---------- canvas labels ---------- */
    function makeLabel(text, w, h, { fg = '#161b26', bg = 'rgba(248,249,251,.92)', border = null, weight = 600 } = {}) {
      const cv = document.createElement('canvas');
      const cw = 1024, ch = Math.max(64, Math.round(cw * h / w));
      cv.width = cw; cv.height = ch;
      const ctx = cv.getContext('2d');
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      const mesh = new THREE.PlaneGeometry(w, h);
      const plane = new THREE.Mesh(mesh, mat);
      plane.renderOrder = 2;
      const set = (str) => {
        ctx.clearRect(0, 0, cw, ch);
        if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch); }
        if (border) { ctx.strokeStyle = border; ctx.lineWidth = Math.max(4, ch * 0.05); ctx.strokeRect(3, 3, cw - 6, ch - 6); }
        let size = Math.round(ch * 0.70);
        do { ctx.font = `${weight} ${size}px Geist Mono, monospace`; size -= 2; } while (ctx.measureText(str).width > cw - ch * 0.30 && size > 18);
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(str, cw / 2, ch / 2 + ch * 0.04);
        tex.needsUpdate = true;
      };
      set(text);
      plane.userData.set = set;
      return plane;
    }

    /* ---------- spur gear geometry: tooth centred on +Z, extruded along X ---------- */
    function gearGeo(teeth, rP, depth, { bore = 0.085, holeR = 0, holeRing = 0, holeN = 0 } = {}) {
      const rRoot = rP - 1.25 * MODULE;
      const rTip = rP + 1.15 * MODULE;
      const pitch = Math.PI * 2 / teeth;
      const tipHalf = pitch * 0.20, rootHalf = pitch * 0.31;
      const pts = [];
      for (let k = 0; k < teeth; k++) {
        const a = k * pitch;
        for (const [ang, r] of [[a - rootHalf, rRoot], [a - tipHalf, rTip], [a + tipHalf, rTip], [a + rootHalf, rRoot]]) {
          pts.push(new THREE.Vector2(r * Math.cos(ang), r * Math.sin(ang)));
        }
      }
      const shape = new THREE.Shape(pts);
      if (bore) { const h = new THREE.Path(); h.absarc(0, 0, bore, 0, Math.PI * 2, true); shape.holes.push(h); }
      if (holeN) {
        for (let k = 0; k < holeN; k++) {
          const a = k * Math.PI * 2 / holeN + 0.35;
          const h = new THREE.Path();
          h.absarc(holeRing * Math.cos(a), holeRing * Math.sin(a), holeR, 0, Math.PI * 2, true);
          shape.holes.push(h);
        }
      }
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
      geo.rotateY(-Math.PI / 2);
      geo.translate(depth / 2, 0, 0);
      return geo;
    }

    /* ---------- bench ---------- */
    const base = part(new THREE.BoxGeometry(2.40, 0.18, 6.20), M.dark);
    base.position.set(0, -1.78, -0.10);
    root.add(base);
    const baseTop = part(new THREE.BoxGeometry(2.44, 0.07, 6.28), M.alloy);
    baseTop.position.set(0, -1.655, -0.10);
    root.add(baseTop);

    const benchLabel = (text, z) => {
      const l = makeLabel(text, 1.55, 0.16, { fg: '#161b26', bg: 'rgba(248,249,251,.90)' });
      l.position.set(-1.228, -1.77, z);
      l.rotation.y = -Math.PI / 2;
      root.add(l);
    };
    benchLabel('MOTOR 230 V~ · 1500 rpm', -1.85);
    benchLabel('CARGA · TAMBOR 0,25 m', 1.15);

    /* ---------- housing: back plate, four walls, translucent front cover ---------- */
    const housingGroup = new THREE.Group();
    housingGroup.name = 'housing';
    root.add(housingGroup);

    const HZ = -0.22;
    const WALL_T = 0.10, DEPTH = 1.20, CX = 0.27;
    const topWall = part(new THREE.BoxGeometry(DEPTH, WALL_T, 4.60), housingMat);
    topWall.position.set(CX, 1.47, HZ);
    housingGroup.add(topWall);
    const bottomWall = part(new THREE.BoxGeometry(DEPTH, WALL_T, 4.60), housingMat);
    bottomWall.position.set(CX, -1.47, HZ);
    housingGroup.add(bottomWall);
    const leftWall = part(new THREE.BoxGeometry(DEPTH, 2.84, WALL_T), housingMat);
    leftWall.position.set(CX, 0, -2.47);
    housingGroup.add(leftWall);
    const rightWall = part(new THREE.BoxGeometry(DEPTH, 2.84, WALL_T), housingMat);
    rightWall.position.set(CX, 0, 2.03);
    housingGroup.add(rightWall);
    const backPlate = part(new THREE.BoxGeometry(0.06, 2.94, 4.60), housingDark);
    backPlate.position.set(0.84, 0, HZ);
    housingGroup.add(backPlate);

    // feet under the housing
    [-1.65, 1.20].forEach((z) => {
      const foot = part(new THREE.BoxGeometry(0.95, 0.12, 0.52), housingDark);
      foot.position.set(CX, -1.53, z);
      housingGroup.add(foot);
    });

    // translucent front cover
    const coverGeo = new THREE.BoxGeometry(0.025, 2.84, 4.50);
    const cover = new THREE.Mesh(coverGeo, new THREE.MeshBasicMaterial({
      color: '#9cc4ee', transparent: true, opacity: 0.16, depthWrite: false,
    }));
    cover.position.set(-0.335, 0, HZ);
    cover.renderOrder = 1;
    housingGroup.add(cover);
    const coverEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(coverGeo),
      new THREE.LineBasicMaterial({ color: '#161b26', transparent: true, opacity: 0.28 }),
    );
    coverEdges.position.copy(cover.position);
    coverEdges.renderOrder = 2;
    housingGroup.add(coverEdges);

    // rating plate on the top wall, facing the camera
    const plate = makeLabel('REDUCTOR 2 ETAPAS · i = 12:1', 1.95, 0.17, { fg: '#161b26', bg: 'rgba(248,249,251,.94)', border: '#161b26' });
    plate.position.set(-0.362, 1.47, HZ);
    plate.rotation.y = -Math.PI / 2;
    housingGroup.add(plate);

    /* ---------- gears, shafts and bearings ---------- */
    const gearGroup = new THREE.Group();
    gearGroup.name = 'gears';
    root.add(gearGroup);

    const GEAR_DEPTH = 0.14;
    const makeGear = (teeth, rP, x, yc, zc, mat, opts = {}) => {
      const g = new THREE.Group();
      g.position.set(x, yc, zc);
      const mesh = part(gearGeo(teeth, rP, GEAR_DEPTH, opts), mat, { edges: 24 });
      g.add(mesh);
      const hubR = opts.hubR ?? 0.14;
      const hub = part(xCyl(hubR, GEAR_DEPTH + 0.10, 20), hubMat);
      g.add(hub);
      gearGroup.add(g);
      return g;
    };

    const P1G = makeGear(Z1, R1, X_STAGE1, P1.y, P1.z, matP1, { hubR: 0.13 });
    const W2G = makeGear(Z2, R2, X_STAGE1, P2.y, P2.z, matW2, { hubR: 0.17, holeR: 0.19, holeRing: 0.56, holeN: 5 });
    const P3G = makeGear(Z3, R3, X_STAGE2, P2.y, P2.z, matP3, { hubR: 0.11 });
    const W4G = makeGear(Z4, R4, X_STAGE2, P3.y, P3.z, matW4, { hubR: 0.18, holeR: 0.22, holeRing: 0.68, holeN: 5 });

    // shafts (along X)
    const shaft = (r, len, x, y, z) => {
      const s = part(xCyl(r, len, 20), shaftMat, { edges: false });
      s.position.set(x, y, z);
      gearGroup.add(s);
      return s;
    };
    shaft(0.075, 1.28, 0.19, P1.y, P1.z);          // input shaft: x -0.45 .. 0.83
    shaft(0.075, 0.62, 0.06, P2.y, P2.z);          // intermediate shaft: x -0.25 .. 0.37
    shaft(0.085, 1.66, -0.39, P3.y, P3.z);         // output shaft: x -1.22 .. 0.44

    // bearing caps at the front cover and at the back plate
    const bearing = (r, len, x, y, z) => {
      const b = part(xCyl(r, len, 22), bearingMat);
      b.position.set(x, y, z);
      gearGroup.add(b);
      return b;
    };
    bearing(0.155, 0.06, -0.30, P1.y, P1.z);
    bearing(0.165, 0.06, -0.27, P2.y, P2.z);
    bearing(0.15, 0.06, 0.79, P1.y, P1.z);
    bearing(0.16, 0.06, 0.35, P2.y, P2.z);
    bearing(0.165, 0.06, 0.41, P3.y, P3.z);

    // coupling collar between the motor shaft and the input shaft
    const coupling = part(xCyl(0.115, 0.12, 20), finMat);
    coupling.position.set(-0.40, P1.y, P1.z);
    gearGroup.add(coupling);

    /* ---------- electric motor (flange-mounted in front of the input pinion) ---------- */
    const motorGroup = new THREE.Group();
    motorGroup.name = 'motor';
    root.add(motorGroup);

    const MOTOR_X = -0.72;
    const motorBody = part(xCyl(0.36, 0.54, 32), motorMat);
    motorBody.position.set(MOTOR_X, P1.y, P1.z);
    motorGroup.add(motorBody);
    const motorCap = part(xCyl(0.38, 0.04, 32), motorMat);
    motorCap.position.set(MOTOR_X - 0.29, P1.y, P1.z);
    motorGroup.add(motorCap);
    const motorRear = part(xCyl(0.39, 0.05, 32), housingDark);
    motorRear.position.set(MOTOR_X + 0.295, P1.y, P1.z);
    motorGroup.add(motorRear);
    [-0.24, -0.17, -0.10, -0.03, 0.04, 0.11, 0.18, 0.25].forEach((dx) => {
      const fin = part(xCyl(0.385, 0.028, 32), finMat, { edges: false, outline: false });
      fin.position.set(MOTOR_X + dx, P1.y, P1.z);
      motorGroup.add(fin);
    });
    const terminal = part(new THREE.BoxGeometry(0.28, 0.18, 0.28), housingDark);
    terminal.position.set(MOTOR_X, P1.y + 0.45, P1.z);
    motorGroup.add(terminal);
    const terminalLid = part(new THREE.BoxGeometry(0.22, 0.035, 0.22), terminalMat);
    terminalLid.position.set(MOTOR_X, P1.y + 0.555, P1.z);
    motorGroup.add(terminalLid);

    // motor bracket down to the bench
    [-0.15, 0.15].forEach((dx) => {
      const leg = part(new THREE.BoxGeometry(0.12, 0.86, 0.32), housingDark);
      leg.position.set(MOTOR_X + dx, -1.22, P1.z);
      motorGroup.add(leg);
    });
    const motorPad = part(new THREE.BoxGeometry(0.54, 0.06, 0.44), housingDark);
    motorPad.position.set(MOTOR_X, -1.625, P1.z);
    motorGroup.add(motorPad);

    // red timing mark on the fan cap: shows the motor turning 12x faster
    const motorRotor = new THREE.Group();
    motorRotor.position.set(MOTOR_X - 0.315, P1.y, P1.z);
    motorGroup.add(motorRotor);
    const motorMark = part(new THREE.BoxGeometry(0.018, 0.07, 0.24), redMat, { edges: false });
    motorMark.position.set(0, 0.245, 0);
    motorRotor.add(motorMark);

    /* ---------- load: drum, cable and hanging weight ---------- */
    const loadGroup = new THREE.Group();
    loadGroup.name = 'load';
    root.add(loadGroup);

    const drumGroup = new THREE.Group();
    drumGroup.position.set(DRUM_X, P3.y, P3.z);
    loadGroup.add(drumGroup);

    const drumCore = part(xCyl(0.50, 0.30, 32), drumMat);
    drumGroup.add(drumCore);
    [-0.16, 0.16].forEach((x) => {
      const flange = part(xCyl(0.58, 0.04, 32), drumMat);
      flange.position.x = x;
      drumGroup.add(flange);
    });
    const cableCoil = part(xCyl(0.545, 0.24, 32), cableMat, { edges: false, outline: false });
    drumGroup.add(cableCoil);
    // bolt heads and a red timing mark on the front flange
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3 + 0.4;
      const bolt = part(xCyl(0.035, 0.05, 10), hubMat, { edges: false, outline: false });
      bolt.position.set(-0.185, 0.36 * Math.cos(a), 0.36 * Math.sin(a));
      drumGroup.add(bolt);
    }
    const drumMark = part(new THREE.BoxGeometry(0.022, 0.22, 0.075), redMat, { edges: false });
    drumMark.position.set(-0.184, 0.46, 0);
    drumGroup.add(drumMark);
    const drumHub = part(xCyl(0.18, 0.46, 22), finMat);
    drumGroup.add(drumHub);

    // hanging weight
    const weightGroup = new THREE.Group();
    weightGroup.position.set(DRUM_X, 0, WEIGHT_Z);
    loadGroup.add(weightGroup);
    const weightBlock = part(new THREE.BoxGeometry(0.30, 0.34, 0.30), weightMat);
    weightBlock.position.set(0, WEIGHT_BASE_Y, 0);
    weightGroup.add(weightBlock);
    const hook = part(new THREE.TorusGeometry(0.07, 0.022, 10, 22).rotateY(Math.PI / 2), hookMat);
    hook.position.set(0, -0.90, 0);
    weightGroup.add(hook);
    // ink edges/outline of the block and hook are hidden while the weight fades at the cycle wrap
    const weightInk = [...weightBlock.children.slice(1), ...hook.children.slice(1)];
    const weightLabel = makeLabel('24 kg', 0.58, 0.16, { fg: '#161b26', bg: 'rgba(248,249,251,.94)', border: '#161b26' });
    weightLabel.position.set(-0.158, WEIGHT_BASE_Y, 0);
    weightLabel.rotation.y = -Math.PI / 2;
    weightGroup.add(weightLabel);

    // vertical cable from the drum tangent to the weight (unit cylinder scaled in pose)
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 10), cableVertMat);
    cable.position.set(DRUM_X, 0, WEIGHT_Z);
    loadGroup.add(cable);

    /* ---------- animation ---------- */
    let lastTheta = state.theta ?? 0;
    let lastKg = -1;
    const cur = (s) => solve(mod(s.theta, CYCLE), s);

    function pose(theta, phi, s) {
      const q = cur(s);
      const a = shaftAngles(mod(theta, CYCLE));

      // gear and shaft rotation about X
      P1G.rotation.x = a.thP1;
      W2G.rotation.x = a.thW2;
      P3G.rotation.x = a.thP3;
      W4G.rotation.x = a.thW4;
      drumGroup.rotation.x = a.thW4;
      motorRotor.rotation.x = a.thP1;

      // hanging weight and cable length follow the cycle
      weightGroup.position.y = q.lift;
      const len = CABLE_TOP_Y - (WEIGHT_TOP_Y + q.lift);
      cable.scale.y = len;
      cable.position.y = (CABLE_TOP_Y + WEIGHT_TOP_Y + q.lift) / 2;

      // the weight resets to the top at the cycle wrap: fade it out over the last 12 degrees
      const fade = smooth(0, 1, (CYCLE - q.p) / 12);
      weightMat.opacity = hookMat.opacity = cableVertMat.opacity = fade;
      weightMat.depthWrite = hookMat.depthWrite = cableVertMat.depthWrite = fade > 0.5;
      weightLabel.material.opacity = fade;
      weightInk.forEach((o) => { o.visible = fade > 0.55; });
      weightGroup.visible = fade > 0.01;
      cable.visible = fade > 0.01;

      // load label follows the torque slider
      if (q.loadN !== lastKg) {
        lastKg = q.loadN;
        weightLabel.userData.set(`${fmt1(q.kg)} kg`);
      }

      // phase highlight: light up the part that is working in this phase
      const pulse = smooth(0, 0.14, q.u) * (1 - smooth(0.86, 1, q.u));
      const h = [0, 0, 0, 0];
      h[q.phase] = pulse;
      motorMat.emissiveIntensity = 0.03 + 0.60 * h[0];
      matP1.emissiveIntensity = 0.02 + 0.52 * h[1];
      matW2.emissiveIntensity = 0.02 + 0.52 * h[1];
      matP3.emissiveIntensity = 0.02 + 0.52 * h[2];
      matW4.emissiveIntensity = 0.02 + 0.52 * h[2];
      drumMat.emissiveIntensity = 0.02 + 0.48 * h[3];
      weightMat.emissiveIntensity = 0.02 + 0.48 * h[3];

      // layer visibility
      motorGroup.visible = flags.motor;
      gearGroup.visible = flags.engranajes;
      loadGroup.visible = flags.carga;
      housingGroup.visible = flags.carcasa;
    }

    return {
      root,
      pose,
      setLayer(key, on) { flags[key] = on; },
      callouts: [
        { n: 1, name: 'Motor eléctrico 230 V~', at: (v) => v.set(-0.92, P1.y + 0.16, P1.z - 0.16) },
        { n: 2, name: 'Eje de entrada', at: (v) => v.set(-0.34, P1.y + 0.04, P1.z + 0.12) },
        { n: 3, name: 'Piñón de entrada · 18 d', at: (v) => v.set(0.14, P1.y + 0.16, P1.z + 0.24) },
        { n: 4, name: 'Rueda intermedia · 54 d', at: (v) => v.set(0.14, P2.y + 0.34, P2.z - 0.72) },
        { n: 5, name: 'Eje intermedio', at: (v) => v.set(-0.25, P2.y, P2.z) },
        { n: 6, name: 'Piñón intermedio · 16 d', at: (v) => v.set(-0.19, P2.y + 0.18, P2.z + 0.18) },
        { n: 7, name: 'Rueda de salida · 64 d', at: (v) => v.set(-0.19, P3.y + 0.62, P3.z - 0.62) },
        { n: 8, name: 'Eje de salida', at: (v) => v.set(-0.56, P3.y - 0.06, P3.z + 0.08) },
        { n: 9, name: 'Carcasa con tapa translúcida', at: (v) => v.set(-0.34, 1.47, 1.25) },
        { n: 10, name: 'Cojinetes', at: (v) => v.set(-0.27, P2.y + 0.11, P2.z + 0.14) },
        { n: 11, name: 'Tambor de carga', at: (v) => v.set(-1.14, P3.y + 0.34, P3.z + 0.30) },
        { n: 12, name: 'Cable y peso', at: (v, s) => v.set(-1.14, WEIGHT_BASE_Y + cur(s).lift, WEIGHT_Z) },
        { n: 13, name: 'Acoplamiento de salida', at: (v) => v.set(-1.19, P3.y + 0.14, P3.z + 0.14) },
      ],
      readouts: [
        { label: 'Velocidad motor', value: () => ({ text: `${N_MOTOR} rpm`, cls: 'on' }) },
        { label: 'Eje intermedio', value: () => ({ text: `${N_INT} rpm`, cls: '' }) },
        { label: 'Velocidad salida', value: () => ({ text: `${N_OUT} rpm`, cls: 'on' }) },
        { label: 'Relación', value: () => ({ text: `${I}:1`, cls: '' }) },
        { label: 'Par motor', value: ({ s }) => { const q = cur(s); return { text: `${fmt1(q.T_in)} N·m`, cls: q.T_in > 0.05 ? 'on' : '' }; } },
        { label: 'Par de salida', value: ({ s }) => { const q = cur(s); return { text: `${q.T_out.toFixed(0)} N·m`, cls: q.T_out >= T_NOM ? 'hot' : q.T_out > 0 ? 'on' : '' }; } },
      ],
    };
  },
};
