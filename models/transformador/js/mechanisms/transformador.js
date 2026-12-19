/* =========================================================================
   Mechanism: single-phase transformer, 230/12 V, 50 Hz, laminated core.
   The primary current sets up an alternating flux in the closed iron core.
   The same flux links the secondary, whose voltage follows the turns ratio.
   Driver variable theta = electrical degrees of one 50 Hz cycle.
   Everything is closed-form from theta plus the two sliders.
   ========================================================================= */
import { HUES, D2R, mod, clamp01 } from '../kit.js';

const CYCLE = 360;
const F_HZ = 50;
const OMEGA = 2 * Math.PI * F_HZ;         // 314.159 rad/s
const V_MAX = 240;                        // primary voltage range, V RMS
const V_NOM = 230;                        // rated primary voltage, V RMS
const N1 = 460;                           // primary turns
const N2_MIN = 12, N2_MAX = 48;           // secondary turns range
const A_CORE = 2.5e-3;                    // core cross-section, m2 (25 cm2)
const R_LOAD = 24;                        // lamp resistance, ohms
const I0_NOM = 0.10;                      // magnetising current at 230 V, A
const PLOT_MAX = 2.5;                     // plot half-range, mWb
const LAMP_MAX = (V_NOM * N2_MAX / N1) / R_LOAD;  // 1.0 A at 230 V, 48 turns

const voltsOf = (x) => V_MAX * x;
const turnsOf = (x) => N2_MIN + (N2_MAX - N2_MIN) * x;
const fluxPeak = (V1) => V1 * Math.SQRT2 / (N1 * OMEGA);   // Wb
const fluxText = (flux) => {
  const mWb = Math.abs(flux) * 1000;
  if (mWb < 0.005) return '0.00 mWb';
  return `${flux >= 0 ? '+' : '−'}${mWb.toFixed(2)} mWb`;
};

const solve = (phi, s) => {
  const V1 = voltsOf(s.input);
  const N2 = turnsOf(s.inputs?.turns ?? (24 - N2_MIN) / (N2_MAX - N2_MIN));
  const pk = fluxPeak(V1);
  const flux = pk * Math.sin(phi * D2R);
  const B = flux / A_CORE;
  const V2 = V1 * N2 / N1;
  const I2 = V2 / R_LOAD;
  const I0 = I0_NOM * V1 / V_NOM;
  const I1 = Math.hypot(I2 * N2 / N1, I0);
  return { V1, N2, pk, flux, B, V2, I2, I0, I1 };
};

const NO_FLUX = 'Sin tensión primaria no hay corriente magnetizante: el flujo es cero, las flechas desaparecen y el secundario no entrega tensión.';

// Six phase names stay put; the copy adapts when the primary voltage is zero.
const PHASE_TEXT = {
  0: (s) => {
    if (solve(mod(s.theta, CYCLE), s).V1 < 1) return NO_FLUX;
    return 'La tensión primaria está en su pico y el flujo pasa por cero. La corriente magnetizante crece y el flujo empieza a recorrer el núcleo en un sentido.';
  },
  1: (s) => {
    if (solve(mod(s.theta, CYCLE), s).V1 < 1) return NO_FLUX;
    return 'A 90° el flujo llega a su máximo positivo. La tensión inducida depende de la variación del flujo: en el pico la variación es nula y la fem vale cero.';
  },
  2: (s) => {
    if (solve(mod(s.theta, CYCLE), s).V1 < 1) return NO_FLUX;
    return 'El flujo baja hacia cero y la tensión primaria ya es negativa. La corriente empuja el núcleo hacia el sentido contrario.';
  },
  3: (s) => {
    if (solve(mod(s.theta, CYCLE), s).V1 < 1) return NO_FLUX;
    return 'El flujo cruza cero y crece en sentido inverso. Las flechas del núcleo se invierten y el secundario ve la misma variación con signo opuesto.';
  },
  4: (s) => {
    if (solve(mod(s.theta, CYCLE), s).V1 < 1) return NO_FLUX;
    return 'A 270° el flujo alcanza su máximo negativo. La tensión inducida vuelve a cero y el sentido del flujo es opuesto al del primer pico.';
  },
  5: (s) => {
    if (solve(mod(s.theta, CYCLE), s).V1 < 1) return NO_FLUX;
    return 'El flujo regresa a cero y completa el ciclo. A 50 Hz esto ocurre 50 veces por segundo: el flujo invierte su sentido 100 veces por segundo.';
  },
};

export default {
  id: 'transformador',
  meta: {
    pageTitle: 'Cómo funciona un transformador monofásico',
    fig: 'Fig. 13',
    caption: 'Transformador monofásico · 230/12 V · 50 Hz · núcleo laminado',
    title: 'Cómo un <em>transformador</em> cambia la tensión',
    lede: 'La corriente alterna del primario crea un flujo variable en el núcleo. El mismo flujo atraviesa el secundario y induce en él una tensión proporcional al número de espiras. A 50 Hz el flujo invierte su sentido cien veces por segundo.',
    titleBlock: { title: 'Transformador monofásico 230/12 V', dwg: 'TRF-1F' },
    alt: 'Modelo 3D interactivo de un transformador monofásico de 230/12 V y 50 Hz: núcleo laminado cerrado, devanado primario de 460 espiras, devanado secundario, fuente de corriente alterna, lámpara de carga y flechas del flujo magnético que cambian de sentido',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 20,
  bounds: () => [0, 60, 120, 180, 240, 300],
  phaseAt: (phi) => Math.min(5, Math.floor(mod(phi, CYCLE) / 60)),
  phases: [
    {
      name: 'Flujo creciente', nick: 'el flujo sube', list: 'Φ↑', short: 'CRECE', key: 'Flujo +',
      color: HUES.blue,
      text: PHASE_TEXT[0],
    },
    {
      name: 'Pico positivo', nick: 'Φ máximo', list: 'Φ+', short: 'PICO +', key: 'Pico +',
      color: HUES.ochre,
      text: PHASE_TEXT[1],
    },
    {
      name: 'Flujo decreciente', nick: 'el flujo baja', list: 'Φ↓', short: 'BAJA', key: 'Flujo ↓',
      color: HUES.blue,
      text: PHASE_TEXT[2],
    },
    {
      name: 'Flujo inverso', nick: 'el flujo se invierte', list: 'Φ↔', short: 'INVIERTE', key: 'Flujo −',
      color: HUES.red,
      text: PHASE_TEXT[3],
    },
    {
      name: 'Pico negativo', nick: 'Φ mínimo', list: 'Φ−', short: 'PICO −', key: 'Pico −',
      color: HUES.ochre,
      text: PHASE_TEXT[4],
    },
    {
      name: 'Retorno', nick: 'vuelta a cero', list: 'Φ0', short: 'RETORNA', key: 'Retorno',
      color: HUES.red,
      text: PHASE_TEXT[5],
    },
  ],
  instances: { count: 1, label: 'Transformador', short: 'Trafo', offset: [0] },
  driver: {
    inputLabel: 'Tensión primaria',
    inputHint: 'A 230 V el flujo pico es 2,25 mWb y el secundario entrega 12 V con 24 espiras. A 120 V el flujo y la tensión caen casi a la mitad.',
    input: V_NOM / V_MAX,
    target: () => 30,                    // one cycle every 2 s at 1x
    inputFormat: (x) => `${voltsOf(x).toFixed(0)} V`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  inputs: [
    {
      key: 'turns', label: 'Espiras del secundario', input: (24 - N2_MIN) / (N2_MAX - N2_MIN),
      format: (x) => `${Math.round(turnsOf(x))} espiras`,
      hint: 'El primario tiene 460 espiras. Con 24 espiras el secundario entrega 12 V a 230 V; con 48 entrega 24 V.',
    },
  ],
  speeds: [120, 30, 12, 4],
  speed: 30,
  gauge: {
    max: 2.5, red: 2.25, minor: 0.1, major: 0.5, label: 'FLUJO MAGNÉTICO · mWb', unit: 'mWb',
    tick: (v) => v.toFixed(1),
    value: (s) => Math.abs(solve(mod(s.theta, CYCLE), s).flux) * 1000,
    readout: (v) => v.toFixed(2),
  },
  plot: {
    label: 'Flujo frente al ángulo',
    draw(ctx, W, H, state, { INK_HEX, PAPER_HEX }) {
      const padL = 66, padB = 52, padT = 18, padR = 18;
      const pw = W - padL - padR, ph = H - padB - padT;
      const X = (a) => padL + pw * clamp01(a / CYCLE);
      const Y = (f) => padT + ph * (1 - (f + PLOT_MAX) / (2 * PLOT_MAX));
      const q = solve(mod(state.theta, CYCLE), state);
      const pk = q.pk * 1000;              // mWb

      // half-cycle shading: blue for positive flux, red for negative flux
      ctx.fillStyle = 'rgba(47,125,225,.07)';
      ctx.fillRect(X(0), padT, X(180) - X(0), ph);
      ctx.fillStyle = 'rgba(229,72,47,.07)';
      ctx.fillRect(X(180), padT, X(360) - X(180), ph);

      // grid
      ctx.strokeStyle = 'rgba(22,27,38,.14)';
      ctx.lineWidth = 1;
      for (const fv of [-2, -1, 0, 1, 2]) {
        ctx.beginPath(); ctx.moveTo(padL, Y(fv)); ctx.lineTo(W - padR, Y(fv)); ctx.stroke();
      }
      for (const av of [90, 180, 270]) {
        ctx.beginPath(); ctx.moveTo(X(av), padT); ctx.lineTo(X(av), H - padB); ctx.stroke();
      }

      // axes
      ctx.strokeStyle = 'rgba(22,27,38,.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB);
      ctx.stroke();

      // zero line
      ctx.strokeStyle = 'rgba(22,27,38,.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(padL, Y(0)); ctx.lineTo(W - padR, Y(0)); ctx.stroke();

      // ticks and labels
      ctx.fillStyle = 'rgba(22,27,38,.62)';
      ctx.font = '500 19px Geist Mono';
      ctx.textAlign = 'right';
      for (const fv of [-2, -1, 0, 1, 2]) ctx.fillText(String(fv), padL - 8, Y(fv) + 6);
      ctx.textAlign = 'center';
      for (const [av, txt] of [[0, '0'], [90, '90'], [180, '180'], [270, '270'], [360, '360']]) ctx.fillText(txt, X(av), H - padB + 21);
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.fillText('ángulo eléctrico · °', padL + pw / 2, H - 9);
      ctx.save();
      ctx.translate(18, padT + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText('flujo · mWb', 0, 0);
      ctx.restore();

      // flux curve
      ctx.strokeStyle = HUES.blue;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const N = 144;
      for (let k = 0; k <= N; k++) {
        const av = CYCLE * k / N;
        const x = X(av), y = Y(pk * Math.sin(av * D2R));
        k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // operating point
      const px = X(mod(state.theta, CYCLE)), py = Y(q.flux * 1000);
      ctx.fillStyle = PAPER_HEX;
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK_HEX;
      ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();

      // operating point annotation
      const txt = fluxText(q.flux);
      ctx.font = '500 19px Geist Mono';
      const tw = ctx.measureText(txt).width;
      const placeLeft = px + 14 + tw > W - padR;
      ctx.textAlign = placeLeft ? 'right' : 'left';
      const tx = placeLeft ? px - 12 : px + 12;
      let ty = py - 16;
      if (ty < padT + 16) ty = py + 27;
      if (ty > H - padB - 8) ty = py - 14;
      ctx.fillStyle = INK_HEX;
      ctx.fillText(txt, tx, ty);
    },
  },
  chart: {
    label: 'Ciclo alterno · 6 fases',
    note: 'Arrastra para recorrer un ciclo de 50 Hz. El flujo cambia de sentido cada semiciclo; la tensión inducida es máxima cuando el flujo cruza cero y vale cero en los picos.',
    markers: [
      { at: 90, kind: 'spark' },
      { at: 180, kind: 'tick' },
      { at: 270, kind: 'spark' },
    ],
  },
  layers: [
    { key: 'nucleo', label: 'Núcleo', on: true },
    { key: 'primario', label: 'Primario', on: true },
    { key: 'secundario', label: 'Secundario', on: true },
    { key: 'flujo', label: 'Flujo', on: true },
  ],
  view: {
    target: [0, -0.02, 0.15], dir: [1.5, 2.0, 10],
    radius: 3.7, radiusFigure: 3.5, radiusCompact: 3.9,
    minDist: 2.5, maxDist: 30,
    box: [[-4.1, -2.0, -0.6], [2.6, 1.9, 1.35]],
  },
  compactCallouts: [1, 3, 5, 6, 8, 10],

  build(kit, { state }) {
    const { THREE, part, toon, M, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      nucleo: state.layers?.nucleo !== false,
      primario: state.layers?.primario !== false,
      secundario: state.layers?.secundario !== false,
      flujo: state.layers?.flujo !== false,
    };

    /* ---------- palette and key positions ---------- */
    const CORE_W = 3.0, CORE_H = 3.0, LIMB = 0.55;
    const CORE_Z = 0.15;
    const coreMat = toon('#b8c3d0');
    const coreMat2 = toon('#ccd6e1');
    const copperMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.05 });
    const copperDark = toon('#b77f4d');
    const redMat = toon(HUES.red);
    const blueMat = toon(HUES.blue);
    const bulbMat = toon('#f6e3b8', {
      transparent: true, opacity: 0.52, depthWrite: false,
      emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.1,
    });
    const filamentMat = toon('#d98e04', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.2 });

    /* ---------- bench ---------- */
    const base = part(new THREE.BoxGeometry(6.8, 0.20, 2.6), M.dark);
    base.position.set(-0.20, -1.76, 0.15);
    root.add(base);
    const baseTop = part(new THREE.BoxGeometry(6.9, 0.08, 2.7), M.alloy);
    baseTop.position.set(-0.20, -1.62, 0.15);
    root.add(baseTop);
    [-0.9, 0.9].forEach((x) => {
      const foot = part(new THREE.BoxGeometry(0.70, 0.10, 0.70), M.alloy);
      foot.position.set(x, -1.54, CORE_Z);
      root.add(foot);
    });

    /* ---------- laminated closed core (nucleo) ---------- */
    const coreGroup = new THREE.Group();
    coreGroup.position.z = CORE_Z;
    root.add(coreGroup);
    const FRAMES = 7, FRAME_T = 0.050, FRAME_GAP = 0.080;
    for (let k = 0; k < FRAMES; k++) {
      const frame = new THREE.Group();
      frame.position.z = (k - (FRAMES - 1) / 2) * FRAME_GAP;
      coreGroup.add(frame);
      const slab = (w, h, x, y, mat) => {
        const b = part(new THREE.BoxGeometry(w, h, FRAME_T), mat);
        b.position.set(x, y, 0);
        frame.add(b);
      };
      slab(LIMB, CORE_H - 2 * LIMB, -1.225, 0, k % 2 ? coreMat : coreMat2);
      slab(LIMB, CORE_H - 2 * LIMB, 1.225, 0, k % 2 ? coreMat : coreMat2);
      slab(CORE_W, LIMB, 0, 1.225, k % 2 ? coreMat2 : coreMat);
      slab(CORE_W, LIMB, 0, -1.225, k % 2 ? coreMat2 : coreMat);
    }

    /* ---------- primary winding on the left limb ---------- */
    const primaryGroup = new THREE.Group();
    primaryGroup.position.set(-1.225, 0, CORE_Z);
    root.add(primaryGroup);
    primaryGroup.add(part(new THREE.CylinderGeometry(0.52, 0.52, 1.45, 32, 1, true), copperMat, { edges: false }));
    for (let k = 0; k < 12; k++) {
      const ring = part(new THREE.TorusGeometry(0.525, 0.028, 8, 36).rotateX(Math.PI / 2), copperDark, { edges: false });
      ring.position.y = -0.62 + k * (1.24 / 11);
      primaryGroup.add(ring);
    }
    [-0.725, 0.725].forEach((y) => {
      const rim = part(new THREE.TorusGeometry(0.545, 0.038, 8, 40).rotateX(Math.PI / 2), copperDark);
      rim.position.y = y;
      primaryGroup.add(rim);
    });
    [-0.16, 0.16].forEach((x) => {
      const post = part(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12), redMat);
      post.position.set(x, 0.80, 0);
      primaryGroup.add(post);
    });

    /* ---------- secondary winding on the right limb ---------- */
    const secondaryGroup = new THREE.Group();
    secondaryGroup.position.set(1.225, -0.25, CORE_Z);
    root.add(secondaryGroup);
    secondaryGroup.add(part(new THREE.CylinderGeometry(0.47, 0.47, 0.80, 32, 1, true), copperMat, { edges: false }));
    for (let k = 0; k < 6; k++) {
      const ring = part(new THREE.TorusGeometry(0.475, 0.028, 8, 36).rotateX(Math.PI / 2), copperDark, { edges: false });
      ring.position.y = -0.35 + k * 0.14;
      secondaryGroup.add(ring);
    }
    [-0.40, 0.40].forEach((y) => {
      const rim = part(new THREE.TorusGeometry(0.495, 0.038, 8, 40).rotateX(Math.PI / 2), copperDark);
      rim.position.y = y;
      secondaryGroup.add(rim);
    });
    [-0.16, 0.16].forEach((x) => {
      const post = part(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12), blueMat);
      post.position.set(x, 0.48, 0);
      secondaryGroup.add(post);
    });

    /* ---------- AC source box (always visible) ---------- */
    const boxX = -2.55, boxY = -1.22, boxZ = 0.45;
    const box = part(new THREE.BoxGeometry(0.95, 0.72, 0.62), M.dark);
    box.position.set(boxX, boxY, boxZ);
    root.add(box);
    const panel = part(new THREE.BoxGeometry(0.80, 0.55, 0.03), M.alloy);
    panel.position.set(boxX, boxY, boxZ + 0.32);
    root.add(panel);
    const sinePts = [];
    for (let k = 0; k <= 40; k++) {
      const u = k / 40;
      sinePts.push(new THREE.Vector3(boxX - 0.30 + 0.60 * u, boxY + 0.13 * Math.sin(u * Math.PI * 2), boxZ + 0.345));
    }
    const sine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(sinePts), new THREE.LineBasicMaterial({ color: HUES.blue }));
    root.add(sine);
    [-0.20, 0.20].forEach((dx) => {
      const post = part(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M.copper);
      post.position.set(boxX + dx, boxY + 0.42, boxZ);
      root.add(post);
    });

    /* ---------- load lamp (always visible) ---------- */
    const lampX = 2.55, lampZ = 0.45;
    const lampBase = part(new THREE.CylinderGeometry(0.26, 0.28, 0.12, 24), M.dark);
    lampBase.position.set(lampX, -1.52, lampZ);
    root.add(lampBase);
    const stem = part(new THREE.CylinderGeometry(0.09, 0.09, 0.38, 16), M.alloy);
    stem.position.set(lampX, -1.27, lampZ);
    root.add(stem);
    const bulb = part(new THREE.SphereGeometry(0.22, 24, 18), bulbMat, { edges: false });
    bulb.position.set(lampX, -0.94, lampZ);
    root.add(bulb);
    const filament = part(new THREE.TorusGeometry(0.065, 0.012, 6, 20), filamentMat, { edges: false });
    filament.position.set(lampX, -0.94, lampZ + 0.02);
    root.add(filament);
    [-0.15, 0.15].forEach((dx) => {
      const post = part(new THREE.CylinderGeometry(0.04, 0.04, 0.10, 12), M.copper);
      post.position.set(lampX + dx, -1.40, lampZ);
      root.add(post);
    });

    /* ---------- wires ---------- */
    const wire = (pts, color, r = 0.025) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      root.add(part(new THREE.TubeGeometry(curve, 32, r, 8), toon(color), { edges: false }));
    };
    wire([
      [boxX - 0.20, boxY + 0.46, boxZ + 0.05], [-2.42, -0.30, 0.55], [-1.95, 0.35, 0.60],
      [-1.52, 0.72, 0.42], [-1.385, 0.86, 0.22],
    ], HUES.red);
    wire([
      [boxX + 0.20, boxY + 0.46, boxZ + 0.05], [-2.08, -0.25, 0.62], [-1.62, 0.38, 0.66],
      [-1.18, 0.72, 0.42], [-1.065, 0.86, 0.22],
    ], HUES.blue);
    wire([
      [1.065, 0.31, 0.22], [1.48, 0.12, 0.52], [2.05, -0.55, 0.64], [2.40, -1.34, 0.48],
    ], HUES.blue);
    wire([
      [1.385, 0.31, 0.22], [1.82, 0.08, 0.52], [2.30, -0.60, 0.64], [2.70, -1.34, 0.48],
    ], HUES.red);

    /* ---------- alternating flux arrows (flujo) ---------- */
    const fluxGroup = new THREE.Group();
    fluxGroup.position.z = CORE_Z + 0.30;
    root.add(fluxGroup);
    const fluxMat = toon(HUES.blue, {
      emissive: new THREE.Color(HUES.blue), emissiveIntensity: 0.35,
      transparent: true, opacity: 1,
    });
    const UP = new THREE.Vector3(0, 1, 0);
    const ARROWS = [
      { p: [-0.72, 1.225], d: [1, 0] },
      { p: [-0.24, 1.225], d: [1, 0] },
      { p: [0.24, 1.225], d: [1, 0] },
      { p: [0.72, 1.225], d: [1, 0] },
      { p: [1.225, 0.55], d: [0, -1] },
      { p: [0.72, -1.225], d: [-1, 0] },
      { p: [0.24, -1.225], d: [-1, 0] },
      { p: [-0.24, -1.225], d: [-1, 0] },
      { p: [-0.72, -1.225], d: [-1, 0] },
      { p: [-1.225, 0.84], d: [0, 1] },
    ];
    const arrows = ARROWS.map((a) => {
      const g = new THREE.Group();
      g.position.set(a.p[0], a.p[1], 0);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.26, 8), fluxMat);
      shaft.position.y = -0.06;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 10), fluxMat);
      head.position.y = 0.15;
      g.add(shaft, head);
      fluxGroup.add(g);
      return { g, d: a.d };
    });

    /* ---------- pose: closed-form from theta ---------- */
    function pose(theta) {
      const phi = mod(theta, CYCLE);
      const q = solve(phi, state);
      const fNorm = q.pk > 0 ? clamp01(Math.abs(q.flux) / q.pk) : 0;
      const sign = q.flux >= 0 ? 1 : -1;

      fluxGroup.visible = flags.flujo && fNorm > 0.035;
      if (fluxGroup.visible) {
        const hue = sign > 0 ? HUES.blue : HUES.red;
        fluxMat.color.set(hue);
        fluxMat.emissive.set(hue);
        fluxMat.opacity = 0.35 + 0.65 * fNorm;
        const dir = new THREE.Vector3();
        arrows.forEach((a) => {
          dir.set(a.d[0] * sign, a.d[1] * sign, 0).normalize();
          a.g.quaternion.setFromUnitVectors(UP, dir);
        });
      }

      const glow = clamp01(q.I2 / LAMP_MAX);
      bulbMat.emissiveIntensity = 0.10 + 1.55 * glow;
      bulbMat.opacity = 0.50 + 0.30 * glow;
      filamentMat.emissiveIntensity = 0.20 + 2.20 * glow;
      copperMat.emissiveIntensity = 0.05 + 0.30 * clamp01(q.I1 / 0.16);

      coreGroup.visible = flags.nucleo;
      primaryGroup.visible = flags.primario;
      secondaryGroup.visible = flags.secundario;
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        flags[key] = on;
      },
      callouts: [
        { n: 1, name: 'Núcleo laminado', at: (v) => v.set(-0.55, 1.225, CORE_Z + 0.31) },
        { n: 2, name: 'Culata superior', at: (v) => v.set(0.55, 1.225, CORE_Z + 0.31) },
        { n: 3, name: 'Devanado primario', at: (v) => v.set(-1.225, 0.35, CORE_Z + 0.55) },
        { n: 4, name: 'Terminales primario', at: (v) => v.set(-1.385, 0.90, CORE_Z + 0.18) },
        { n: 5, name: 'Fuente CA 230 V', at: (v) => v.set(boxX, boxY + 0.10, boxZ + 0.36) },
        { n: 6, name: 'Flujo magnético alterno', at: (v) => v.set(0.05, 1.225, CORE_Z + 0.34) },
        { n: 7, name: 'Culata inferior', at: (v) => v.set(0.55, -1.225, CORE_Z + 0.31) },
        { n: 8, name: 'Devanado secundario', at: (v) => v.set(1.225, -0.22, CORE_Z + 0.52) },
        { n: 9, name: 'Terminales del secundario', at: (v) => v.set(1.385, 0.26, CORE_Z + 0.18) },
        { n: 10, name: 'Lámpara de carga', at: (v) => v.set(lampX, -0.94, lampZ + 0.30) },
        { n: 11, name: 'Circuito magnético', at: (v) => v.set(-0.55, -1.225, CORE_Z + 0.31) },
        { n: 12, name: 'Sentido del flujo', at: (v) => v.set(-1.225, 0.84, CORE_Z + 0.32) },
      ],
      readouts: [
        { label: 'Tensión primaria', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).V1.toFixed(0)} V` },
        { label: 'Corriente primaria', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).I1.toFixed(2)} A` },
        { label: 'Tensión secundaria', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).V2.toFixed(1)} V` },
        { label: 'Corriente secundaria', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).I2.toFixed(2)} A` },
        { label: 'Flujo magnético', value: ({ s }) => fluxText(solve(mod(s.theta, CYCLE), s).flux) },
      ],
    };
  },
};
