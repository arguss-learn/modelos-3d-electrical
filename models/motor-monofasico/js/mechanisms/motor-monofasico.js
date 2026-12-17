/* =========================================================================
   Mechanism: single-phase, 2-pole, 120 V, 50 Hz induction motor with a
   permanent split capacitor (PSC). Both windings stay connected all the time.
   Driver variable theta = electrical degrees of the supply.
   Main winding on the 0-degree axis, auxiliary winding on the 90-degree axis.
   Auxiliary current leads the main current by 90 degrees, so the two pulsating
   fields add up to an elliptical rotating field. Rotor turns (1 - slip) * theta.
   Everything is closed-form from theta. No wall-clock time in pose().
   ========================================================================= */
import { HUES, D2R } from '../kit.js';

// ---------- machine constants ----------
const SLIP_BASE = 0.03;                  // 3% slip at 120 V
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
const fieldMag = (phi) => Math.hypot(Math.cos(phi * D2R), AUX_GAIN * Math.sin(phi * D2R));
const fieldAng = (phi) => Math.atan2(AUX_GAIN * Math.sin(phi * D2R), Math.cos(phi * D2R));

export default {
  id: 'motor-monofasico',
  meta: {
    pageTitle: 'Cómo funciona un motor monofásico con condensador permanente',
    fig: 'Fig. 05',
    caption: 'Motor monofásico · 120 V · 50 Hz · 2 polos · condensador permanente',
    title: 'Cómo una fase y un <em>condensador</em> crean un campo giratorio',
    lede: 'Una sola fase no produce un campo que gire. La bobina auxiliar, alimentada a través del condensador, va 90° adelantada y completa el giro. Con las dos bobinas conectadas todo el tiempo, el motor arranca solo.',
    titleBlock: { title: 'Motor monofásico PSC', dwg: 'MONO-PSC-120' },
    alt: 'Modelo 3D interactivo de un motor monofásico de 120 V y 50 Hz con condensador permanente, bobina principal, bobina auxiliar y rotor de jaula',
    layout: 'sheet',
  },
  cycle: 360,
  start: 20,
  phases: [
    {
      name: 'Pico de la principal', nick: 'pico P', list: 'P', short: 'P PICO', key: 'Principal',
      color: HUES.red,
      text: 'La corriente de la bobina principal llega a su máximo positivo. Su campo apunta al eje de la bobina, a 0°. La auxiliar, alimentada a través del condensador, está 90° adelantada y empieza a crecer.',
    },
    {
      name: 'Pico de la auxiliar', nick: 'pico aux', list: 'Aux', short: 'AUX PICO', key: 'Auxiliar',
      color: HUES.blue,
      text: 'A 90° eléctricos la corriente de la auxiliar está en su máximo. El condensador la adelanta 90° respecto a la principal. Dos bobinas a 90° con corrientes desfasadas 90° producen un campo que gira.',
    },
    {
      name: 'Cruce al polo opuesto', nick: 'cruce', list: 'P→Aux', short: 'CRUCE', key: 'Relevo',
      color: HUES.ochre,
      text: 'Entre 120° y 180° la principal ya es negativa y crece hacia su pico mientras la auxiliar baja. El campo gira de 120° a 180°. La auxiliar tiene algo menos de amplitud, así que el campo describe una elipse, no un círculo perfecto.',
    },
    {
      name: 'Pico negativo de la principal', nick: 'pico P−', list: 'P−', short: 'P NEG', key: 'Principal −',
      color: HUES.red,
      text: 'A 180° la principal está en su pico negativo y el campo apunta al polo opuesto. El rotor gira casi a la velocidad del campo, algo menos por el deslizamiento: esa diferencia induce corriente en la jaula y mantiene el par.',
    },
    {
      name: 'Pico negativo de la auxiliar', nick: 'pico aux−', list: 'Aux−', short: 'AUX NEG', key: 'Auxiliar −',
      color: HUES.blue,
      text: 'A 270° la auxiliar llega a su pico negativo. El condensador mantiene el desfase de 90° todo el ciclo, sin interruptores. El campo sigue girando y el rotor no necesita ayuda externa.',
    },
    {
      name: 'Vuelta completa', nick: 'vuelta', list: '360°', short: 'VUELTA', key: 'Vuelta',
      color: HUES.ochre,
      text: 'El campo completa la vuelta y la principal vuelve a su pico. Es una vuelta eléctrica: 0,02 s a 50 Hz. Una bobina sola daría un campo pulsante, suma de dos campos opuestos; el condensador rompe esa simetría y da par de arranque.',
    },
  ],
  instances: { count: 1, label: 'Motor', short: 'Motor', offset: [0] },
  driver: {
    inputLabel: 'Tensión de red',
    inputHint: 'A 120 V el rotor gira a 2910 rpm. Si la tensión baja, el deslizamiento crece y el rotor pierde unas pocas rpm. El campo sigue a 3000 rpm porque la frecuencia es fija de 50 Hz.',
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
    value: (s) => s.rate * (1 - slipOf(s.input)), readout: (v) => Math.round(v),
  },
  plot: {
    label: 'Campo resultante frente al ángulo', x: (phi) => phi / 360,
    y: (phi) => fieldMag(phi), yUnit: 'campo',
    xTicks: ['0°', 'ángulo eléctrico', '360°'], yMin: 1.1,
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
  view: {
    target: [0, 0.12, 0.1], dir: [2.6, 2.0, 10],
    radius: 3.5, radiusFigure: 3.2, radiusCompact: 4.0,
    minDist: 4, maxDist: 30,
    box: [[-2.72, -2.95, -0.62], [2.68, 3.2, 0.98]],
  },
  compactCallouts: [2, 3, 4, 5, 8, 11, 13],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, markLine, xCyl, scene } = kit;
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

    /* ---------- main and auxiliary windings (two coil sides each) ---------- */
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

    /* ---------- permanent capacitor on top of the housing ---------- */
    const cap = new THREE.Group();
    cap.position.set(-1.2, 2.86, 0.02);
    cap.rotation.z = 0.06;
    root.add(cap);
    cap.add(part(xCyl(0.27, 0.95, 32), toon(HUES.ochre)));
    [-0.48, 0.48].forEach((x) => {
      const end = part(xCyl(0.285, 0.05, 32), M.alloy);
      end.position.x = x;
      cap.add(end);
    });
    [-0.2, 0.2].forEach((x) => {
      const pin = part(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 10), M.steel);
      pin.position.set(x, -0.3, 0);
      cap.add(pin);
    });
    const wireBlue = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, 2.58, 0.12), new THREE.Vector3(-1.05, 2.22, 0.28),
      new THREE.Vector3(-0.62, 1.98, 0.42), new THREE.Vector3(-0.1, 1.86, 0.48),
    ]);
    const wireGrey = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.98, 2.56, 0.10), new THREE.Vector3(-0.72, 2.18, 0.24),
      new THREE.Vector3(-0.35, 1.98, 0.36), new THREE.Vector3(0.08, 1.78, 0.46),
    ]);
    root.add(part(new THREE.TubeGeometry(wireBlue, 28, 0.032, 8), toon(HUES.blue), { edges: false }));
    root.add(part(new THREE.TubeGeometry(wireGrey, 28, 0.028, 8), toon(HUES.grey), { edges: false }));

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

    /* ---------- field arrows: main, auxiliary, resultant ---------- */
    const unitArrow = (mat) => {
      const g = new THREE.Group();
      g.add(part(new THREE.CylinderGeometry(0.038, 0.038, 0.74, 10).rotateZ(-Math.PI / 2).translate(0.37, 0, 0), mat, { edges: false, outline: false }));
      g.add(part(new THREE.ConeGeometry(0.13, 0.26, 16).rotateZ(-Math.PI / 2).translate(0.87, 0, 0), mat, { edges: false, outline: false }));
      return g;
    };
    const arrowMain = unitArrow(toon(HUES.red));
    arrowMain.position.z = 0.74;
    const arrowAux = unitArrow(toon(HUES.blue));
    arrowAux.position.z = 0.80;
    const arrowRes = unitArrow(toon(INK));
    arrowRes.position.z = 0.86;
    [arrowMain, arrowAux, arrowRes].forEach((a) => root.add(a));

    /* ---------- nameplate ---------- */
    const plate = part(new THREE.BoxGeometry(0.95, 0.36, 0.05), M.alloy);
    plate.position.set(1.55, -1.85, 0.5);
    plate.rotation.z = -0.85;
    root.add(plate);

    let showCurrents = state.layers?.currents !== false;

    /* ---------- pose: closed-form from theta ---------- */
    function pose(theta) {
      const th = theta * D2R;
      const im = Math.cos(th);
      const ia = AUX_GAIN * Math.sin(th);
      const mag = Math.hypot(im, ia);
      const ang = Math.atan2(ia, im);
      const slip = slipOf(state.input);

      // coil glow follows the magnitude of each winding current
      mainMat.color.copy(white).lerp(mainBase, 0.20 + 0.80 * Math.abs(im));
      auxMat.color.copy(white).lerp(auxBase, 0.20 + 0.80 * Math.abs(ia));

      // component arrows (winding fields) and their sum
      arrowMain.rotation.z = im >= 0 ? 0 : Math.PI;
      arrowMain.scale.x = Math.max(0.001, K_FIELD * Math.abs(im));
      arrowAux.rotation.z = ia >= 0 ? Math.PI / 2 : -Math.PI / 2;
      arrowAux.scale.x = Math.max(0.001, K_FIELD * Math.abs(ia));
      arrowRes.rotation.z = ang;
      arrowRes.scale.x = Math.max(0.001, K_FIELD * mag);

      // rotor follows the forward field with a voltage-dependent slip
      rotor.rotation.z = (1 - slip) * th;

      // induced bar current pattern at slip frequency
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
        if (key === 'field') arrowMain.visible = arrowAux.visible = arrowRes.visible = on;
        if (key === 'currents') showCurrents = on;
      },
      callouts: [
        { n: 1, name: 'Núcleo del estator', at: (v) => v.set(1.64, -1.15, 0.3) },
        { n: 2, name: 'Bobina principal (roja)', at: (v) => v.set(1.86, 0.55, 0.5) },
        { n: 3, name: 'Bobina auxiliar (azul)', at: (v) => v.set(0.55, 1.86, 0.5) },
        { n: 4, name: 'Condensador permanente', at: (v) => v.set(-1.2, 3.14, 0.05) },
        {
          n: 5, name: 'Campo resultante', at: (v, s) => {
            const a = fieldAng(s.theta), m = fieldMag(s.theta) * K_FIELD;
            v.set(Math.cos(a) * m, Math.sin(a) * m, 0.86);
          },
        },
        { n: 6, name: 'Campo de la principal', at: (v) => v.set(1.05, 0.0, 0.74) },
        { n: 7, name: 'Campo de la auxiliar', at: (v) => v.set(0.0, 1.05, 0.80) },
        { n: 8, name: 'Anillo de jaula', at: (v) => v.set(0.98, -0.82, 0.42) },
        { n: 9, name: 'Barra del rotor', at: (v) => v.set(-1.2, -0.44, 0.35) },
        { n: 10, name: 'Eje', at: (v) => v.set(0.08, 0, 0.78) },
        { n: 11, name: 'Bornes 120 V · 50 Hz', at: (v) => v.set(-1.55, -2.45, 0.52) },
        { n: 12, name: 'Carcasa', at: (v) => v.set(-2.23, 1.29, 0.2) },
        { n: 13, name: 'Placa 120 V · 50 Hz', at: (v) => v.set(1.55, -1.85, 0.53) },
      ],
      readouts: [
        { label: 'Red', value: ({ s }) => `${Math.round(voltageOf(s.input))} V · 50 Hz` },
        { label: 'Campo giratorio', value: ({ s }) => `${Math.round(s.rate)} rpm` },
        { label: 'Rotor', value: ({ s }) => ({ text: `${Math.round(s.rate * (1 - slipOf(s.input)))} rpm`, cls: 'on' }) },
        {
          label: 'Deslizamiento', value: ({ s }) => {
            const sl = slipOf(s.input);
            return `${(sl * 100).toFixed(1)}% · ${(50 * sl).toFixed(1)} Hz`;
          },
        },
      ],
    };
  },
};
