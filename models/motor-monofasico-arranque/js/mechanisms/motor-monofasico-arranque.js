/* =========================================================================
   Mechanism: single-phase, 2-pole, 120 V, 50 Hz induction motor with a
   capacitor-start winding and a centrifugal switch.
   Driver variable theta = electrical degrees of the supply.
   Two honest operating conditions, selected by the reader:
     start  - rotor stopped, switch closed, main + auxiliary windings conduct;
     run    - switch open, only the main winding conducts; the stator field
              pulsates and is shown as two counter-rotating components.
   No acceleration is animated: at 50 Hz it lasts less than a second.
   Everything else is closed-form from theta. No wall-clock time in pose().
   ========================================================================= */
import { HUES, D2R } from '../kit.js';

// ---------- machine constants ----------
const SLIP_BASE = 0.03;                  // 3% slip at 120 V in run mode
const V_BASE = 120;
const AUX_GAIN = 0.82;                   // auxiliary winding MMF relative to main
const R_STATOR = 2.0, ST_TUBE = 0.26;
const R_CORE = 1.24, ROTOR_LEN = 0.86;
const R_BAR = 1.28, BAR_R = 0.055, BARS = 12;
const COIL_TUBE = 0.16, AUX_TUBE = 0.14, COIL_ARC = 104 * D2R;
const MAIN_ANG = 0, AUX_ANG = 90;        // mechanical = electrical (2 poles)
const BETA = Array.from({ length: BARS }, (_, k) => (k / BARS) * Math.PI * 2);
const K_FIELD = 1.7;                     // scene units per unit of field strength
const INK = 0x161b26;

const voltageOf = (x) => 110 + 20 * x;
const slipOf = (x) => SLIP_BASE * (V_BASE / voltageOf(x)) ** 2;
const startFieldMag = (phi) => Math.hypot(Math.cos(phi * D2R), AUX_GAIN * Math.sin(phi * D2R));
const startFieldAng = (phi) => Math.atan2(AUX_GAIN * Math.sin(phi * D2R), Math.cos(phi * D2R));

// Switch modes; keep the action buttons in step on every layout copy.
function setMode(s, mode) {
  s.mech.mode = mode;
  document.querySelectorAll('.act').forEach((b) => {
    const on = (b.textContent.trim() === 'Arranque') === (mode === 'start');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

// Torque-speed curves for the Arranque chart, relative to rated torque (1.0).
// Fan load: torque proportional to speed squared, 1.0 at the 2910 rpm rated point.
const INK_HEX = '#161b26';
const N_RATED = 2910;
const T_LOAD = (n) => (n / N_RATED) ** 2;
const T_CAP = [[0, 1.8], [400, 2.02], [800, 2.2], [1200, 2.3], [1600, 2.24], [2000, 2.06], [2250, 1.8]];
const T_MAIN = [[2250, 1.3], [2500, 1.45], [2700, 1.42], [2850, 1.15], [2910, 1.0], [2970, 0.5], [3000, 0]];
const LOAD_PTS = [0, 300, 600, 900, 1200, 1500, 1800, 2100, 2400, 2700, 2910, 3000].map((n) => [n, T_LOAD(n)]);

export default {
  id: 'motor-monofasico-arranque',
  meta: {
    pageTitle: 'Cómo funciona un motor monofásico con condensador de arranque',
    fig: 'Fig. 06',
    caption: 'Motor monofásico · 120 V · 50 Hz · 2 polos · arranque por condensador',
    title: 'Cómo un <em>condensador de arranque</em> vence la parada',
    lede: 'En marcha solo queda una bobina y su campo pulsa. Para arrancar, una bobina auxiliar y un condensador crean un campo que gira. Cuando el rotor alcanza el 75 % de la velocidad, los contrapesos abren el interruptor y la auxiliar se desconecta.',
    titleBlock: { title: 'Motor monofásico cap-start', dwg: 'MONO-CAP-120' },
    alt: 'Modelo 3D interactivo de un motor monofásico de 120 V y 50 Hz con condensador de arranque, interruptor centrífugo, contrapesos, bobina principal y rotor de jaula',
    layout: 'sheet',
  },
  cycle: 360,
  start: 20,
  phases: [
    {
      name: 'Pico de la principal', nick: 'pico P', list: 'P', short: 'P PICO', key: 'Principal',
      color: HUES.red,
      text: 'La corriente de la bobina principal llega a su máximo positivo y su campo apunta al eje de la bobina, a 0°. En arranque, la auxiliar empieza a subir y el condensador ya está en el circuito.',
    },
    {
      name: 'Pico de la auxiliar', nick: 'pico aux', list: 'Aux', short: 'AUX PICO', key: 'Auxiliar',
      color: HUES.blue,
      text: 'A 90° eléctricos la auxiliar está en su máximo. El condensador adelanta su corriente 90° respecto a la principal. Con las dos bobinas a 90°, el campo resultante gira y el motor puede arrancar desde parado.',
    },
    {
      name: 'Cruce al polo opuesto', nick: 'cruce', list: 'P→Aux', short: 'CRUCE', key: 'Relevo',
      color: HUES.ochre,
      text: 'Entre 120° y 180° la principal ya es negativa y crece hacia su pico mientras la auxiliar baja. En marcha, el campo pulsante se anula cuando la corriente de la principal cruza por cero: a 90° y a 270°. El rotor sigue girando por inercia y por el campo directo.',
    },
    {
      name: 'Pico negativo de la principal', nick: 'pico P−', list: 'P−', short: 'P NEG', key: 'Principal −',
      color: HUES.red,
      text: 'A 180° la principal está en su pico negativo y el campo del estator apunta al polo opuesto. En marcha el rotor va un 3 % por detrás del campo directo: ese deslizamiento induce corriente en la jaula y mantiene el par.',
    },
    {
      name: 'Pico negativo de la auxiliar', nick: 'pico aux−', list: 'Aux−', short: 'AUX NEG', key: 'Auxiliar −',
      color: HUES.blue,
      text: 'A 270° la auxiliar llega a su pico negativo. En arranque, el campo giratorio tira del rotor desde parado. En marcha la auxiliar está desconectada: el interruptor centrífugo ya abrió y el condensador queda fuera del circuito.',
    },
    {
      name: 'Vuelta completa', nick: 'vuelta', list: '360°', short: 'VUELTA', key: 'Vuelta',
      color: HUES.ochre,
      text: 'El campo completa la vuelta. A unos 2250 rpm (75 % de la velocidad síncrona) los contrapesos vencen el resorte, abren el interruptor y dejan el motor solo con la bobina principal. Por eso el condensador solo trabaja durante el arranque.',
    },
  ],
  instances: { count: 1, label: 'Motor', short: 'Motor', offset: [0] },
  driver: {
    inputLabel: 'Tensión de red',
    inputHint: 'A 120 V el rotor gira a 2910 rpm en marcha. Si la tensión baja, el deslizamiento crece. El campo sigue a 3000 rpm porque la frecuencia es fija de 50 Hz.',
    input: 0.5,
    start: 3000,
    target: () => 3000,                    // synchronous speed in rpm (2 poles, 50 Hz)
    inputFormat: (x) => `${Math.round(voltageOf(x))} V`,
    inertia: 1.2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  speeds: [1200, 300, 120, 40],
  speed: 300,
  gauge: {
    max: 3600, red: 3400, minor: 100, major: 600, label: 'ROTOR · RPM', unit: 'rpm',
    value: (s) => (s.mech.mode === 'start' ? 0 : s.rate * (1 - slipOf(s.input))),
    readout: (v) => Math.round(v),
  },
  plot: {
    label: 'Campo del estator frente al ángulo', x: (phi) => phi / 360,
    y: (phi, s) => (s.mech.mode === 'start' ? startFieldMag(phi) : Math.abs(Math.cos(phi * D2R))),
    yUnit: 'campo', xTicks: ['0°', 'ángulo eléctrico', '360°'], yMin: 1.1,
  },
  // Shown instead of the field plot while the switch is closed (Arranque mode).
  plot2: {
    when: (s) => s.mech.mode === 'start',
    label: 'Par frente a velocidad · arranque',
    xMax: 3000, xTicks: [0, 750, 1500, 2250, 3000], xUnit: 'rpm',
    yMax: 2.4, yTicks: [0, 0.6, 1.2, 1.8, 2.4], yUnit: 'par',
    bands: [{ from: 0, to: 2250, color: 'rgba(47,125,225,.06)' }],
    curves: [
      { points: T_CAP, color: HUES.blue, width: 3.4 },
      { points: T_MAIN, color: HUES.grey, width: 3.2, dash: [8, 6] },
      { points: LOAD_PTS, color: INK_HEX, width: 1.8 },
    ],
    transition: { x: 2250, from: 1.8, to: 1.3 },
    markers: [
      { x: 0, y: 1.8, color: HUES.blue, textColor: HUES.blue, label: 'arranque', dx: 10, dy: 24 },
      { x: 2250, y: 1.8, color: HUES.blue, open: true },
      { x: 2250, y: 1.3, color: HUES.grey, label: 'abre 2250', dx: -10, dy: -12, align: 'right' },
      { x: 2910, y: 1.0, color: INK_HEX, label: 'equilibrio 2910', dx: -112, dy: 4, align: 'right', leader: true },
    ],
    legend: [
      { label: 'Condensador', color: HUES.blue },
      { label: 'Principal', color: HUES.grey, dash: true },
      { label: 'Ventilador', color: INK_HEX },
    ],
    note: 'Curva aproximada de doble campo giratorio. Ventilador: par ∝ n². Sin animación.',
  },
  chart: {
    label: 'Vuelta eléctrica completa',
    note: 'Arrastra para recorrer una vuelta. Las marcas caen en los picos de la corriente principal (0° y 180°) y de la auxiliar (90° y 270°).',
    markers: [{ at: 0, kind: 'tick' }, { at: 90, kind: 'tick' }, { at: 180, kind: 'tick' }, { at: 270, kind: 'tick' }],
  },
  layers: [
    { key: 'field', label: 'Campos', on: true },
    { key: 'currents', label: 'Corriente en barras', on: true },
  ],
  actions: [
    { label: 'Arranque', run: (s) => setMode(s, 'start') },
    { label: 'Marcha', run: (s) => setMode(s, 'run') },
  ],
  view: {
    target: [0, 0.15, 0.1], dir: [2.6, 2.0, 10],
    radius: 3.6, radiusFigure: 3.25, radiusCompact: 4.1,
    minDist: 4, maxDist: 30,
    box: [[-2.72, -2.95, -0.62], [2.7, 3.32, 1.0]],
  },
  compactCallouts: [2, 3, 4, 5, 6, 11, 13],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, markLine, xCyl, ghostLine, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);
    state.mech.mode = 'run';
    setMode(state, 'run');

    /* ---------- housing, feet, stator core ---------- */
    const housing = ghost(new THREE.CylinderGeometry(2.58, 2.58, 0.95, 56).rotateX(Math.PI / 2));
    root.add(housing);
    [-1.35, 1.35].forEach((x) => {
      const foot = part(new THREE.BoxGeometry(0.52, 0.26, 1.3), M.dark);
      foot.position.set(x, -2.68, 0);
      root.add(foot);
    });
    const core = part(new THREE.TorusGeometry(R_STATOR, ST_TUBE, 16, 96), M.steel);
    root.add(core);

    /* ---------- main and auxiliary windings ---------- */
    const white = new THREE.Color('#ffffff');
    const mainBase = new THREE.Color(HUES.red);
    const auxBase = new THREE.Color(HUES.blue);
    const mainMat = toon(HUES.red);
    const auxMat = toon(HUES.blue);
    const coilSides = (deg, tube, mat) => {
      [0, 180].forEach((off) => {
        const side = part(new THREE.TorusGeometry(R_STATOR, tube, 12, 30, COIL_ARC), mat);
        side.position.z = 0.40;
        side.rotation.z = (deg + off) * D2R - COIL_ARC / 2;
        root.add(side);
      });
    };
    coilSides(MAIN_ANG, COIL_TUBE, mainMat);
    coilSides(AUX_ANG, AUX_TUBE, auxMat);

    /* ---------- squirrel-cage rotor ---------- */
    const rotor = new THREE.Group();
    root.add(rotor);
    const rotorCore = part(new THREE.CylinderGeometry(R_CORE, R_CORE, ROTOR_LEN, 56).rotateX(Math.PI / 2), M.dark);
    rotor.add(rotorCore);
    const barBase = new THREE.Color(M.copper.color.getHex());
    const hot = new THREE.Color(HUES.red), cold = new THREE.Color(HUES.blue);
    const barMats = BETA.map((a) => {
      const mat = toon(M.copper.color.getHex());
      const bar = part(new THREE.CylinderGeometry(BAR_R, BAR_R, ROTOR_LEN + 0.04, 12).rotateX(Math.PI / 2), mat, { edges: false });
      bar.position.set(Math.cos(a) * R_BAR, Math.sin(a) * R_BAR, 0);
      rotor.add(bar);
      return mat;
    });
    [0.40, -0.40].forEach((z) => {
      const ring = part(new THREE.TorusGeometry(R_BAR, 0.065, 10, 72), M.copper);
      ring.position.z = z;
      rotor.add(ring);
    });
    const shaft = part(new THREE.CylinderGeometry(0.11, 0.11, 1.7, 20).rotateX(Math.PI / 2), M.steel);
    shaft.position.z = 0.1;
    rotor.add(shaft);
    const mark = markLine(0.62, 0.02);
    mark.position.z = ROTOR_LEN / 2 + 0.012;
    rotor.add(mark);

    /* ---------- centrifugal flyweights on the shaft ---------- */
    const collar = part(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 24).rotateX(Math.PI / 2), M.steel);
    collar.position.z = 0.56;
    rotor.add(collar);
    const makeWeight = (sign) => {
      const arm = new THREE.Group();
      arm.position.set(0, sign * 0.16, 0.56);
      const stem = part(new THREE.BoxGeometry(0.08, 0.28, 0.06).translate(0, sign * 0.14, 0), M.steel, { edges: false });
      const weight = part(new THREE.BoxGeometry(0.16, 0.12, 0.14), M.dark, { edges: false });
      weight.position.y = sign * 0.3;
      arm.add(stem, weight);
      rotor.add(arm);
      return arm;
    };
    const weightTop = makeWeight(1), weightBottom = makeWeight(-1);

    /* ---------- start capacitor ---------- */
    const cap = new THREE.Group();
    cap.position.set(-1.3, 2.94, 0.02);
    cap.rotation.z = 0.05;
    root.add(cap);
    cap.add(part(xCyl(0.33, 1.25, 36), toon(HUES.ochre)));
    [-0.63, 0.63].forEach((x) => {
      const end = part(xCyl(0.345, 0.06, 36), M.alloy);
      end.position.x = x;
      cap.add(end);
    });
    [-0.24, 0.24].forEach((x) => {
      const pin = part(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10), M.steel);
      pin.position.set(x, -0.36, 0);
      cap.add(pin);
    });

    /* ---------- centrifugal switch (fixed detail, driven by the shaft) ---------- */
    const switchGroup = new THREE.Group();
    switchGroup.position.set(1.62, 1.62, 0.52);
    switchGroup.rotation.z = Math.PI / 4;
    root.add(switchGroup);
    switchGroup.add(part(new THREE.BoxGeometry(0.4, 0.26, 0.14), M.dark));
    const padFixed = part(new THREE.BoxGeometry(0.11, 0.08, 0.08), M.steel, { edges: false });
    padFixed.position.set(-0.13, 0, 0.1);
    switchGroup.add(padFixed);
    const lever = new THREE.Group();
    lever.position.set(0.18, 0, 0.1);
    switchGroup.add(lever);
    lever.add(part(new THREE.BoxGeometry(0.28, 0.05, 0.05).translate(-0.14, 0, 0), M.steel, { edges: false }));
    const padMoving = part(new THREE.BoxGeometry(0.11, 0.08, 0.08), M.steel, { edges: false });
    padMoving.position.x = -0.29;
    lever.add(padMoving);
    const linkPts = [new THREE.Vector3(1.38, 1.38, 0.53), new THREE.Vector3(0.82, 0.82, 0.55), new THREE.Vector3(0.3, 0.3, 0.56)];
    const link = new THREE.Line(new THREE.BufferGeometry().setFromPoints(linkPts), ghostLine);
    link.computeLineDistances();
    root.add(link);

    const wireStart = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.78, 1.78, 0.58), new THREE.Vector3(1.3, 2.5, 0.42),
      new THREE.Vector3(0.3, 2.8, 0.3), new THREE.Vector3(-0.65, 2.82, 0.18),
    ]);
    root.add(part(new THREE.TubeGeometry(wireStart, 34, 0.032, 8), toon(HUES.blue), { edges: false }));
    const wireCap = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.55, 2.6, 0.12), new THREE.Vector3(-1.15, 2.2, 0.28),
      new THREE.Vector3(-0.62, 1.98, 0.42), new THREE.Vector3(-0.1, 1.86, 0.48),
    ]);
    root.add(part(new THREE.TubeGeometry(wireCap, 28, 0.032, 8), toon(HUES.blue), { edges: false }));

    /* ---------- terminal block and supply cable ---------- */
    const terminal = part(new THREE.BoxGeometry(0.55, 0.34, 0.34), M.dark);
    terminal.position.set(-1.55, -2.45, 0.32);
    terminal.rotation.z = 0.2;
    root.add(terminal);
    [[0.09, toon(0x2a3140)], [-0.09, toon(HUES.grey)]].forEach(([dy, mat]) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.72, -2.45 + dy, 0.32),
        new THREE.Vector3(-2.15, -2.66 + dy, 0.2),
        new THREE.Vector3(-2.58, -2.86 + dy, 0.06),
      ]);
      root.add(part(new THREE.TubeGeometry(curve, 20, 0.045, 8), mat, { edges: false }));
    });

    /* ---------- field arrows ---------- */
    const unitArrow = (mat, shaftR = 0.038, coneR = 0.13) => {
      const g = new THREE.Group();
      g.add(part(new THREE.CylinderGeometry(shaftR, shaftR, 0.74, 10).rotateZ(-Math.PI / 2).translate(0.37, 0, 0), mat, { edges: false, outline: false }));
      g.add(part(new THREE.ConeGeometry(coneR, 0.26, 16).rotateZ(-Math.PI / 2).translate(0.87, 0, 0), mat, { edges: false, outline: false }));
      return g;
    };
    const arrowMain = unitArrow(toon(HUES.red));
    arrowMain.position.z = 0.74;
    const arrowAux = unitArrow(toon(HUES.blue));
    arrowAux.position.z = 0.80;
    const arrowFwd = unitArrow(toon(HUES.ochre));
    arrowFwd.position.z = 0.74;
    const arrowBack = unitArrow(toon(HUES.grey, { transparent: true, opacity: 0.55 }));
    arrowBack.position.z = 0.78;
    const arrowRes = unitArrow(toon(INK), 0.048, 0.16);
    arrowRes.position.z = 0.88;
    [arrowMain, arrowAux, arrowFwd, arrowBack, arrowRes].forEach((a) => root.add(a));

    /* ---------- nameplate ---------- */
    const plate = part(new THREE.BoxGeometry(0.95, 0.36, 0.05), M.alloy);
    plate.position.set(1.55, -1.85, 0.5);
    plate.rotation.z = -0.85;
    root.add(plate);

    let showField = state.layers?.field !== false;
    let showCurrents = state.layers?.currents !== false;

    /* ---------- pose: closed-form from theta ---------- */
    function pose(theta) {
      const th = theta * D2R;
      const running = state.mech.mode !== 'start';
      const slip = running ? slipOf(state.input) : 1;
      const im = Math.cos(th);
      const ia = AUX_GAIN * Math.sin(th);

      // main winding always conducts; auxiliary only while the switch is closed
      mainMat.color.copy(white).lerp(mainBase, 0.20 + 0.80 * Math.abs(im));
      auxMat.color.copy(white).lerp(auxBase, running ? 0.16 : 0.20 + 0.80 * Math.abs(ia));

      // start mode: the two winding fields add up to a rotating field
      // run mode: the main winding field (red) pulsates = forward (ochre) + backward (grey)
      arrowMain.visible = showField;
      arrowAux.visible = showField && !running;
      arrowFwd.visible = arrowBack.visible = showField && running;
      arrowRes.visible = showField && !running;

      if (!running) {
        arrowMain.rotation.z = im >= 0 ? 0 : Math.PI;
        arrowMain.scale.x = Math.max(0.001, K_FIELD * Math.abs(im));
        arrowAux.rotation.z = ia >= 0 ? Math.PI / 2 : -Math.PI / 2;
        arrowAux.scale.x = Math.max(0.001, K_FIELD * Math.abs(ia));
        const ang = startFieldAng(theta), mag = startFieldMag(theta);
        arrowRes.rotation.z = ang;
        arrowRes.scale.x = Math.max(0.001, K_FIELD * mag);
      } else {
        const half = 0.5 * K_FIELD;
        arrowMain.rotation.z = im >= 0 ? 0 : Math.PI;
        arrowMain.scale.x = Math.max(0.001, K_FIELD * Math.abs(im));
        arrowFwd.rotation.z = th;
        arrowFwd.scale.x = half;
        arrowBack.rotation.z = -th;
        arrowBack.scale.x = half;
      }

      // rotor: stopped during start, (1 - slip) * theta in run mode
      rotor.rotation.z = running ? (1 - slip) * th : 0;

      // flyweights flare when the shaft spins; switch lever opens in run mode
      const flare = running ? 0.7 : 0.12;
      weightTop.rotation.x = flare;
      weightBottom.rotation.x = -flare;
      lever.rotation.z = running ? 0.55 : 0;

      // induced bar current at slip frequency (50 Hz while the rotor is stopped)
      for (let k = 0; k < BARS; k++) {
        const mat = barMats[k];
        mat.color.copy(barBase);
        if (showCurrents) {
          const i = Math.cos(BETA[k] - slip * th);
          if (i > 0) mat.color.lerp(hot, 0.6 * i);
          else mat.color.lerp(cold, 0.6 * -i);
        }
      }
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'field') showField = on;
        if (key === 'currents') showCurrents = on;
      },
      callouts: [
        { n: 1, name: 'Núcleo del estator', at: (v) => v.set(1.64, -1.15, 0.3) },
        { n: 2, name: 'Bobina principal (roja)', at: (v) => v.set(1.86, 0.55, 0.5) },
        { n: 3, name: 'Bobina auxiliar (azul)', at: (v) => v.set(0.55, 1.86, 0.5) },
        { n: 4, name: 'Condensador de arranque', at: (v) => v.set(-1.3, 3.28, 0.05) },
        { n: 5, name: 'Interruptor centrífugo', at: (v) => v.set(1.62, 1.62, 0.62) },
        {
          n: 6, name: 'Campo resultante', at: (v, s) => {
            if (s.mech.mode === 'start') {
              const a = startFieldAng(s.theta), m = startFieldMag(s.theta) * K_FIELD;
              v.set(Math.cos(a) * m, Math.sin(a) * m, 0.88);
            } else {
              const im = Math.cos(s.theta * D2R), m = Math.abs(im) * K_FIELD;
              v.set(im >= 0 ? m : -m, 0, 0.74);
            }
          },
        },
        { n: 7, name: 'Contrapesos centrífugos', at: (v) => v.set(0, 0.42, 0.62) },
        { n: 8, name: 'Anillo de jaula', at: (v) => v.set(0.98, -0.82, 0.42) },
        { n: 9, name: 'Barra del rotor', at: (v) => v.set(-1.2, -0.44, 0.35) },
        { n: 10, name: 'Eje', at: (v) => v.set(0.08, 0, 0.78) },
        { n: 11, name: 'Bornes 120 V · 50 Hz', at: (v) => v.set(-1.55, -2.45, 0.52) },
        { n: 12, name: 'Carcasa', at: (v) => v.set(-2.23, 1.29, 0.2) },
        { n: 13, name: 'Placa 120 V · 50 Hz', at: (v) => v.set(1.55, -1.85, 0.53) },
      ],
      readouts: [
        { label: 'Red', value: ({ s }) => `${Math.round(voltageOf(s.input))} V · 50 Hz` },
        {
          label: 'Modo', value: ({ s }) => (s.mech.mode === 'start'
            ? { text: 'Arranque · cerrado', cls: 'hot' }
            : { text: 'Marcha · abierto', cls: 'on' }),
        },
        {
          label: 'Rotor', value: ({ s }) => (s.mech.mode === 'start'
            ? { text: '0 rpm · parado', cls: 'hot' }
            : { text: `${Math.round(s.rate * (1 - slipOf(s.input)))} rpm`, cls: 'on' }),
        },
        {
          label: 'Deslizamiento', value: ({ s }) => {
            if (s.mech.mode === 'start') return '100% · 50 Hz';
            const sl = slipOf(s.input);
            return `${(sl * 100).toFixed(1)}% · ${(50 * sl).toFixed(1)} Hz`;
          },
        },
      ],
    };
  },
};
