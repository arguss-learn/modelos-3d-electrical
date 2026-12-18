/* =========================================================================
   Mechanism: three-phase permanent-magnet linear synchronous motor.
   Track magnets alternate N/S every 30 mm (pole pitch). The carriage carries
   three phase coils A, B, C. One electrical cycle (360°) advances the field
   60 mm, so synchronous speed is v = 2 * 30 mm * f.
   Driver variable theta = electrical degrees, unbounded.
   Shuttle: 4 electrical cycles from the left stop to the right stop, then
   4 cycles back. At each end the controller reverses the phase sequence.
   ========================================================================= */
import { HUES, D2R, mod } from '../kit.js';

const HALF = 1440;                       // electrical degrees per stroke (4 cycles)
const PERIOD = HALF * 2;                 // full out-and-back trip
const XMAX = 2.4;                        // carriage stroke each side, scene units
const PITCH_MM = 30;                     // pole pitch in mm
const UNIT_M = 0.1;                      // 1 scene unit = 0.1 m
const F_MIN = 10, F_MAX = 60;
const I_PEAK = 6.0;                      // nominal phase current, amps
const SECTOR = 60;

const legOf = (theta) => {
  const u = mod(theta, PERIOD);
  const forward = u < HALF;
  const lambda = forward ? u : u - HALF;
  return { u, forward, lambda };
};
const moverX = (theta) => {
  const { forward, lambda } = legOf(theta);
  return forward ? -XMAX + (2 * XMAX * lambda) / HALF : XMAX - (2 * XMAX * lambda) / HALF;
};
const psiAt = (theta) => {
  const { forward, lambda } = legOf(theta);
  return forward ? lambda : -lambda;
};
const freqOf = (x) => F_MIN + (F_MAX - F_MIN) * x;
const speedOf = (hz) => 2 * (PITCH_MM / 1000) * hz;
const phaseCurrents = (psi) => [0, 1, 2].map((k) => I_PEAK * Math.cos((psi - 30 - 120 * k) * D2R));
const PHASE_HEX = [HUES.red, HUES.ochre, HUES.blue];   // A red, B ochre, C blue
const pulse = (p) => Math.floor(mod(p, 360) / SECTOR) % 6;

export default {
  id: 'motor-lineal',
  meta: {
    pageTitle: 'Cómo funciona un motor lineal síncrono trifásico',
    fig: 'Fig. 09',
    caption: 'Motor lineal síncrono · 220 V · trifásico · 50 Hz',
    title: 'Cómo un <em>campo viajero</em> empuja un motor lineal',
    lede: 'Tres bobinas en el carro, alimentadas con corriente trifásica, crean un campo que se desliza por el riel. Los imanes N/S del riel se enganchan a ese campo y el carro avanza en sincronía, 60 mm por ciclo eléctrico.',
    titleBlock: { title: 'Motor lineal síncrono', dwg: 'LIN-3P-220' },
    alt: 'Modelo 3D interactivo de un motor lineal síncrono trifásico de 220 V, con riel de imanes N y S alternados, carro con tres bobinas, campo viajero y topes de fin de carrera',
    layout: 'sheet',
  },
  cycle: 360,
  start: 30,
  phases: [
    {
      name: 'A al máximo positivo', nick: 'fase A +', list: 'A+', short: 'A+', key: 'A+', color: HUES.red,
      text: 'La corriente de A llega a su máximo positivo; B y C son negativas. El campo viajero del carro se alinea con los imanes del riel y lo arrastra a 60 mm por ciclo eléctrico.',
    },
    {
      name: 'C al máximo negativo', nick: 'fase C −', list: 'C−', short: 'C−', key: 'C−', color: HUES.blue,
      text: 'C llega a su máximo negativo y A y B quedan positivas. El campo viajero avanza 10 mm sobre el riel y el carro, enganchado a los imanes, lo sigue sin deslizarse.',
    },
    {
      name: 'B al máximo positivo', nick: 'fase B +', list: 'B+', short: 'B+', key: 'B+', color: HUES.ochre,
      text: 'B alcanza su máximo positivo mientras A y C son negativas. Cada 60° eléctricos el campo recorre un sexto de ciclo, 10 mm, y el carro avanza con él.',
    },
    {
      name: 'A al máximo negativo', nick: 'fase A −', list: 'A−', short: 'A−', key: 'A−', color: HUES.red,
      text: 'La corriente de A se invierte y llega a su máximo negativo; B y C son positivas. En la ida o en el retorno el par se mantiene, porque los imanes siguen al campo viajero.',
    },
    {
      name: 'C al máximo positivo', nick: 'fase C +', list: 'C+', short: 'C+', key: 'C+', color: HUES.blue,
      text: 'C alcanza su máximo positivo y A y B son negativas. El campo viajero ya recorrió dos tercios del ciclo eléctrico y el carro sigue sincronizado con los imanes.',
    },
    {
      name: 'B al máximo negativo', nick: 'fase B −', list: 'B−', short: 'B−', key: 'B−', color: HUES.ochre,
      text: 'B llega a su máximo negativo. Al completar 360° eléctricos el campo recorrió 60 mm y la secuencia vuelve a A+. En cada extremo el controlador invierte las fases y el carro retorna.',
    },
  ],
  instances: { count: 1, label: 'Motor lineal', short: 'Carro', offset: [0] },
  driver: {
    inputLabel: 'Frecuencia',
    inputHint: 'La velocidad síncrona es v = 2τ·f. Con τ = 30 mm, 50 Hz dan 3,0 m/s y 60 Hz llegan a 3,6 m/s. El controlador invierte la secuencia en cada extremo.',
    input: (50 - F_MIN) / (F_MAX - F_MIN),
    target: (x) => freqOf(x),
    inputFormat: (x) => `${Math.round(freqOf(x))} Hz`,
    inertia: 1.4,
    degPerSec: (hz) => hz * 360,
  },
  speeds: [600, 300, 120, 40],
  speed: 300,
  gauge: {
    max: 3.6, red: 3.0, minor: 0.2, major: 0.6, label: 'VELOCIDAD · m/s', unit: 'm/s',
    value: (s) => speedOf(s.rate),
    readout: (v) => v.toFixed(1),
    tick: (v) => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : v.toFixed(1)),
  },
  plot: {
    label: 'Posición del carro en el recorrido', period: PERIOD, single: true, color: HUES.red,
    x: (phi) => phi / PERIOD, y: (phi) => (moverX(phi) + XMAX) * 10, yUnit: 'cm', yMin: 50,
    xTicks: ['0°', 'ida y retorno', '2880°'],
  },
  chart: {
    label: 'Secuencia trifásica de 60°',
    note: 'Arrastra para recorrer un ciclo eléctrico. En la ida la secuencia es A+, C−, B+, A−, C+, B−. Al invertir el controlador en cada extremo, el campo viajero cambia de sentido y el carro retorna.',
    markers: [
      { at: 0, kind: 'tick' }, { at: 60, kind: 'tick' }, { at: 120, kind: 'tick' },
      { at: 180, kind: 'tick' }, { at: 240, kind: 'tick' }, { at: 300, kind: 'tick' },
    ],
  },
  layers: [
    { key: 'carro', label: 'Carro', on: true },
    { key: 'bobinas', label: 'Bobinas', on: true },
    { key: 'campo', label: 'Campo', on: true },
    { key: 'imanes', label: 'Imanes', on: true },
  ],
  view: {
    target: [0.12, -0.28, 0.0], dir: [1.7, 3.4, 9],
    radius: 4.35, radiusFigure: 3.6, radiusCompact: 4.8,
    minDist: 6, maxDist: 40,
    box: [[-4.4, -1.25, -0.95], [4.65, 0.95, 1.0]],
  },
  compactCallouts: [1, 2, 3, 4, 6, 10, 11],

  phaseAt(phi, state) {
    const { forward, lambda } = legOf(state.theta);
    if (!forward && lambda < 1e-9) return 5;        // reversal point stays on B−
    const psi = forward ? lambda : -lambda;
    return pulse(psi);
  },
  chartReverse(state) {
    return !legOf(state.theta).forward;
  },
  phaseDelta(s, state) {
    const { forward, lambda } = legOf(state.theta);
    const pos = mod(lambda, 360);
    const q = (forward ? s : 5 - s) * SECTOR + 0.6;
    const raw = q - pos;
    let best = null;
    for (const d of [raw, raw + 360, raw - 360]) {
      if (lambda + d >= 0 && lambda + d < HALF - 1) {
        if (best == null || Math.abs(d) < Math.abs(best)) best = d;
      }
    }
    return best;
  },

  build(kit, { state }) {
    const { THREE, part, toon, M, stream, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      carro: state.layers?.carro !== false,
      bobinas: state.layers?.bobinas !== false,
      campo: state.layers?.campo !== false,
      imanes: state.layers?.imanes !== false,
    };

    /* ---------- base, guide rails and end stops ---------- */
    const base = part(new THREE.BoxGeometry(8.9, 0.26, 1.7), M.steel);
    base.position.set(0.15, -1.05, 0);
    root.add(base);

    [-0.72, 0.72].forEach((z) => {
      const rail = part(new THREE.BoxGeometry(8.3, 0.10, 0.14), M.dark);
      rail.position.set(0, -0.84, z);
      root.add(rail);
    });

    const bumperMat = toon(HUES.ochre);
    [-1, 1].forEach((end) => {
      [-0.86, 0.86].forEach((z) => {
        const post = part(new THREE.BoxGeometry(0.16, 0.55, 0.18), M.dark);
        post.position.set(end * 3.24, -0.645, z);
        root.add(post);
        const pad = part(new THREE.BoxGeometry(0.08, 0.26, 0.18), bumperMat);
        pad.position.set(end * 3.12, -0.44, z);
        root.add(pad);
      });
    });

    /* ---------- alternating N/S magnet row ---------- */
    const magnets = new THREE.Group();
    root.add(magnets);
    const magnetN = toon('#d9452f');
    const magnetS = toon('#2f6fd0');
    const magGeo = new THREE.BoxGeometry(0.24, 0.18, 1.06);
    const letterGeo = new THREE.PlaneGeometry(0.19, 0.14);
    const letterMat = (ch) => {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 48;
      const x = cv.getContext('2d');
      x.fillStyle = '#ffffff';
      x.font = '700 38px Geist, Arial, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(ch, 32, 26);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    };
    const labelN = letterMat('N');
    const labelS = letterMat('S');
    for (let k = -13; k <= 13; k++) {
      const north = mod(k, 2) === 0;
      const mag = part(magGeo, north ? magnetN : magnetS, { edges: 20, outline: false });
      mag.position.set(k * 0.30, -0.83, 0);
      magnets.add(mag);
      const letter = new THREE.Mesh(letterGeo, north ? labelN : labelS);
      letter.position.set(k * 0.30, -0.83, 0.532);
      magnets.add(letter);
    }

    /* ---------- supply terminal box at the right end ---------- */
    const supply = new THREE.Group();
    root.add(supply);
    const box = part(new THREE.BoxGeometry(0.46, 0.30, 0.40), M.dark);
    box.position.set(4.30, -0.77, -0.34);
    supply.add(box);
    const terminalGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.03, 14).rotateX(Math.PI / 2);
    PHASE_HEX.forEach((hex, k) => {
      const dot = new THREE.Mesh(terminalGeo, new THREE.MeshBasicMaterial({ color: hex }));
      dot.position.set(4.19 + k * 0.11, -0.72, -0.125);
      supply.add(dot);
    });

    /* ---------- carriage: beam, legs, direction arrow ---------- */
    const mover = new THREE.Group();
    root.add(mover);
    const carriage = new THREE.Group();
    mover.add(carriage);
    const beam = part(new THREE.BoxGeometry(1.30, 0.20, 1.90), M.steel);
    beam.position.set(0, -0.06, 0);
    carriage.add(beam);
    const topPlate = part(new THREE.BoxGeometry(1.06, 0.035, 1.2), M.alloy);
    topPlate.position.set(0, 0.058, 0.05);
    carriage.add(topPlate);
    [-0.86, 0.86].forEach((z) => {
      const leg = part(new THREE.BoxGeometry(1.30, 0.70, 0.14), M.dark);
      leg.position.set(0, -0.44, z);
      carriage.add(leg);
    });

    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.36, -0.05); arrowShape.lineTo(0.04, -0.05); arrowShape.lineTo(0.04, -0.15);
    arrowShape.lineTo(0.36, 0); arrowShape.lineTo(0.04, 0.15); arrowShape.lineTo(0.04, 0.05);
    arrowShape.lineTo(-0.36, 0.05); arrowShape.closePath();
    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    arrowGeo.rotateX(-Math.PI / 2);
    const dirArrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: HUES.red, side: THREE.DoubleSide }));
    dirArrow.position.set(0.05, 0.08, 0.0);
    carriage.add(dirArrow);

    /* ---------- three phase coils with cores and current dots ---------- */
    const coilGeo = new THREE.TorusGeometry(0.20, 0.06, 12, 36);
    const coreGeo = new THREE.BoxGeometry(0.15, 0.33, 0.32);
    const coilMats = PHASE_HEX.map((hex) => {
      const m = toon(hex);
      m.emissive = new THREE.Color(hex);
      m.emissiveIntensity = 0;
      return m;
    });
    const coilGroups = [];
    const flows = [];
    const lastFlow = [0, 1, 2].map((k) => Math.sin((psiAt(state.theta ?? 0) - (30 + 120 * k)) * D2R));
    [-0.30, 0, 0.30].forEach((cx, k) => {
      const g = new THREE.Group();
      mover.add(g);
      const core = part(coreGeo, M.dark);
      core.position.set(cx, -0.41, 0.02);
      g.add(core);
      const coil = part(coilGeo, coilMats[k], { edges: 0 });
      coil.position.set(cx, -0.41, 0.05);
      coil.scale.set(0.60, 1.0, 1.9);
      g.add(coil);
      const pts = [];
      for (let j = 0; j <= 28; j++) {
        const a = (j / 28) * Math.PI * 2;
        pts.push(new THREE.Vector3(cx + Math.cos(a) * 0.125, -0.41 + Math.sin(a) * 0.225, 0.19));
      }
      const flow = stream(pts, PHASE_HEX[k], { count: 6, size: 5, parent: g });
      coilGroups.push(g);
      flows.push(flow);
    });

    /* ---------- field arrows under each coil ---------- */
    const fieldArrows = [];
    const arrowShaft = new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10);
    const arrowHead = new THREE.ConeGeometry(0.07, 0.13, 14);
    arrowHead.rotateZ(Math.PI);                       // point down, towards the magnets
    [-0.30, 0, 0.30].forEach((cx, k) => {
      const mat = new THREE.MeshBasicMaterial({ color: PHASE_HEX[k], transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(arrowShaft, mat);
      shaft.position.y = -0.055;
      const head = new THREE.Mesh(arrowHead, mat);
      head.position.y = -0.165;
      g.add(shaft, head);
      g.position.set(cx, -0.52, 0.58);
      g.visible = false;
      mover.add(g);
      fieldArrows.push({ g, mat });
    });

    /* ---------- cable carrier from carriage to supply box ---------- */
    const CHAIN = 14;
    const chain = [];
    const chainGeo = new THREE.BoxGeometry(0.17, 0.08, 0.14);
    for (let i = 0; i < CHAIN; i++) {
      const link = part(chainGeo, M.dark, { edges: 20, outline: false });
      root.add(link);
      chain.push(link);
    }
    const anchorA = new THREE.Vector3(4.30, -0.60, -0.34);
    const anchorB = new THREE.Vector3();
    const ctrl = new THREE.Vector3();
    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), tan = new THREE.Vector3();

    function placeChain(mx) {
      anchorB.set(mx, 0.10, -0.56);
      const span = Math.abs(anchorA.x - anchorB.x);
      const arch = 0.52 + 0.085 * span;
      ctrl.set((anchorA.x + anchorB.x) / 2, (anchorA.y + anchorB.y) / 2 + arch, -0.44);
      for (let i = 0; i < CHAIN; i++) {
        const t = (i + 0.5) / CHAIN;
        const it = 1 - t;
        pA.copy(anchorA).multiplyScalar(it * it).addScaledVector(ctrl, 2 * it * t).addScaledVector(anchorB, t * t);
        tan.copy(ctrl).sub(anchorA).multiplyScalar(2 * it).addScaledVector(pB.copy(anchorB).sub(ctrl), 2 * t);
        const link = chain[i];
        link.position.copy(pA);
        link.rotation.z = Math.atan2(tan.y, tan.x);
      }
    }

    function pose(theta) {
      const { forward, lambda } = legOf(theta);
      const mx = forward ? -XMAX + (2 * XMAX * lambda) / HALF : XMAX - (2 * XMAX * lambda) / HALF;
      mover.position.x = mx;
      dirArrow.rotation.y = forward ? 0 : Math.PI;

      const psi = forward ? lambda : -lambda;
      const currents = phaseCurrents(psi);

      for (let k = 0; k < 3; k++) {
        const mag = Math.abs(currents[k]) / I_PEAK;
        coilMats[k].emissiveIntensity = 0.8 * mag;
        const f = Math.sin((psi - (30 + 120 * k)) * D2R);
        flows[k].advance((f - lastFlow[k]) * 0.55);
        lastFlow[k] = f;
        flows[k].mat.opacity = 0.3 + 0.65 * mag;

        const a = fieldArrows[k];
        a.mat.opacity = flags.campo ? 0.28 + 0.7 * mag : 0;
        a.g.visible = flags.campo;
        a.g.rotation.z = currents[k] < 0 ? Math.PI : 0;
        a.g.scale.setScalar(0.75 + 0.3 * mag);
      }
      carriage.visible = flags.carro;
      for (const c of chain) c.visible = flags.carro;
      for (const g of coilGroups) g.visible = flags.bobinas;
      magnets.visible = flags.imanes;
      placeChain(mx);
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'carro') flags.carro = on;
        if (key === 'bobinas') flags.bobinas = on;
        if (key === 'campo') flags.campo = on;
        if (key === 'imanes') flags.imanes = on;
      },
      callouts: [
        { n: 1, name: 'Riel y base', at: (v) => v.set(-4.05, -1.0, 0.86) },
        { n: 2, name: 'Imán N', at: (v) => v.set(-3.6, -0.83, 0.55) },
        { n: 3, name: 'Imán S', at: (v) => v.set(3.3, -0.83, 0.55) },
        { n: 4, name: 'Carro', at: (v, s) => v.set(moverX(s.theta) + 0.38, 0.03, 0.88) },
        { n: 5, name: 'Bobina A', at: (v, s) => v.set(moverX(s.theta) - 0.30, -0.41, 0.20) },
        { n: 6, name: 'Bobina B', at: (v, s) => v.set(moverX(s.theta), -0.41, 0.20) },
        { n: 7, name: 'Bobina C', at: (v, s) => v.set(moverX(s.theta) + 0.30, -0.41, 0.20) },
        { n: 8, name: 'Entrehierro', at: (v, s) => v.set(moverX(s.theta) + 0.48, -0.70, 0.45) },
        { n: 9, name: 'Guías', at: (v) => v.set(2.0, -0.79, 0.72) },
        { n: 10, name: 'Topes', at: (v) => v.set(3.12, -0.44, 0.95) },
        { n: 11, name: 'Alimentación', at: (v) => v.set(4.30, -0.70, -0.13) },
      ],
      readouts: [
        { label: 'Frecuencia', value: ({ s }) => `${s.rate.toFixed(1)} Hz` },
        { label: 'Velocidad', value: ({ s }) => `${speedOf(s.rate).toFixed(2)} m/s` },
        {
          label: 'Posición',
          value: ({ s }) => {
            const { forward } = legOf(s.theta);
            const cm = (moverX(s.theta) + XMAX) * (UNIT_M * 100);
            return `${cm.toFixed(1)} cm · ${forward ? 'ida' : 'retorno'}`;
          },
        },
        {
          label: 'Corrientes A/B/C',
          value: ({ s }) => phaseCurrents(psiAt(s.theta)).map((i) => `${i >= 0 ? '+' : '−'}${Math.abs(i).toFixed(1)}`).join(' / ') + ' A',
        },
      ],
    };
  },
};
