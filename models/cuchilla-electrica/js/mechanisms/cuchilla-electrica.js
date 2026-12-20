/* =========================================================================
   Mechanism: classic single-pole lever knife switch (cuchilla eléctrica),
   230 V~, 63 A, 50 Hz, mounted on a wooden board.
   A red lever turns one copper blade about its hinge. Closing drops the
   blade into the fixed jaw; opening lifts it out. If the blade parts
   while current flows, a short arc strikes between jaw and blade tip,
   stretches and extinguishes. At 0 A the break is clean.
   Driver theta = degrees of one close, hold, open and rest cycle.
   Everything is closed-form from theta plus the load-current slider.
   ========================================================================= */
import { HUES, mod, clamp01, smooth } from '../kit.js';

// ---------- electrical and mechanical constants ----------
const CYCLE = 360;
const PHASE = 90;                        // degrees per phase, 4 phases
const I_MAX = 63;                        // rated load current and slider top, A
const I_DEFAULT = 40;                    // default load current, A
const CLOSE_U = 0.70;                    // blade seats in jaw, fraction of Cierre
const CLOSE_RAMP = 0.04;                 // current ramp after make, fraction of Cierre
const OPEN_START = 0.10;                 // blade leaves jaw, fraction of Apertura
const OPEN_END = 0.92;                   // blade at full open angle, fraction of Apertura
const ARC_KILL_U = 0.46;                 // arc extinction, fraction of Apertura
const BETA_C = 0.68;                     // blade angle closed, radians from +Z toward +Y
const BETA_O = 1.55;                     // blade angle open, radians
const TIP_R = 1.86;                      // hinge to arc attachment on blade tip, scene units
const ARC_F_R = 1.48;                    // hinge to fixed jaw entry, scene units
const ARC_X = -0.20;                     // arc plane in front of blade and jaw, toward camera
const HINGE_Y = -0.05, HINGE_Z = 0.05;   // blade pivot in the YZ cutaway plane
const HANDLE_Z = 1.32;                   // handle attachment along the blade, local z

const currentOf = (x) => Math.round(I_MAX * clamp01(x));

function solve(phi, s) {
  const p = mod(phi, CYCLE);
  const phase = Math.min(3, Math.floor(p / PHASE));
  const u = (p - phase * PHASE) / PHASE;
  const Iset = currentOf(s.input ?? I_DEFAULT / I_MAX);

  let closedFrac = 0, closed = false, actualI = 0, arcPower = 0, arcStretch = 0;

  if (phase === 0) {                       // Cierre: blade descends into the jaw
    closedFrac = smooth(0, CLOSE_U, u);
    closed = u >= CLOSE_U;
    actualI = Iset * smooth(CLOSE_U, CLOSE_U + CLOSE_RAMP, u);
  } else if (phase === 1) {                // Cerrado: current flows
    closedFrac = 1; closed = true; actualI = Iset;
  } else if (phase === 2) {                // Apertura: blade lifts out of the jaw
    closedFrac = 1 - smooth(OPEN_START, OPEN_END, u);
    closed = u < OPEN_START;
    if (Iset >= 0.5) {
      actualI = Iset * (1 - smooth(OPEN_START + 0.12, ARC_KILL_U, u));
      if (u > OPEN_START && u < ARC_KILL_U) {
        arcPower = smooth(OPEN_START, OPEN_START + 0.03, u) * (1 - smooth(OPEN_START + 0.05, ARC_KILL_U, u));
      }
      arcStretch = smooth(OPEN_START, ARC_KILL_U, u);
    }
  } else {                                 // Abierto: visible break, line live to the jaw
    closedFrac = 0; closed = false;
  }

  const beta = BETA_O + (BETA_C - BETA_O) * closedFrac;
  const arcOn = arcPower > 0.01;
  const contact = closedFrac > 0.995 ? 'cerrada'
    : closedFrac < 0.02 ? 'abierta'
    : phase === 0 ? 'cerrando' : 'abriendo';
  const openingUnderLoad = Iset >= 0.5 && (phase === 2 ? u >= OPEN_START : phase === 3);
  const warn = Iset >= 0.5 && (phase === 2 ? u >= ARC_KILL_U : phase === 3);
  const cleanBreak = Iset < 0.5 && (phase === 2 ? u >= OPEN_START : phase === 3);
  const loadOn = actualI > 0.5;

  return {
    p, u, phase, Iset, closedFrac, closed, beta, actualI,
    arcPower: arcOn ? arcPower : 0, arcStretch, arcOn, contact, warn, openingUnderLoad, cleanBreak, loadOn,
  };
}

const fmt = (v, d = 0) => v.toFixed(d);

const PHASE_TEXT = {
  0: (s) => {
    const q = solve(mod(s.theta, CYCLE), s);
    if (!q.closed) return `La palanca roja baja y hace girar la cuchilla sobre la bisagra. La horquilla sigue abierta: la corriente es 0 A.`;
    if (q.Iset < 0.5) return `La cuchilla entra en la horquilla y cierra el circuito. Con 0 A de carga no circula corriente: la carga sigue apagada.`;
    return `La cuchilla entra en la horquilla: el circuito se cierra y empiezan a circular ${fmt(q.Iset)} A hacia la carga.`;
  },
  1: (s) => {
    const q = solve(mod(s.theta, CYCLE), s);
    if (q.Iset < 0.5) return `Cuchilla asentada en la horquilla. Con 0 A la carga está apagada y puedes abrir sin arco: es el momento seguro para accionar la palanca.`;
    return `Cuchilla asentada en la horquilla: ${fmt(q.Iset)} A recorren la fuente, la cuchilla, la carga y el neutro. La carga está encendida.`;
  },
  2: (s) => {
    const q = solve(mod(s.theta, CYCLE), s);
    if (q.u < OPEN_START) {
      return q.Iset < 0.5
        ? `La palanca empieza a subir. La cuchilla aún toca la horquilla, pero con 0 A de carga no circulará corriente al separarse.`
        : `La palanca empieza a subir. La cuchilla aún toca la horquilla y circulan ${fmt(q.Iset)} A: al separarse saltará un arco.`;
    }
    if (q.Iset < 0.5) return `La palanca sube y separa la cuchilla de la horquilla. Como no hay corriente, el corte es limpio: no salta arco.`;
    if (q.arcOn) return `Apertura indebida bajo carga: la cuchilla se separa con ${fmt(q.Iset)} A y salta un arco entre la horquilla y la punta. El arco se estira y se apaga; la corriente cae a 0 A.`;
    return `El arco ya se extinguió: la corriente es 0 A y la cuchilla termina de subir. La carga quedó apagada.`;
  },
  3: (s) => {
    const q = solve(mod(s.theta, CYCLE), s);
    if (q.Iset < 0.5) return `Cuchilla separada de la horquilla: el entrehierro queda visible. La línea sigue viva hasta la horquilla, pero la carga está muerta: abriste con 0 A, sin arco.`;
    return `Cuchilla separada de la horquilla: entrehierro visible. La línea sigue viva hasta la horquilla y la carga está muerta. Abriste con corriente: el arco fue breve, pero se evita bajando la carga a 0 A antes de abrir.`;
  },
};

export default {
  id: 'cuchilla-electrica',
  meta: {
    pageTitle: 'Cuchilla eléctrica 230 V · 63 A · Modelos 3D',
    fig: 'Fig. 16',
    caption: 'Cuchilla eléctrica de palanca · 1 polo · 230 V~ · 63 A · 50 Hz',
    title: 'Cómo una <em>cuchilla eléctrica</em> de palanca aísla la carga',
    lede: 'Una cuchilla eléctrica de palanca de 230 V y 63 A abre el circuito separando su hoja de cobre de la horquilla fija. Si se abre con corriente, salta un arco breve; lo correcto es dejar la carga en 0 A antes de accionar la palanca.',
    titleBlock: { title: 'Cuchilla eléctrica 1P · 230 V~ · 63 A', dwg: 'CUCH-1P-63' },
    alt: 'Modelo 3D interactivo de una cuchilla eléctrica de palanca sobre tablero de madera: base de porcelana, cuchilla de cobre, contacto de horquilla, bisagra, palanca roja, bornes de línea y carga, fuente alterna de 230 V, carga resistiva con lámpara, cables de línea y neutro, y arco eléctrico breve al abrir bajo carga',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 110,
  bounds: () => [0, 90, 180, 270],
  phaseAt: (phi) => Math.min(3, Math.floor(mod(phi, CYCLE) / PHASE)),
  phases: [
    {
      name: 'Cierre', nick: 'cuchilla baja', list: 'ON', short: 'CIERRE', key: 'Cierre',
      color: HUES.blue,
      text: PHASE_TEXT[0],
    },
    {
      name: 'Cerrado', nick: 'corriente circula', list: 'I', short: 'CERRADO', key: 'Cerrado',
      color: HUES.ochre,
      text: PHASE_TEXT[1],
    },
    {
      name: 'Apertura', nick: 'arco bajo carga', list: 'ARC', short: 'APERTURA', key: 'Apertura',
      color: HUES.red,
      text: PHASE_TEXT[2],
    },
    {
      name: 'Abierto', nick: 'corte visible', list: 'OFF', short: 'ABIERTO', key: 'Abierto',
      color: HUES.grey,
      text: PHASE_TEXT[3],
    },
  ],
  instances: { count: 1, label: 'Cuchilla', short: 'Cuchilla', offset: [0] },
  driver: {
    inputLabel: 'Corriente de carga',
    inputHint: 'Con corriente, abrir la cuchilla produce un arco breve entre la horquilla y la punta. Baja el deslizador a 0 A antes de abrir para ver un corte limpio.',
    input: I_DEFAULT / I_MAX,
    target: () => 30,                    // one cycle every 12 s at 1x
    inputFormat: (x) => `${currentOf(x)} A`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  inputs: [],
  speeds: [120, 30, 12, 4],
  speed: 30,
  gauge: {
    max: 80, red: I_MAX, minor: 5, major: 20, label: 'CORRIENTE DE CARGA · A', unit: 'A',
    tick: (v) => v.toFixed(0),
    value: (s) => solve(mod(s.theta, CYCLE), s).actualI,
    readout: (v) => v.toFixed(0),
  },
  plot: {
    label: 'Corriente de carga · ciclo',
    draw(ctx, W, H, state, { INK_HEX, PAPER_HEX }) {
      const padL = 64, padB = 50, padT = 18, padR = 22;
      const pw = W - padL - padR, ph = H - padB - padT;
      const YMAX = 80;
      const q = solve(mod(state.theta, CYCLE), state);
      const X = (deg) => padL + pw * (deg / CYCLE);
      const Y = (i) => padT + ph * (1 - clamp01(i / YMAX));

      // arc window during Apertura, or the clean-break note at 0 A
      ctx.font = '600 15px Geist Mono';
      ctx.textAlign = 'center';
      if (q.Iset >= 0.5) {
        const xa = X(180 + PHASE * OPEN_START), xb = X(180 + PHASE * ARC_KILL_U);
        ctx.fillStyle = 'rgba(229,72,47,.10)';
        ctx.fillRect(xa, padT, xb - xa, ph);
        ctx.fillStyle = 'rgba(229,72,47,.88)';
        ctx.fillText('arco', (xa + xb) / 2, padT + 18);
      } else {
        ctx.fillStyle = 'rgba(47,158,107,.92)';
        ctx.fillText('sin arco · 0 A', X(180 + PHASE * 0.5), padT + 18);
      }

      // grid
      ctx.strokeStyle = 'rgba(22,27,38,.14)';
      ctx.lineWidth = 1;
      for (const a of [0, 90, 180, 270, 360]) { ctx.beginPath(); ctx.moveTo(X(a), padT); ctx.lineTo(X(a), H - padB); ctx.stroke(); }
      for (const i of [0, 20, 40, 60, 80]) { ctx.beginPath(); ctx.moveTo(padL, Y(i)); ctx.lineTo(W - padR, Y(i)); ctx.stroke(); }

      // axes
      ctx.strokeStyle = 'rgba(22,27,38,.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB); ctx.stroke();

      // tick labels
      ctx.fillStyle = 'rgba(22,27,38,.62)';
      ctx.font = '500 17px Geist Mono';
      ctx.textAlign = 'right';
      for (const i of [0, 20, 40, 60, 80]) ctx.fillText(String(i), padL - 8, Y(i) + 6);
      ctx.textAlign = 'center';
      for (const a of [0, 90, 180, 270, 360]) ctx.fillText(`${a}°`, Math.min(Math.max(X(a), padL + 16), W - padR - 18), H - padB + 21);
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.fillText('ángulo del ciclo', padL + pw / 2, H - 9);
      ctx.save();
      ctx.translate(18, padT + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText('I · A', 0, 0);
      ctx.restore();

      // rated current line
      ctx.save();
      ctx.strokeStyle = 'rgba(229,72,47,.7)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(padL, Y(I_MAX)); ctx.lineTo(W - padR, Y(I_MAX)); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = HUES.red;
      ctx.font = '500 16px Geist Mono';
      ctx.textAlign = 'right';
      ctx.fillText('63 A', W - padR - 4, Y(I_MAX) - 6);

      // actual load current over the whole cycle
      ctx.strokeStyle = HUES.blue;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let d = 0; d <= CYCLE + 0.01; d += 2) {
        const val = solve(d, state).actualI;
        const x = X(d), y = Y(val);
        d === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // cursor and operating point
      const cx = X(mod(state.theta, CYCLE));
      ctx.strokeStyle = 'rgba(22,27,38,.42)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, H - padB); ctx.stroke();
      const py = Y(q.actualI);
      ctx.fillStyle = PAPER_HEX;
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, py, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // operating-point annotation
      const txt = `${fmt(q.actualI)} A`;
      ctx.font = '600 17px Geist Mono';
      const tw = ctx.measureText(txt).width;
      const right = cx + 14 + tw > W - padR;
      ctx.textAlign = right ? 'right' : 'left';
      const tx = right ? cx - 12 : cx + 12;
      let ty = py - 14;
      if (ty < padT + 14) ty = py + 26;
      ctx.fillStyle = q.arcOn ? HUES.red : INK_HEX;
      ctx.fillText(txt, tx, ty);
    },
  },
  chart: {
    label: 'Ciclo de cierre, apertura y arco',
    note: 'Arrastra para recorrer el ciclo. Con la carga en 0 A la apertura es limpia; con corriente, el arco salta al separarse la cuchilla y se extingue antes de terminar la fase Apertura.',
    markers: [
      { at: PHASE * CLOSE_U, kind: 'tick' },
      { at: 180 + PHASE * OPEN_START, kind: 'spark' },
      { at: (s) => solve(0, s).Iset < 0.5 ? null : 180 + PHASE * ARC_KILL_U, kind: 'spark' },
    ],
  },
  layers: [
    { key: 'base', label: 'Base', on: true },
    { key: 'cuchilla', label: 'Cuchilla', on: true },
    { key: 'carga', label: 'Carga', on: true },
    { key: 'arco', label: 'Arco', on: true },
  ],
  view: {
    target: [0.0, 0.34, 0.22], dir: [-9.8, 2.55, 2.55],
    radius: 4.95, radiusFigure: 4.65, radiusCompact: 5.55,
    minDist: 3.8, maxDist: 38,
    box: [[-1.05, -1.95, -3.45], [0.8, 2.38, 3.80]],
  },
  compactCallouts: [1, 2, 3, 4, 10, 11],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, flash, stream, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      base: state.layers?.base !== false,
      cuchilla: state.layers?.cuchilla !== false,
      carga: state.layers?.carga !== false,
      arco: state.layers?.arco !== false,
    };

    /* ---------- palette ---------- */
    const copperMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.04 });
    const padMat = toon('#dde5ef');
    const darkMat = toon('#3c4657');
    const porcelainMat = toon('#f1eee7');
    const porcelainLight = toon('#f8f5ee');
    const woodMat = toon('#6b4a33');
    const woodDark = toon('#4d3324');
    const gripMat = toon(HUES.red, { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0.14 });
    const loadCoilMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.05 });
    const lampMat = toon('#f6e7b0', { emissive: new THREE.Color('#f5b301'), emissiveIntensity: 0.05 });

    /* ---------- canvas labels ---------- */
    function makeLabel(text, w, h, { fg = '#161b26', bg = 'rgba(248,249,251,.92)', border = null, weight = 600 } = {}) {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 192;
      const ctx = cv.getContext('2d');
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      const mesh = new THREE.PlaneGeometry(w, h);
      const plane = new THREE.Mesh(mesh, mat);
      plane.renderOrder = 2;
      const set = (str) => {
        ctx.clearRect(0, 0, 512, 192);
        if (bg) {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, 512, 192);
        }
        if (border) {
          ctx.strokeStyle = border; ctx.lineWidth = 8;
          ctx.strokeRect(4, 4, 504, 184);
        }
        let size = 104;
        do { ctx.font = `${weight} ${size}px Geist Mono, monospace`; size -= 2; } while (ctx.measureText(str).width > 462 && size > 24);
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(str, 256, 100);
        tex.needsUpdate = true;
      };
      set(text);
      plane.userData.set = set;
      return plane;
    }

    /* ---------- helpers for side cutaway (YZ plane, viewed from -X) ---------- */
    const prismZY = (pts, width) => {
      const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 8 });
      geo.rotateY(-Math.PI / 2);
      geo.translate(width / 2, 0, 0);
      return geo;
    };
    const addTube = (parent, pts, r, mat, seg = 40) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      parent.add(part(new THREE.TubeGeometry(curve, seg, r, 8), mat, { edges: false }));
    };

    /* ---------- bench ---------- */
    const base = part(new THREE.BoxGeometry(2.20, 0.18, 7.20), M.dark);
    base.position.set(0, -1.78, 0.12);
    root.add(base);
    const baseTop = part(new THREE.BoxGeometry(2.24, 0.07, 7.28), M.alloy);
    baseTop.position.set(0, -1.655, 0.12);
    root.add(baseTop);
    const BENCH_Y = -1.62;

    /* ---------- wooden mounting board and porcelain base ---------- */
    const baseGroup = new THREE.Group();
    baseGroup.name = 'base';
    root.add(baseGroup);

    const BOARD_PROFILE = [
      [-0.95, -1.62], [2.15, -1.62], [2.15, 1.82], [1.82, 2.15],
      [-0.62, 2.15], [-0.95, 1.82],
    ];
    const board = part(prismZY(BOARD_PROFILE, 0.12), woodMat);
    board.position.x = 0.40;
    baseGroup.add(board);

    const boardTrim = part(new THREE.BoxGeometry(0.18, 0.10, 3.18), woodDark);
    boardTrim.position.set(0.42, -1.57, 0.60);
    baseGroup.add(boardTrim);

    // brass board screws, just outside the porcelain footprint
    [[1.96, -0.78], [1.96, 1.98]].forEach(([y, z]) => {
      const head = part(new THREE.CylinderGeometry(0.065, 0.065, 0.045, 18).rotateZ(Math.PI / 2), M.alloy);
      head.position.set(0.325, y, z);
      baseGroup.add(head);
      const slot = part(new THREE.BoxGeometry(0.010, 0.075, 0.020), darkMat, { edges: false });
      slot.position.set(0.30, y, z);
      baseGroup.add(slot);
    });

    const BASE_PROFILE = [
      [-0.59, -0.65], [1.79, -0.65], [1.95, -0.49], [1.95, 1.59],
      [1.79, 1.75], [-0.59, 1.75], [-0.75, 1.59], [-0.75, -0.49],
    ];
    const porcelain = part(prismZY(BASE_PROFILE, 0.34), porcelainMat);
    porcelain.position.x = 0.17;
    baseGroup.add(porcelain);

    const INNER_PROFILE = [
      [-0.52, -0.42], [1.64, -0.42], [1.74, -0.32], [1.74, 1.42],
      [1.64, 1.52], [-0.52, 1.52], [-0.62, 1.42], [-0.62, -0.32],
    ];
    const innerPlate = part(prismZY(INNER_PROFILE, 0.05), porcelainLight);
    innerPlate.position.x = -0.025;
    baseGroup.add(innerPlate);

    // four mounting screws at the corners of the porcelain base
    [[1.50, -0.48], [1.50, 1.68], [-0.38, -0.48], [-0.38, 1.68]].forEach(([y, z]) => {
      const head = part(new THREE.CylinderGeometry(0.065, 0.065, 0.055, 18).rotateZ(Math.PI / 2), M.steel);
      head.position.set(-0.085, y, z);
      baseGroup.add(head);
      const slot = part(new THREE.BoxGeometry(0.010, 0.085, 0.022), darkMat, { edges: false });
      slot.position.set(-0.116, y, z);
      baseGroup.add(slot);
    });

    const ratingLabel = makeLabel('230 V~ · 63 A', 0.78, 0.15, { fg: '#161b26', bg: 'rgba(248,249,251,.94)', border: '#161b26', weight: 600 });
    ratingLabel.position.set(-0.062, -0.52, 0.58);
    ratingLabel.rotation.y = -Math.PI / 2;
    baseGroup.add(ratingLabel);

    /* ---------- live parts: lugs, hinge, blade, jaw, handle ---------- */
    const contactGroup = new THREE.Group();
    contactGroup.name = 'contacts';
    root.add(contactGroup);

    const terminalLug = (y, z) => {
      const block = part(new THREE.BoxGeometry(0.34, 0.26, 0.34), copperMat);
      block.position.set(-0.08, y, z);
      contactGroup.add(block);
      const clamp = part(new THREE.BoxGeometry(0.04, 0.22, 0.38), M.steel);
      clamp.position.set(-0.27, y, z);
      contactGroup.add(clamp);
      const screw = part(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 18).rotateZ(Math.PI / 2), M.steel);
      screw.position.set(-0.30, y, z);
      contactGroup.add(screw);
      const slot = part(new THREE.BoxGeometry(0.012, 0.10, 0.022), darkMat, { edges: false });
      slot.position.set(-0.335, y, z);
      contactGroup.add(slot);
    };
    terminalLug(-0.28, -0.12);              // line terminal
    terminalLug(1.40, 1.72);                // load terminal

    // copper bus from the line terminal to the hinge bracket
    addTube(contactGroup, [
      [-0.08, -0.18, -0.12], [-0.10, -0.10, -0.04], [-0.08, -0.05, 0.05],
    ], 0.05, copperMat, 24);

    // hinge bracket, pivot pin and cap
    const hingeBracket = part(new THREE.BoxGeometry(0.28, 0.22, 0.28), copperMat);
    hingeBracket.position.set(-0.08, HINGE_Y, HINGE_Z);
    contactGroup.add(hingeBracket);
    [-0.21, 0.05].forEach((x) => {
      const ear = part(new THREE.BoxGeometry(0.05, 0.24, 0.24), copperMat);
      ear.position.set(x, HINGE_Y, HINGE_Z);
      contactGroup.add(ear);
    });
    const pivotPin = part(new THREE.CylinderGeometry(0.06, 0.06, 0.44, 22).rotateZ(Math.PI / 2), M.dark);
    pivotPin.position.set(-0.08, HINGE_Y, HINGE_Z);
    contactGroup.add(pivotPin);
    const pivotCap = part(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 18).rotateZ(Math.PI / 2), M.alloy);
    pivotCap.position.set(-0.31, HINGE_Y, HINGE_Z);
    contactGroup.add(pivotCap);

    // fixed jaw contact (horquilla): two prongs with flared entry lips and a bridge
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, HINGE_Y, HINGE_Z);
    jawGroup.rotation.x = -BETA_C;
    contactGroup.add(jawGroup);
    [-1, 1].forEach((side) => {
      const prong = part(new THREE.BoxGeometry(0.24, 0.055, 0.44), copperMat);
      prong.position.set(-0.08, side * 0.09, 1.80);
      jawGroup.add(prong);
      const lip = part(new THREE.BoxGeometry(0.24, 0.055, 0.16), copperMat);
      lip.position.set(-0.08, side * 0.13, 1.55);
      lip.rotation.x = side * 0.45;
      jawGroup.add(lip);
    });
    const jawBridge = part(new THREE.BoxGeometry(0.26, 0.28, 0.08), copperMat);
    jawBridge.position.set(-0.08, 0, 2.03);
    jawGroup.add(jawBridge);

    // porcelain pedestal behind the jaw and a copper post up to the fork
    const jawPedestal = part(new THREE.BoxGeometry(0.30, 0.52, 0.46), porcelainMat);
    jawPedestal.position.set(0.12, 1.00, 1.42);
    contactGroup.add(jawPedestal);
    const jawPost = part(new THREE.BoxGeometry(0.18, 0.28, 0.18), copperMat);
    jawPost.position.set(-0.06, 1.14, 1.52);
    contactGroup.add(jawPost);
    addTube(contactGroup, [
      [-0.08, 1.24, 1.62], [-0.08, 1.31, 1.67], [-0.08, 1.38, 1.72],
    ], 0.05, copperMat, 20);

    // moving blade with its insulating handle
    const bladeGroup = new THREE.Group();
    bladeGroup.name = 'blade';
    bladeGroup.position.set(0, HINGE_Y, HINGE_Z);
    contactGroup.add(bladeGroup);

    const BLADE_PROFILE = [
      [0.02, -0.07], [1.82, -0.07], [1.98, -0.025], [1.98, 0.025],
      [1.82, 0.07], [0.02, 0.07],
    ];
    const bladeBar = part(prismZY(BLADE_PROFILE, 0.10), copperMat);
    bladeBar.position.x = -0.08;
    bladeGroup.add(bladeBar);
    const bladeHub = part(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 20).rotateZ(Math.PI / 2), copperMat);
    bladeHub.position.set(-0.08, 0, 0);
    bladeGroup.add(bladeHub);
    const bladeTip = part(new THREE.BoxGeometry(0.105, 0.06, 0.18), padMat);
    bladeTip.position.set(-0.08, 0, 1.86);
    bladeGroup.add(bladeTip);

    const handlePlate = part(new THREE.BoxGeometry(0.04, 0.18, 0.20), copperMat);
    handlePlate.position.set(-0.13, 0, HANDLE_Z);
    bladeGroup.add(handlePlate);
    const handleRod = part(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 14).rotateZ(Math.PI / 2), M.steel);
    handleRod.position.set(-0.27, 0, HANDLE_Z);
    bladeGroup.add(handleRod);
    const grip = part(new THREE.CylinderGeometry(0.12, 0.12, 0.36, 20).rotateZ(Math.PI / 2), gripMat);
    grip.position.set(-0.56, 0, HANDLE_Z);
    bladeGroup.add(grip);
    const gripBand = part(new THREE.CylinderGeometry(0.124, 0.124, 0.04, 20).rotateZ(Math.PI / 2), toon('#f8f9fb'), { edges: false });
    gripBand.position.set(-0.56, 0, HANDLE_Z);
    bladeGroup.add(gripBand);
    const gripCollar = part(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16).rotateZ(Math.PI / 2), M.alloy);
    gripCollar.position.set(-0.39, 0, HANDLE_Z);
    bladeGroup.add(gripCollar);

    /* ---------- arc effect (only when the blade parts under load) ---------- */
    const arcFx = new THREE.Group();
    root.add(arcFx);
    const ARC_N = 16;
    const ARC_DEFS = [
      { color: HUES.red, core: '#ff5a3c', amp: 0.10, seed: 1.3, radius: 0.020 },
      { color: '#f59e0b', core: '#ffb020', amp: 0.075, seed: 3.7, radius: 0.014 },
      { color: '#fff3c4', core: '#fff8e1', amp: 0.04, seed: 6.1, radius: 0.007 },
    ];
    const arcSegGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
    const arcLines = ARC_DEFS.map((d) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_N * 3), 3));
      const mat = new THREE.LineBasicMaterial({ color: d.color, transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.renderOrder = 4;
      arcFx.add(line);
      // Thick mesh segments keep the jagged arc readable in the full-scene view.
      const segs = [];
      for (let k = 0; k < ARC_N - 1; k++) {
        const segMat = new THREE.MeshBasicMaterial({ color: d.core, transparent: true, opacity: 0, depthWrite: false });
        const mesh = new THREE.Mesh(arcSegGeo, segMat);
        mesh.frustumCulled = false;
        mesh.renderOrder = 4;
        mesh.visible = false;
        arcFx.add(mesh);
        segs.push({ mesh, mat: segMat });
      }
      return { ...d, geo, mat, segs };
    });
    const arcFlashA = flash(1);
    const arcFlashB = flash(1);
    const arcFlashC = flash(1);
    [arcFlashA, arcFlashB, arcFlashC].forEach((s) => { s.material.opacity = 0; arcFx.add(s); });
    const ARC_F = new THREE.Vector3(ARC_X, HINGE_Y + ARC_F_R * Math.sin(BETA_C), HINGE_Z + ARC_F_R * Math.cos(BETA_C));

    /* ---------- bench power source (left) and resistive load with lamp (right) ---------- */
    const sideLabel = (parent, text, w, h, opt) => {
      const { x, y, z, fg = '#161b26', bg = null, border = null, weight = 600 } = opt;
      const l = makeLabel(text, w, h, { fg, bg, border, weight });
      l.position.set(x, y, z);
      l.rotation.y = -Math.PI / 2;
      parent.add(l);
      return l;
    };
    const makePost = (z) => {
      const post = part(new THREE.CylinderGeometry(0.055, 0.055, 0.20, 16), copperMat);
      post.position.set(0, BENCH_Y + 0.86 + 0.10, z);
      root.add(post);
      const nut = part(new THREE.CylinderGeometry(0.10, 0.10, 0.05, 16), M.steel);
      nut.position.set(0, BENCH_Y + 0.86 + 0.17, z);
      root.add(nut);
      return new THREE.Vector3(0, BENCH_Y + 0.86 + 0.20, z);
    };

    const SRC = { x: 0, y: -1.19, z: -2.78 };
    const srcBox = part(new THREE.BoxGeometry(1.05, 0.86, 0.78), M.dark);
    srcBox.position.set(SRC.x, SRC.y, SRC.z);
    root.add(srcBox);
    const srcPanel = part(new THREE.BoxGeometry(0.035, 0.64, 0.62), M.alloy);
    srcPanel.position.set(-0.53, SRC.y, SRC.z);
    root.add(srcPanel);
    sideLabel(root, 'FUENTE AC', 0.50, 0.15, { x: -0.552, y: SRC.y + 0.22, z: SRC.z, fg: '#161b26' });
    sideLabel(root, '230 V~ · 50 Hz', 0.56, 0.14, { x: -0.552, y: SRC.y - 0.15, z: SRC.z, fg: HUES.blue });
    {
      const pts = [];
      for (let k = 0; k <= 40; k++) {
        const t = k / 40;
        pts.push(new THREE.Vector3(-0.556, SRC.y + 0.035 + 0.055 * Math.sin(t * Math.PI * 4), SRC.z + (t - 0.5) * 0.46));
      }
      const sine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: HUES.blue }));
      root.add(sine);
    }
    makePost(SRC.z - 0.22);
    makePost(SRC.z + 0.22);

    const loadGroup = new THREE.Group();
    loadGroup.name = 'load';
    root.add(loadGroup);

    const LD = { x: 0, y: -1.19, z: 2.82 };
    const ldBack = part(new THREE.BoxGeometry(0.06, 0.86, 0.78), M.dark);
    ldBack.position.set(0.495, LD.y, LD.z);
    loadGroup.add(ldBack);
    [-0.40, 0.40].forEach((dy) => {
      const plate = part(new THREE.BoxGeometry(1.05, 0.06, 0.78), M.dark);
      plate.position.set(0, LD.y + dy, LD.z);
      loadGroup.add(plate);
    });
    [-0.36, 0.36].forEach((dz) => {
      const wall = part(new THREE.BoxGeometry(1.05, 0.86, 0.06), M.dark);
      wall.position.set(0, LD.y, LD.z + dz);
      loadGroup.add(wall);
    });
    // framed window on the cutaway face
    const ldTopBar = part(new THREE.BoxGeometry(0.05, 0.14, 0.78), M.alloy);
    ldTopBar.position.set(-0.505, -0.81, LD.z);
    loadGroup.add(ldTopBar);
    const ldBotBar = part(new THREE.BoxGeometry(0.05, 0.20, 0.78), M.alloy);
    ldBotBar.position.set(-0.505, -1.52, LD.z);
    loadGroup.add(ldBotBar);
    [-0.355, 0.355].forEach((dz) => {
      const jamb = part(new THREE.BoxGeometry(0.05, 0.60, 0.07), M.alloy);
      jamb.position.set(-0.505, -1.16, LD.z + dz);
      loadGroup.add(jamb);
    });
    sideLabel(loadGroup, 'CARGA R', 0.50, 0.10, { x: -0.533, y: -0.81, z: LD.z, fg: '#161b26' });
    sideLabel(loadGroup, '230 V~', 0.42, 0.11, { x: -0.533, y: -1.52, z: LD.z, fg: '#161b26' });

    const LOAD_Y = -1.15;
    const LOAD_X = -0.02;
    const loadCore = part(new THREE.CylinderGeometry(0.075, 0.075, 0.58, 20).rotateX(Math.PI / 2), porcelainMat);
    loadCore.position.set(LOAD_X, LOAD_Y, LD.z);
    loadGroup.add(loadCore);
    [-0.29, 0.29].forEach((dz) => {
      const collar = part(new THREE.CylinderGeometry(0.115, 0.115, 0.045, 18).rotateX(Math.PI / 2), porcelainMat);
      collar.position.set(LOAD_X, LOAD_Y, LD.z + dz);
      loadGroup.add(collar);
    });
    const loadCoil = part(kit.springGeometry(0.125, 8, 0.020), loadCoilMat, { edges: false });
    loadCoil.position.set(LOAD_X, LOAD_Y, LD.z - 0.28);
    loadCoil.rotation.x = Math.PI / 2;
    loadCoil.scale.y = 0.56;
    loadGroup.add(loadCoil);
    [-1, 1].forEach((side) => {
      addTube(loadGroup, [
        [LOAD_X, LOAD_Y, LD.z + side * 0.31],
        [LOAD_X - 0.10, LOAD_Y - 0.01, LD.z + side * 0.34],
        [LOAD_X - 0.14, -0.90, LD.z + side * 0.30],
        [LOAD_X - 0.10, -0.66, LD.z + side * 0.24],
        [0, -0.585, LD.z + side * 0.22],
      ], 0.026, copperMat, 34);
    });
    makePost(LD.z - 0.22);
    makePost(LD.z + 0.22);
    const loadGlow = flash(1.0);
    loadGlow.position.set(-0.16, LOAD_Y, LD.z);
    loadGlow.material.opacity = 0;
    loadGroup.add(loadGlow);

    // indicator lamp on top of the load block
    const lampBase = part(new THREE.CylinderGeometry(0.075, 0.09, 0.10, 16), darkMat);
    lampBase.position.set(0, -0.58, LD.z);
    loadGroup.add(lampBase);
    const lampBulb = part(new THREE.SphereGeometry(0.115, 18, 14), lampMat);
    lampBulb.position.set(0, -0.455, LD.z);
    loadGroup.add(lampBulb);
    const lampGlow = flash(1.0);
    lampGlow.position.set(-0.06, -0.455, LD.z);
    lampGlow.material.opacity = 0;
    loadGroup.add(lampGlow);

    /* ---------- wires and current streams ---------- */
    const wire = (pts, color, r = 0.035) => {
      root.add(part(new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 72, r, 8,
      ), toon(color), { edges: false }));
    };
    const livePts = [
      [0, -0.56, SRC.z + 0.22], [-0.12, -0.44, -2.52], [-0.24, -0.10, -2.28],
      [-0.32, 0.30, -1.95], [-0.34, 0.70, -1.50], [-0.32, 0.80, -1.15],
      [-0.26, 0.45, -0.95], [-0.18, 0.00, -0.75], [-0.12, -0.22, -0.40],
      [-0.08, -0.28, -0.16],
    ];
    const loadPts = [
      [-0.08, 1.40, 1.72], [-0.16, 1.46, 1.84], [-0.26, 1.40, 2.00],
      [-0.32, 1.10, 2.18], [-0.34, 0.65, 2.30], [-0.32, 0.20, 2.42],
      [-0.26, -0.15, 2.52], [-0.16, -0.40, 2.58], [-0.06, -0.53, 2.60],
      [0, -0.56, LD.z - 0.22],
    ];
    const neutralPts = [
      [0, -0.56, SRC.z - 0.22], [0.12, -0.66, -3.06], [0.48, -0.74, -3.08], [0.62, -1.20, -3.10],
      [0.62, -1.52, -2.96], [0.62, -1.56, -2.55], [0.62, -1.57, 0.10], [0.62, -1.56, 2.30],
      [0.62, -1.52, 2.76], [0.62, -1.20, 2.98], [0.50, -0.78, 3.08], [0.14, -0.64, 3.06],
      [0, -0.56, LD.z + 0.22],
    ];
    wire(livePts, HUES.red, 0.035);
    wire(loadPts, HUES.red, 0.035);
    wire(neutralPts, HUES.blue, 0.035);
    const liveStream = stream(livePts.map((p) => new THREE.Vector3(...p)), HUES.ochre, { count: 18, size: 5, parent: root });
    const loadStream = stream(loadPts.map((p) => new THREE.Vector3(...p)), HUES.ochre, { count: 18, size: 5, parent: root });
    const neutralStream = stream(neutralPts.map((p) => new THREE.Vector3(...p)), HUES.blue, { count: 22, size: 5, parent: root });

    let lastTheta = state.theta ?? 0;
    const cur = (s) => solve(mod(s.theta, CYCLE), s);
    const tmpTip = new THREE.Vector3();
    const arcUp = new THREE.Vector3(0, 1, 0);
    const arcA = new THREE.Vector3(), arcB = new THREE.Vector3(), arcDir = new THREE.Vector3();
    const framePoint = (v, beta, x, ly, lz) => {
      const c = Math.cos(beta), sn = Math.sin(beta);
      return v.set(x, HINGE_Y + ly * c + lz * sn, HINGE_Z - ly * sn + lz * c);
    };
    const tipOf = (v, beta) => framePoint(v, beta, ARC_X, 0, TIP_R);

    function updateArc(q, phi) {
      const end = tipOf(tmpTip, q.beta);
      const ang = phi * 0.18;
      const power = clamp01(q.arcPower);
      arcLines.forEach((ln) => {
        const pos = ln.geo.attributes.position;
        for (let k = 0; k < ARC_N; k++) {
          const t = k / (ARC_N - 1);
          const w = Math.sin(Math.PI * t);
          const amp = ln.amp * w * (0.45 + 0.55 * power) * (0.7 + 0.5 * q.arcStretch);
          const x = ARC_F.x + (end.x - ARC_F.x) * t + amp * 0.55 * Math.sin(t * 21 + ln.seed + ang);
          const y = ARC_F.y + (end.y - ARC_F.y) * t + amp * 0.6 * Math.sin(t * 17 + ln.seed * 1.7 - ang);
          const z = ARC_F.z + (end.z - ARC_F.z) * t + amp * 0.9 * Math.sin(t * 13 + ln.seed * 2.3 + ang * 0.5);
          pos.setXYZ(k, x, y, z);
        }
        pos.needsUpdate = true;
        ln.mat.opacity = 0.95 * power;
        const thick = ln.radius * (0.75 + 0.45 * power);
        for (let k = 0; k < ARC_N - 1; k++) {
          arcA.set(pos.getX(k), pos.getY(k), pos.getZ(k));
          arcB.set(pos.getX(k + 1), pos.getY(k + 1), pos.getZ(k + 1));
          arcDir.subVectors(arcB, arcA);
          const len = arcDir.length();
          const seg = ln.segs[k];
          seg.mesh.visible = true;
          seg.mesh.position.copy(arcA).addScaledVector(arcDir, 0.5);
          seg.mesh.quaternion.setFromUnitVectors(arcUp, arcDir.normalize());
          seg.mesh.scale.set(thick, len, thick);
          seg.mat.opacity = 0.95 * power;
        }
      });
      const mid = ARC_F.clone().lerp(end, 0.5);
      arcFlashA.position.copy(ARC_F);
      arcFlashA.scale.setScalar(0.34 + 0.26 * power);
      arcFlashA.material.opacity = 0.78 * power;
      arcFlashB.position.copy(end);
      arcFlashB.scale.setScalar(0.32 + 0.24 * power);
      arcFlashB.material.opacity = 0.74 * power;
      arcFlashC.position.copy(mid);
      arcFlashC.scale.setScalar(0.28 + 0.22 * power);
      arcFlashC.material.opacity = 0.70 * power;
    }

    function pose(theta, phi, s) {
      const q = cur(s);

      // blade and red handle turn about the hinge
      bladeGroup.rotation.x = -q.beta;
      gripMat.emissiveIntensity = 0.14 + (q.closed ? 0.14 : 0);

      // load coil and lamp glow with actual load current
      const glow = clamp01(q.actualI / I_MAX);
      loadCoilMat.emissiveIntensity = 0.05 + 2.4 * glow;
      loadCoilMat.color.set(glow > 0.03 ? '#e5a13a' : '#d39a63');
      loadGlow.material.opacity = 0.55 * glow;
      loadGlow.scale.setScalar(0.55 + 0.65 * glow);
      lampMat.emissiveIntensity = 0.05 + 2.6 * glow;
      lampMat.color.set(glow > 0.03 ? '#ffd76a' : '#f6e7b0');
      lampGlow.material.opacity = 0.72 * glow;
      lampGlow.scale.setScalar(0.5 + 0.7 * glow);

      // current dots advance with the driver, never with wall-clock time
      let d = mod(theta - lastTheta + CYCLE / 2, CYCLE) - CYCLE / 2;
      lastTheta = theta;
      const flow = q.actualI > 0.5;
      const adv = (d / CYCLE) * 2.6;
      liveStream.advance(adv);
      loadStream.advance(adv);
      neutralStream.advance(adv);
      [[liveStream], [loadStream], [neutralStream]].forEach(([st], i) => {
        st.points.visible = flow;
        st.mat.opacity = i === 2 ? 0.72 : 0.86;
      });

      // layer visibility
      baseGroup.visible = flags.base;
      contactGroup.visible = flags.cuchilla;
      loadGroup.visible = flags.carga;

      // arc
      const arcOn = flags.arco && flags.cuchilla && q.arcOn;
      arcFx.visible = arcOn;
      if (arcOn) updateArc(q, phi);
    }

    return {
      root,
      pose,
      setLayer(key, on) { flags[key] = on; },
      callouts: [
        { n: 1, name: 'Base de porcelana', at: (v) => v.set(-0.07, 1.50, -0.35) },
        { n: 2, name: 'Palanca de mando', at: (v, s) => framePoint(v, cur(s).beta, -0.72, 0, HANDLE_Z) },
        { n: 3, name: 'Cuchilla de cobre', at: (v, s) => framePoint(v, cur(s).beta, -0.14, 0, 0.95) },
        { n: 4, name: 'Contacto de horquilla', at: (v) => framePoint(v, BETA_C, -0.16, 0.12, 1.78) },
        { n: 5, name: 'Eje de bisagra', at: (v) => v.set(-0.33, HINGE_Y, HINGE_Z) },
        { n: 6, name: 'Tornillo de fijación', at: (v) => v.set(-0.12, 1.50, -0.48) },
        { n: 7, name: 'Borne de línea', at: (v) => v.set(-0.31, -0.28, -0.12) },
        { n: 8, name: 'Borne de carga', at: (v) => v.set(-0.31, 1.40, 1.72) },
        { n: 9, name: 'Tablero de montaje', at: (v) => v.set(0.33, 1.96, 1.96) },
        { n: 10, name: 'Fuente alterna 230 V', at: (v) => v.set(-0.57, -1.10, SRC.z) },
        { n: 11, name: 'Carga resistiva y lámpara', at: (v) => v.set(-0.57, -1.15, LD.z) },
        { n: 12, name: 'Arco de apertura', at: (v, s) => {
          const q = cur(s);
          const tip = tipOf(new THREE.Vector3(), q.beta);
          return q.arcOn ? v.set(ARC_X, (ARC_F.y + tip.y) / 2, (ARC_F.z + tip.z) / 2) : v.copy(ARC_F);
        } },
        { n: 13, name: 'Contacto de bisagra', at: (v) => v.set(-0.18, HINGE_Y, HINGE_Z) },
      ],
      readouts: [
        { label: 'Corriente de carga', value: ({ s }) => { const q = cur(s); return { text: `${q.actualI.toFixed(0)} A`, cls: q.actualI > 0.5 ? 'on' : '' }; } },
        { label: 'Tensión', value: () => ({ text: '230 V~', cls: '' }) },
        { label: 'Cuchilla', value: ({ s }) => { const q = cur(s); return { text: q.contact, cls: q.contact === 'cerrada' ? 'on' : q.contact === 'abierta' ? '' : 'hot' }; } },
        { label: 'Carga', value: ({ s }) => { const q = cur(s); return { text: q.loadOn ? 'encendida' : 'apagada', cls: q.loadOn ? 'on' : '' }; } },
        { label: 'Aviso', value: ({ s }) => {
          const q = cur(s);
          if (q.arcOn) return { text: '¡apertura con carga!', cls: 'hot' };
          if (q.openingUnderLoad) return { text: 'abriste con carga', cls: 'hot' };
          if (q.cleanBreak) return { text: 'corte limpio', cls: 'on' };
          return { text: '—', cls: '' };
        } },
      ],
    };
  },
};
