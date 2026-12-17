/* =========================================================================
   Mechanism: brushless DC (BLDC) hub motor of an electric bicycle.
   Six-step (trapezoidal) commutation with three Hall sensors.
   Driver variable theta = electrical degrees of the rotor (one cycle = 360).
   Two pole pairs (4 poles): one electrical turn = half a mechanical turn.
   Rotor magnet axis sits at theta + 30 electrical degrees, so every 60-degree
   step has the stator field leading the rotor by 60 to 120 degrees.
   Everything is closed-form from theta. No wall-clock time in pose().
   ========================================================================= */
import { HUES, D2R, mod } from '../kit.js';

// ---------- machine constants ----------
const POLE_PAIRS = 2;                    // 4 poles (2 N + 2 S magnets)
const R_BELL = 2.06;                     // outer rotor bell radius
const BELL_LEN = 1.30;
const R_MAG = 1.72;                      // magnet centre radius
const MAG_T = 0.24, MAG_W = 1.45, MAG_L = 0.86;
const R_CORE = 0.64, CORE_LEN = 0.52;    // stator hub
const R_TEETH = 0.98, TEETH_L = 0.68, TEETH_W = 0.28, TEETH_D = 0.50;
const R_COIL = 1.00, COIL_R = 0.27, COIL_TUBE = 0.115;
const R_HALL = 1.46;
const R_RIM = 2.34, R_TIRE_OUT = 2.78;
const PH = [HUES.red, HUES.ochre, HUES.blue];   // A red, B ochre, C blue
const PH_NAME = ['A', 'B', 'C'];
// physical coil positions (mechanical degrees): two opposite coils per phase
const COILS = [
  { phase: 0, ang: 0 }, { phase: 1, ang: 60 }, { phase: 2, ang: 120 },
  { phase: 0, ang: 180 }, { phase: 1, ang: 240 }, { phase: 2, ang: 300 },
];
// six-step commutation table: step k covers electrical theta [60k, 60k+60)
// hall states follow a Gray code; stator field jumps +60 electrical degrees per step
const STEPS = [
  { pos: 1, neg: 0, hall: '001' },       // B+ A-
  { pos: 2, neg: 0, hall: '101' },       // C+ A-
  { pos: 2, neg: 1, hall: '100' },       // C+ B-
  { pos: 0, neg: 1, hall: '110' },       // A+ B-
  { pos: 0, neg: 2, hall: '010' },       // A+ C-
  { pos: 1, neg: 2, hall: '011' },       // B+ C-
];
// electrical angle of the stator field in step k (sum of +axis pos and -axis neg)
const fieldElec = (step) => 150 + 60 * step;
const stepOf = (phi) => Math.floor(mod(phi, 360) / 60) % 6;
// instantaneous torque factor: stator field ahead of rotor magnet axis (theta + 30)
const torqueFactor = (phi) => {
  const p = mod(phi, 360);
  return Math.sin((fieldElec(stepOf(p)) - (p + 30)) * D2R);
};
const stepLabel = (step) => `${PH_NAME[STEPS[step].pos]}+ ${PH_NAME[STEPS[step].neg]}\u2212`;

export default {
  id: 'motor-bldc-bicicleta',
  meta: {
    pageTitle: 'Cómo funciona un motor BLDC de bicicleta eléctrica',
    fig: 'Fig. 04',
    caption: 'Motor BLDC de buje · 48 V · 500 W · 6 pasos',
    title: 'Cómo un <em>BLDC</em> convierte 48 V en giro',
    lede: 'Sin escobillas: el controlador conmuta las tres fases en seis pasos y el campo del estator salta cada 60° eléctricos. Los imanes del rotor lo siguen, y tres sensores Hall le dicen al controlador cuándo cambiar.',
    titleBlock: { title: 'Motor BLDC de buje', dwg: 'BLDC-48-500' },
    alt: 'Modelo 3D interactivo de un motor BLDC de bicicleta eléctrica: estator con seis bobinas, campana con cuatro imanes, sensores Hall, controlador y llanta en fantasma',
    layout: 'sheet',
  },
  cycle: 360,
  start: 20,
  phases: [
    {
      name: 'Paso 1 · B+ y A−', nick: 'arranque', list: 'B+ A−', short: 'B+ A−', key: 'B+ A−',
      color: HUES.ochre,
      text: 'El controlador conecta la fase B al positivo y la fase A al negativo. La fase C queda desconectada. El campo del estator salta a 150° eléctricos y tira del imán N, que avanza de 30° a 90°. Los sensores Hall marcan 001.',
    },
    {
      name: 'Paso 2 · C+ y A−', nick: 'relevo', list: 'C+ A−', short: 'C+ A−', key: 'C+ A−',
      color: HUES.blue,
      text: 'El rotor cruza 90° eléctricos y los sensores pasan a 101. El controlador conmuta: entra la fase C positiva y sigue A negativa. Con B apagada, el campo salta 60° y vuelve a quedar delante del rotor.',
    },
    {
      name: 'Paso 3 · C+ y B−', nick: 'empuje', list: 'C+ B−', short: 'C+ B−', key: 'C+ B−',
      color: HUES.blue,
      text: 'A 150° eléctricos los sensores marcan 100. La fase C sigue positiva y A se apaga; B pasa a negativa. En cada paso conducen dos fases y una descansa. El par se mantiene porque el campo siempre va delante del imán.',
    },
    {
      name: 'Paso 4 · A+ y B−', nick: 'media vuelta', list: 'A+ B−', short: 'A+ B−', key: 'A+ B−',
      color: HUES.red,
      text: 'Con los sensores en 110, el controlador conecta A positiva y B negativa; C queda flotante. El campo salta a 330° eléctricos. El rotor ya recorrió media vuelta eléctrica, que con dos pares de polos son 90° mecánicos.',
    },
    {
      name: 'Paso 5 · A+ y C−', nick: 'cruce', list: 'A+ C−', short: 'A+ C−', key: 'A+ C−',
      color: HUES.red,
      text: 'A 270° eléctricos los sensores marcan 010. A sigue positiva y entra C negativa; B descansa. Cada conmutación adelanta el campo 60° justo cuando el imán lo está alcanzando. Así el tirón nunca se agota.',
    },
    {
      name: 'Paso 6 · B+ y C−', nick: 'vuelta', list: 'B+ C−', short: 'B+ C−', key: 'B+ C−',
      color: HUES.ochre,
      text: 'Los sensores marcan 011: entra B positiva y sale A; C sigue negativa. Al llegar a 360° eléctricos el rotor completó media vuelta mecánica y el patrón de campos se repite. El ciclo se repite muchas veces por segundo.',
    },
  ],
  instances: { count: 1, label: 'Motor', short: 'Motor', offset: [0] },
  driver: {
    inputLabel: 'Acelerador',
    inputHint: 'Más acelerador es más PWM y más rpm. Dos pares de polos: cada vuelta eléctrica avanza media vuelta mecánica.',
    input: 0.5,
    target: (x) => 60 + 440 * x,              // rotor speed in rpm (mechanical)
    inputFormat: (x) => `${Math.round(100 * x)} % PWM`,
    inertia: 1.4,
    degPerSec: (rpm) => (rpm / 60) * 360 * POLE_PAIRS,
  },
  speeds: [240, 120, 60, 20],
  speed: 60,
  gauge: {
    max: 600, red: 500, minor: 20, major: 100, label: 'ROTOR · RPM', unit: 'rpm',
    value: (s) => s.rate, readout: (v) => Math.round(v),
  },
  plot: {
    label: 'Par frente al ángulo eléctrico', x: (phi) => phi / 360,
    y: (phi) => torqueFactor(phi), yUnit: 'par', yMin: 1.1,
    xTicks: ['0°', 'ángulo eléctrico', '360°'],
  },
  chart: {
    label: 'Vuelta eléctrica · 6 pasos',
    note: 'Arrastra para recorrer una vuelta eléctrica. Cada marca es una conmutación: los sensores Hall cambian y dos fases toman el relevo.',
    markers: [0, 60, 120, 180, 240, 300].map((at) => ({ at, kind: 'tick' })),
  },
  layers: [
    { key: 'bell', label: 'Campana', on: true },
    { key: 'magnets', label: 'Imanes', on: true },
    { key: 'hall', label: 'Hall', on: true },
    { key: 'field', label: 'Campo', on: true },
    { key: 'wheel', label: 'Llanta', on: true },
  ],
  view: {
    target: [0.4, -0.05, 0.1], dir: [2.0, 1.6, 10],
    radius: 3.55, radiusFigure: 3.25, radiusCompact: 4.0,
    minDist: 5, maxDist: 32,
    box: [[-2.82, -2.82, -0.70], [3.86, 2.82, 0.95]],
  },
  compactCallouts: [1, 2, 4, 8, 10, 12],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, markLine, lineMat, ghostLine, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const zCyl = (r, len, seg = 40) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
    const dashCircle = (r, seg = 96) => {
      const pts = Array.from({ length: seg }, (_, k) => {
        const a = (k / seg) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
      });
      const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), ghostLine);
      l.computeLineDistances();
      return l;
    };

    /* ---------- fixed axle (hub motor: axle stays, shell spins) ---------- */
    const axle = part(zCyl(0.105, 1.95, 20), M.steel);
    axle.position.z = 0.06;
    root.add(axle);

    /* ---------- stator: hub, six teeth, six coils ---------- */
    const core = part(zCyl(R_CORE, CORE_LEN, 48), M.dark);
    root.add(core);
    for (let k = 0; k < 6; k++) {
      const ang = k * 60 * D2R;
      const holder = new THREE.Group();
      holder.rotation.z = ang;
      const tooth = part(new THREE.BoxGeometry(TEETH_L, TEETH_W, TEETH_D), M.steel);
      tooth.position.x = R_TEETH;
      holder.add(tooth);
      root.add(holder);
    }

    const white = new THREE.Color('#ffffff');
    const coilBase = PH.map((c) => new THREE.Color(c));
    const coilMats = [];
    const coilGeo = new THREE.TorusGeometry(COIL_R, COIL_TUBE, 10, 28).rotateY(Math.PI / 2);
    COILS.forEach(({ phase, ang }) => {
      while (coilMats.length <= phase) coilMats.push(toon(PH[coilMats.length]));
      const holder = new THREE.Group();
      holder.rotation.z = ang * D2R;
      const coil = part(coilGeo, coilMats[phase]);
      coil.position.x = R_COIL;
      holder.add(coil);
      root.add(holder);
    });

    /* ---------- Hall sensors (three, 120 electrical degrees apart) ---------- */
    const hallGroup = new THREE.Group();
    root.add(hallGroup);
    const hallHigh = toon('#161b26'), hallLow = toon('#e2e7ee');
    const HALL_ANG = [30, 90, 150];          // mechanical degrees
    const hallSensors = HALL_ANG.map((deg) => {
      const holder = new THREE.Group();
      holder.rotation.z = deg * D2R;
      const s = part(new THREE.BoxGeometry(0.10, 0.16, 0.40), hallLow, { edges: 20 });
      s.position.x = R_HALL;
      holder.add(s);
      hallGroup.add(holder);
      return s;
    });

    /* ---------- rotor: ghost bell, four magnets, spokes and ghost wheel ---------- */
    const rotor = new THREE.Group();
    root.add(rotor);

    const bell = ghost(new THREE.CylinderGeometry(R_BELL, R_BELL, BELL_LEN, 56, 1, true).rotateX(Math.PI / 2));
    rotor.add(bell);
    [BELL_LEN / 2, -BELL_LEN / 2].forEach((z) => {
      const ring = dashCircle(R_BELL, 80);
      ring.position.z = z;
      rotor.add(ring);
    });

    const magnets = new THREE.Group();
    rotor.add(magnets);
    const matN = toon('#f1f4f9'), matS = toon('#566176');
    const MAG_ANG = [0, 90, 180, 270];
    MAG_ANG.forEach((deg, k) => {
      const holder = new THREE.Group();
      holder.rotation.z = deg * D2R;
      const mag = part(new THREE.BoxGeometry(MAG_T, MAG_W, MAG_L), k % 2 === 0 ? matN : matS);
      mag.position.x = R_MAG;
      holder.add(mag);
      magnets.add(holder);
    });

    const wheel = new THREE.Group();
    rotor.add(wheel);
    wheel.add(dashCircle(R_RIM, 88));
    wheel.add(dashCircle(R_TIRE_OUT, 104));
    const spokePts = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + 0.14, z = k % 2 ? 0.05 : -0.05;
      spokePts.push(
        new THREE.Vector3(Math.cos(a) * 2.10, Math.sin(a) * 2.10, z),
        new THREE.Vector3(Math.cos(a) * R_RIM, Math.sin(a) * R_RIM, z),
      );
    }
    const spokes = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spokePts), ghostLine);
    spokes.computeLineDistances();
    wheel.add(spokes);
    const valve = markLine(0.16, R_RIM - 0.05);
    valve.position.z = 0.03;
    wheel.add(valve);

    /* ---------- controller (ghost) + phase cables + Hall cable ---------- */
    const CTRL = { x: 3.15, y: -1.85, z: 0.15, w: 1.36, h: 0.95, d: 0.40 };
    const controller = ghost(new THREE.BoxGeometry(CTRL.w, CTRL.h, CTRL.d));
    controller.position.set(CTRL.x, CTRL.y, CTRL.z);
    root.add(controller);

    const ledMats = PH.map((c, k) => new THREE.MeshBasicMaterial({ color: c }));
    const leds = PH.map((_, k) => {
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), ledMats[k]);
      led.position.set(CTRL.x - 0.42 + 0.42 * k, CTRL.y + 0.27, CTRL.z + CTRL.d / 2 + 0.03);
      root.add(led);
      return led;
    });
    const ledOff = new THREE.Color('#cfd6e0'), ledOn = PH.map((c) => new THREE.Color(c));

    const terminal = part(new THREE.BoxGeometry(0.36, 0.26, 0.20), M.dark);
    terminal.position.set(0.62, -0.6, 0.34);
    terminal.rotation.z = -0.78;
    root.add(terminal);

    const cablePts = [];
    PH.forEach((c, k) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(CTRL.x - CTRL.w / 2, CTRL.y + 0.30 - 0.20 * k, CTRL.z + 0.05),
        new THREE.Vector3(2.12, -2.30 - 0.08 * k, 0.28),
        new THREE.Vector3(1.32, -2.12 - 0.05 * k, 0.36),
        new THREE.Vector3(0.95, -1.22, 0.36),
        new THREE.Vector3(0.70 + 0.05 * k, -0.70, 0.36),
      ]);
      cablePts.push(curve.getPointAt(0.5));
      root.add(part(new THREE.TubeGeometry(curve, 44, 0.042, 8), toon(c), { edges: false }));
    });

    const hallCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(CTRL.x - 0.4, CTRL.y + CTRL.h / 2, CTRL.z + 0.04),
      new THREE.Vector3(2.35, -0.55, 0.3),
      new THREE.Vector3(2.25, 0.6, 0.3),
      new THREE.Vector3(1.85, 1.25, 0.3),
      new THREE.Vector3(1.3, 0.86, 0.3),
    ]);
    hallGroup.add(part(new THREE.TubeGeometry(hallCurve, 44, 0.026, 6), toon('#7b8494'), { edges: false }));
    const hallCablePoint = hallCurve.getPointAt(0.55);

    /* ---------- stator field arrow (jumps 60 electrical degrees each step) ---------- */
    const field = new THREE.Group();
    field.position.z = 0.82;
    root.add(field);
    const inkMat = toon(0x161b26);
    field.add(part(new THREE.CylinderGeometry(0.042, 0.042, 0.86, 12).rotateZ(-Math.PI / 2).translate(0.45, 0, 0), inkMat, { outline: false }));
    field.add(part(new THREE.ConeGeometry(0.16, 0.38, 20).rotateZ(-Math.PI / 2).translate(1.05, 0, 0), inkMat, { outline: false }));

    /* ---------- pose: closed-form from theta (unwrapped electrical degrees) ---------- */
    let fieldAngle = 0;
    function pose(theta) {
      const p = mod(theta, 360);
      const step = stepOf(p);
      const st = STEPS[step];

      // coil glow: + and - phases conduct at full colour, the floating phase goes pale
      for (let k = 0; k < 3; k++) {
        const on = k === st.pos || k === st.neg;
        coilMats[k].color.copy(white).lerp(coilBase[k], on ? 1 : 0.24);
      }

      // controller LEDs show which phases the bridge is driving
      for (let k = 0; k < 3; k++) {
        const on = k === st.pos || k === st.neg;
        ledMats[k].color.copy(on ? ledOn[k] : ledOff);
        leds[k].scale.setScalar(on ? 1.2 : 0.9);
      }

      // Hall sensors read the rotor position (Gray-coded, one bit flips per step)
      for (let k = 0; k < 3; k++) hallSensors[k].children[0].material = st.hall[k] === '1' ? hallHigh : hallLow;

      // rotor: electrical angle = 2 x mechanical; magnet axis at theta + 30 electrical
      rotor.rotation.z = ((theta + 30) / POLE_PAIRS) * D2R;

      // stator field: six fixed directions, +60 electrical degrees per step,
      // unwrapped so it keeps turning forward across the cycle boundary
      const k = Math.floor(theta / 360) * 6 + step;
      fieldAngle = ((150 + 60 * k) / POLE_PAIRS) * D2R;
      field.rotation.z = fieldAngle;
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'bell') bell.visible = on;
        if (key === 'magnets') magnets.visible = on;
        if (key === 'hall') hallGroup.visible = on;
        if (key === 'field') field.visible = on;
        if (key === 'wheel') wheel.visible = on;
      },
      callouts: [
        { n: 1, name: 'Campana (rotor exterior)', at: (v) => v.set(Math.cos(140 * D2R) * R_BELL, Math.sin(140 * D2R) * R_BELL, BELL_LEN / 2) },
        { n: 2, name: 'Imán N del rotor', at: (v) => rotor.localToWorld(v.set(R_MAG, 0, MAG_L / 2 + 0.04)) },
        { n: 3, name: 'Estator', at: (v) => v.set(0.36, -0.5, 0.28) },
        { n: 4, name: 'Bobina A (roja)', at: (v) => v.set(R_COIL, 0.20, 0.30) },
        { n: 5, name: 'Bobina B (ocre)', at: (v) => v.set(R_COIL * Math.cos(60 * D2R) - 0.20 * Math.sin(60 * D2R), R_COIL * Math.sin(60 * D2R) + 0.20 * Math.cos(60 * D2R), 0.30) },
        { n: 6, name: 'Bobina C (azul)', at: (v) => v.set(R_COIL * Math.cos(120 * D2R) - 0.20 * Math.sin(120 * D2R), R_COIL * Math.sin(120 * D2R) + 0.20 * Math.cos(120 * D2R), 0.30) },
        { n: 7, name: 'Sensores Hall', at: (v) => v.set(Math.cos(30 * D2R) * R_HALL, Math.sin(30 * D2R) * R_HALL, 0.24) },
        { n: 8, name: 'Campo del estator', at: (v) => v.set(Math.cos(fieldAngle) * 1.02, Math.sin(fieldAngle) * 1.02, 0.82) },
        { n: 9, name: 'Eje fijo', at: (v) => v.set(0.02, 0.02, 0.98) },
        { n: 10, name: 'Controlador', at: (v) => v.set(CTRL.x + CTRL.w / 2, CTRL.y + CTRL.h / 2 - 0.08, CTRL.z + 0.22) },
        { n: 11, name: 'Cables de fase', at: (v) => v.copy(cablePts[1]) },
        { n: 12, name: 'Llanta y neumático', at: (v) => v.set(Math.cos(52 * D2R) * R_TIRE_OUT, Math.sin(52 * D2R) * R_TIRE_OUT, 0.02) },
      ],
      readouts: [
        { label: 'Fases activas', value: ({ phi }) => stepLabel(stepOf(phi)) },
        { label: 'Sensores Hall', value: ({ phi }) => STEPS[stepOf(phi)].hall },
        { label: 'Acelerador', value: ({ s }) => `${Math.round(s.input * 100)} % PWM` },
        { label: 'Rotor', value: ({ s }) => ({ text: `${Math.round(s.rate)} rpm`, cls: 'on' }) },
      ],
    };
  },
};
