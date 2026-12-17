/* =========================================================================
   Mechanism: three-phase, 2-pole, 220 V induction motor (squirrel cage).
   Driver variable theta = electrical degrees of the rotating field.
   One cycle = 360 electrical degrees = one field turn (2 poles: mechanical = electrical).
   The rotor turns (1 - slip) * theta, so it always lags the field by 3%.
   Everything is closed-form from theta. No wall-clock time in pose().
   ========================================================================= */
import { HUES, D2R } from '../kit.js';

// ---------- machine constants (scene units + nameplate values) ----------
const SLIP = 0.03;                       // 3% slip -> rotor at 97% of synchronous speed
const R_STATOR = 2.0;                    // stator core centre radius
const ST_TUBE = 0.26;                    // stator core radial thickness
const R_CORE = 1.24;                     // rotor core radius
const ROTOR_LEN = 0.86;                  // rotor axial length
const R_BAR = 1.28;                      // radius of the cage bars
const BAR_R = 0.055;                     // bar radius
const BARS = 12;                         // bars in the cage
const COIL_TUBE = 0.16;                  // winding end-turn thickness
const COIL_ARC = 104 * D2R;              // angular span of each coil side
const AXIS = [0, 120, 240];              // winding axes of phases A, B, C (electrical degrees)
const PH = [HUES.red, HUES.ochre, HUES.blue];   // A red, B ochre, C blue
const BETA = Array.from({ length: BARS }, (_, k) => (k / BARS) * Math.PI * 2);

// phase current at electrical angle theta (balanced set, 120 degrees apart in time)
const phaseCurrent = (theta, k) => Math.cos((theta - AXIS[k]) * D2R);

export default {
  id: 'motor',
  meta: {
    pageTitle: 'Cómo funciona un motor de inducción trifásico',
    fig: 'Fig. 03',
    caption: 'Motor trifásico · 220 V · 2 polos · 50/60 Hz',
    title: 'Cómo un campo <em>giratorio</em> hace girar un motor',
    lede: 'Tres bobinas con corriente alterna desfasada 120° crean un campo que gira. El campo barre las barras del rotor, induce corriente en ellas y las arrastra un 3% por detrás.',
    titleBlock: { title: 'Motor de inducción trifásico', dwg: 'MOT-3P-220-02' },
    alt: 'Modelo 3D interactivo de un motor de inducción trifásico de 220 V, 2 polos, con estator, bobinas, rotor de jaula y campo magnético giratorio',
    layout: 'sheet',
  },
  cycle: 360,
  start: 30,
  phases: [
    {
      name: 'Fase A en su pico', nick: 'pico A', list: 'A', short: 'A PICO', key: 'A tira del campo',
      color: HUES.red,
      text: 'La corriente de la fase A llega a su máximo positivo. Las fases B y C están a medio valor y tiran en contra. El campo suma sus efectos y apunta sobre el eje de la bobina A, a 0°.',
    },
    {
      name: 'B toma el mando', nick: 'relevo', list: 'A-B', short: 'A-B', key: 'A cede a B',
      color: HUES.ochre,
      text: 'La fase A baja mientras la fase B sube. El campo gira de forma continua gracias al desfase de 120° entre las tres corrientes. A 120° la bobina B está en su pico y el campo apunta a su eje.',
    },
    {
      name: 'B cede a C', nick: 'cruce', list: 'B-C', short: 'B-C', key: 'B cede a C',
      color: HUES.ochre,
      text: 'La fase B se apaga y la fase C crece. En este tramo el campo cruza el punto opuesto a A. La fuerza del campo no cambia: las tres corrientes sumadas siempre dan el mismo vector que gira.',
    },
    {
      name: 'C toma el mando', nick: 'pico C', list: 'C', short: 'C PICO', key: 'C tira del campo',
      color: HUES.blue,
      text: 'La fase C llega a su máximo a 240°. El campo ya dio dos tercios de vuelta. Las barras del rotor cortan ese campo y en ellas se induce corriente: el rotor empieza a ser arrastrado.',
    },
    {
      name: 'C cede a A', nick: 'retorno', list: 'C-A', short: 'C-A', key: 'C cede a A',
      color: HUES.blue,
      text: 'La fase C cae y la fase A vuelve a subir. El campo pasa por 300° y se acerca al eje de A desde el otro lado. El rotor sigue al campo con un retraso fijo: el deslizamiento del 3%.',
    },
    {
      name: 'Vuelta completa', nick: 'vuelta', list: '360°', short: 'VUELTA', key: 'A vuelve a su pico',
      color: HUES.red,
      text: 'A 360° la fase A vuelve a su pico y el campo completó una vuelta entera. El rotor giró 349,2°, un 3% menos: ese deslizamiento mantiene la inducción y el par. El ciclo se repite 50 veces por segundo, o 60 a 60 Hz.',
    },
  ],
  instances: { count: 1, label: 'Motor', short: 'Motor', offset: [0] },
  driver: {
    inputLabel: 'Frecuencia de red',
    inputHint: 'A 50 Hz el campo gira a 3000 rpm. A 60 Hz gira a 3600 rpm. El rotor siempre queda un 3% por detrás.',
    input: 0,
    target: (x) => 3000 + 600 * x,          // synchronous speed in rpm (2 poles: 60 * f)
    inputFormat: (x) => `${Math.round(50 + 10 * x)} Hz`,
    inertia: 1.2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  speeds: [1200, 300, 120, 40],
  speed: 300,
  gauge: {
    max: 3800, red: 3600, minor: 100, major: 600, label: 'CAMPO · RPM', unit: 'rpm',
    value: (s) => s.rate, readout: (v) => Math.round(v),
  },
  plot: {
    label: 'Ángulo del rotor frente al campo', x: (phi) => phi / 360,
    y: (phi) => (1 - SLIP) * phi, yUnit: '°',
    xTicks: ['0°', 'ángulo del campo', '360°'], yMin: 300,
  },
  chart: {
    label: 'Vuelta eléctrica completa',
    note: 'Arrastra para recorrer una vuelta del campo. Las marcas caen en los picos de A, B y C.',
    markers: [{ at: 0, kind: 'tick' }, { at: 120, kind: 'tick' }, { at: 240, kind: 'tick' }],
  },
  layers: [
    { key: 'field', label: 'Campo', on: true },
    { key: 'currents', label: 'Corriente en barras', on: true },
  ],
  view: {
    target: [0, -0.05, 0.1], dir: [2.6, 2.2, 10],
    radius: 3.25, radiusFigure: 2.9, radiusCompact: 3.6,
    minDist: 4, maxDist: 30,
    box: [[-2.65, -2.85, -0.6], [2.65, 2.65, 0.95]],
  },
  compactCallouts: [2, 4, 6, 8, 11],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, markLine, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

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

    /* ---------- three phase windings (two coil sides per phase) ---------- */
    const white = new THREE.Color('#ffffff');
    const coilBase = PH.map((c) => new THREE.Color(c));
    const coilMats = [];
    AXIS.forEach((deg, k) => {
      const mat = toon(PH[k]);
      coilMats.push(mat);
      [0, 180].forEach((off) => {
        const side = part(new THREE.TorusGeometry(R_STATOR, COIL_TUBE, 12, 30, COIL_ARC), mat);
        side.position.z = 0.40;
        side.rotation.z = (deg + off) * D2R - COIL_ARC / 2;
        root.add(side);
      });
    });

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

    /* ---------- rotating field arrow (in the XY plane, spinning about Z) ---------- */
    const field = new THREE.Group();
    field.position.z = 0.72;
    root.add(field);
    const inkMat = toon(0x161b26);
    field.add(part(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 12).rotateZ(-Math.PI / 2).translate(0.55, 0, 0), inkMat, { outline: false }));
    field.add(part(new THREE.ConeGeometry(0.17, 0.42, 20).rotateZ(-Math.PI / 2).translate(1.28, 0, 0), inkMat, { outline: false }));

    /* ---------- nameplate ---------- */
    const plate = part(new THREE.BoxGeometry(0.95, 0.36, 0.05), M.alloy);
    plate.position.set(1.55, -1.85, 0.5);
    plate.rotation.z = -0.85;
    root.add(plate);

    let showCurrents = state.layers?.currents !== false;

    /* ---------- pose: closed-form from theta, the electrical angle ---------- */
    function pose(theta) {
      const th = theta * D2R;
      // coils brighten with the magnitude of their phase current
      for (let k = 0; k < 3; k++) {
        const i = Math.abs(phaseCurrent(theta, k));
        coilMats[k].color.copy(white).lerp(coilBase[k], 0.22 + 0.78 * i);
      }
      // field vector sums the three windings and points at theta (the resultant is 1.5x a single phase)
      field.rotation.z = th;
      // rotor lags the field by the slip, and must use unwrapped theta so it never jumps at the wrap
      rotor.rotation.z = (1 - SLIP) * th;
      // induced bar current pattern rotates backwards relative to the rotor at slip frequency
      for (let k = 0; k < BARS; k++) {
        const mat = barMats[k];
        mat.color.copy(barBase);
        if (showCurrents) {
          const i = Math.cos(BETA[k] - SLIP * th);
          if (i > 0) mat.color.lerp(hot, 0.6 * i);
          else mat.color.lerp(cold, 0.6 * -i);
        }
      }
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'field') field.visible = on;
        if (key === 'currents') showCurrents = on;
      },
      callouts: [
        { n: 1, name: 'Núcleo del estator', at: (v) => v.set(1.64, -1.15, 0.3) },
        { n: 2, name: 'Bobina A (roja)', at: (v) => v.set(1.73, 1.0, 0.5) },
        { n: 3, name: 'Bobina B (ocre)', at: (v) => v.set(-1.0, 1.73, 0.5) },
        { n: 4, name: 'Bobina C (azul)', at: (v) => v.set(-1.0, -1.73, 0.5) },
        {
          n: 5, name: 'Campo giratorio', at: (v, s) => {
            const a = s.theta * D2R;
            v.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0.72);
          },
        },
        { n: 6, name: 'Anillo de jaula', at: (v) => v.set(0.98, -0.82, 0.42) },
        { n: 7, name: 'Barra del rotor', at: (v) => v.set(-1.2, -0.44, 0.35) },
        { n: 8, name: 'Eje', at: (v) => v.set(0.08, 0, 0.78) },
        { n: 9, name: 'Entrehierro', at: (v) => v.set(0.27, 1.53, 0.45) },
        { n: 10, name: 'Carcasa', at: (v) => v.set(-2.23, 1.29, 0.2) },
        { n: 11, name: 'Placa 220 V · 2 polos', at: (v) => v.set(1.55, -1.85, 0.53) },
      ],
      readouts: [
        { label: 'Frecuencia de red', value: ({ s }) => `${Math.round(50 + 10 * s.input)} Hz` },
        { label: 'Campo giratorio', value: ({ s }) => `${Math.round(s.rate)} rpm` },
        { label: 'Rotor', value: ({ s }) => ({ text: `${Math.round(s.rate * (1 - SLIP))} rpm`, cls: 'on' }) },
        { label: 'Deslizamiento', value: () => `${Math.round(SLIP * 100)}% · retraso ${(SLIP * 360).toFixed(1)}°` },
        { label: 'Corriente inducida', value: ({ s }) => `${(SLIP * (50 + 10 * s.input)).toFixed(1)} Hz` },
      ],
    };
  },
};
