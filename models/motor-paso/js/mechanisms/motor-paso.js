/* =========================================================================
   Mechanism: 2-phase bipolar hybrid stepper motor.
   1.8 degrees per full step, 50 rotor teeth, 200 steps per revolution.
   Full-step sequence: A+ -> B+ -> A- -> B- -> A+.
   One electrical cycle (360 degrees) is four full steps = 7.2 degrees
   of rotor travel. Driver variable theta = electrical degrees.
   Rotor angle uses unbounded theta, so it keeps turning across cycles.
   ========================================================================= */
import { HUES, D2R, mod, clamp01, smooth } from '../kit.js';

const CYCLE = 360;
const STEP_AT = 90;                      // electrical degrees per full step
const STEP_DEG = 1.8;                    // mechanical degrees per full step
const STEPS_PER_REV = 200;
const TEETH = 50;
const STEP_RATE_MAX = 600;               // steps/s at slider maximum
const RATED_CURRENT = 0.42;              // phase current, amps

const stepRate = (x) => STEP_RATE_MAX * x;
const phaseIndex = (phi) => Math.floor(phi / STEP_AT) % 4;
const coilSign = (phi, phase) => {
  const p = phaseIndex(phi);
  if (phase === 'A') return p === 0 ? 1 : p === 2 ? -1 : 0;
  return p === 1 ? 1 : p === 3 ? -1 : 0;
};
const stepProgress = (phi) => {
  const k = Math.floor(phi / STEP_AT);
  return k + smooth(0.8, 1.0, (mod(phi, STEP_AT)) / STEP_AT);
};
const rotorAngle = (theta) => {
  const k = Math.floor(theta / STEP_AT);
  const frac = mod(theta, STEP_AT) / STEP_AT;
  const steps = k - 1 + smooth(0, 0.18, frac);
  return steps * STEP_DEG * D2R;
};
const rotorDeg = (theta) => mod(Math.floor(theta / STEP_AT) * STEP_DEG - STEP_DEG + smooth(0, 0.18, mod(theta, STEP_AT) / STEP_AT) * STEP_DEG, 360);

export default {
  id: 'motor-paso',
  meta: {
    pageTitle: 'Cómo funciona un motor de paso bipolar de 1.8°',
    fig: 'Fig. 08',
    caption: 'Motor de paso bipolar · 2 fases · 1.8° · 200 pasos por vuelta',
    title: 'Cómo un <em>motor de paso</em> avanza en saltos de 1.8°',
    lede: 'Dos bobinas A y B se excitan por turnos. Cada conmutación gira el campo 90° eléctricos y el rotor dentado avanza un paso de 1.8°. Con 200 pasos completa una vuelta.',
    titleBlock: { title: 'Motor de paso bipolar', dwg: 'STEP-2PH-1.8' },
    alt: 'Modelo 3D interactivo de un motor de paso bipolar de dos fases y 1.8 grados por paso, con estator de ocho polos, rotor dentado de cincuenta dientes y eje marcado',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 20,
  phases: [
    {
      name: 'A positivo', nick: 'bobina A', list: 'A+', short: 'A+', key: 'A+',
      color: HUES.blue,
      text: 'La bobina A conduce en sentido positivo y atrae los dientes del rotor hacia sus polos. El rotor avanza 1.8° y se detiene en la posición de paso. La bobina B está apagada.',
    },
    {
      name: 'B positivo', nick: 'bobina B', list: 'B+', short: 'B+', key: 'B+',
      color: HUES.ochre,
      text: 'Se apaga A y se excita B en positivo. El campo gira 90° eléctricos y el rotor da el siguiente paso de 1.8°. El par se mantiene mientras B siga conectada.',
    },
    {
      name: 'A negativo', nick: 'bobina A invertida', list: 'A−', short: 'A−', key: 'A−',
      color: HUES.red,
      text: 'La corriente de A se invierte. Los polos opuestos atraen el rotor otro paso de 1.8° y lo retienen en la nueva posición. B vuelve a quedar apagada.',
    },
    {
      name: 'B negativo', nick: 'bobina B invertida', list: 'B−', short: 'B−', key: 'B−',
      color: HUES.grey,
      text: 'B conduce en negativo y completa el ciclo eléctrico de cuatro pasos. El rotor lleva 7.2° mecánicos desde el inicio del ciclo y la secuencia vuelve a A positivo.',
    },
  ],
  instances: { count: 1, label: 'Motor', short: 'Motor', offset: [0] },
  driver: {
    inputLabel: 'Frecuencia de pasos',
    inputHint: 'Cada paso son 1.8°. A 120 pasos/s el rotor da 36 rpm reales; en cámara lenta se ven los pasos individuales. La corriente de fase es de 0,42 A.',
    input: 120 / STEP_RATE_MAX,
    target: (x) => stepRate(x) * 15,       // electrical rpm: 90° per step, 6 rpm per deg/s
    inputFormat: (x) => `${Math.round(stepRate(x))} pasos/s`,
    inertia: 2.2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  speeds: [600, 300, 120, 40],
  speed: 300,
  gauge: {
    max: STEP_RATE_MAX, red: 500, minor: 20, major: 100, label: 'PASOS · s⁻¹', unit: 'pasos/s',
    value: (s) => stepRate(s.input),
    readout: (v) => Math.round(v),
  },
  plot: {
    label: 'Pasos acumulados en un ciclo eléctrico', x: (phi) => phi / CYCLE,
    y: (phi) => stepProgress(phi), yUnit: 'pasos',
    xTicks: ['0°', 'ciclo eléctrico', '360°'], yMin: 4.5,
  },
  chart: {
    label: 'Secuencia de paso completo',
    note: 'Arrastra para recorrer un ciclo eléctrico de cuatro pasos. Cada paso son 1.8° mecánicos: el rotor salta al inicio de cada fase y se detiene el resto.',
    markers: [
      { at: 0, kind: 'tick' },
      { at: 90, kind: 'tick' },
      { at: 180, kind: 'tick' },
      { at: 270, kind: 'tick' },
    ],
  },
  layers: [
    { key: 'carcasa', label: 'Carcasa', on: true },
    { key: 'campo', label: 'Campo', on: true },
    { key: 'corriente', label: 'Corriente', on: true },
  ],
  view: {
    target: [0, -0.08, 0.1], dir: [3.0, 2.2, 9],
    radius: 3.35, radiusFigure: 3.15, radiusCompact: 3.95,
    minDist: 4.5, maxDist: 30,
    box: [[-2.85, -2.95, -0.95], [2.65, 2.62, 1.35]],
  },
  compactCallouts: [1, 2, 3, 4, 5, 9],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, flash, stream, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    let showCasing = state.layers?.carcasa !== false;
    let showField = state.layers?.campo !== false;
    let showCurrents = state.layers?.corriente !== false;

    /* ---------- housing, feet and terminal block ---------- */
    const housing = ghost(new THREE.CylinderGeometry(2.55, 2.55, 1.6, 56).rotateX(Math.PI / 2));
    housing.position.z = 0;
    housing.visible = showCasing;
    root.add(housing);

    [-1.45, 1.45].forEach((x) => {
      const foot = part(new THREE.BoxGeometry(0.62, 0.46, 1.35), M.dark);
      foot.position.set(x, -2.48, 0);
      root.add(foot);
    });
    const base = part(new THREE.BoxGeometry(3.9, 0.20, 1.55), M.steel);
    base.position.set(0, -2.72, 0);
    root.add(base);

    const terminalBlock = new THREE.Group();
    terminalBlock.position.set(-1.55, -2.42, 0.62);
    root.add(terminalBlock);
    terminalBlock.add(part(new THREE.BoxGeometry(0.78, 0.30, 0.42), M.dark));
    [-0.24, -0.08, 0.08, 0.24].forEach((dx) => {
      const pin = part(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10).rotateX(Math.PI / 2), M.copper);
      pin.position.set(dx, -0.02, 0.27);
      terminalBlock.add(pin);
    });
    const cable = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.9, -2.55, 0.62),
      new THREE.Vector3(-2.25, -2.72, 0.52),
      new THREE.Vector3(-2.62, -2.86, 0.38),
    ]);
    root.add(part(new THREE.TubeGeometry(cable, 24, 0.055, 8), M.rubber, { edges: false, outline: false }));

    /* ---------- stator yoke and eight salient poles ---------- */
    const yoke = part(new THREE.TorusGeometry(2.08, 0.30, 16, 80), M.dark);
    root.add(yoke);

    const poleGeo = new THREE.BoxGeometry(0.94, 0.54, 1.10);
    const coilGeo = new THREE.TorusGeometry(0.36, 0.08, 12, 32).rotateY(Math.PI / 2);
    const coilAColor = new THREE.Color('#e7c49c');
    const coilBColor = new THREE.Color('#e7c49c');
    const coilAMat = toon(coilAColor);
    const coilBMat = toon(coilBColor);
    const poleAngles = [];
    const fieldMats = [];

    for (let k = 0; k < 8; k++) {
      const g = new THREE.Group();
      g.rotation.z = k * 45 * D2R;
      root.add(g);
      poleAngles.push(k * 45);
      const pole = part(poleGeo, M.steel);
      pole.position.set(1.64, 0, 0);
      g.add(pole);
      const coil = part(coilGeo, k % 2 === 0 ? coilAMat : coilBMat, { edges: false });
      coil.position.set(1.70, 0, 0);
      coil.scale.z = 1.55;
      g.add(coil);

      const pts = [
        new THREE.Vector3(1.16, 0, 0.74),
        new THREE.Vector3(1.80, 0, 0.74),
      ];
      const mat = new THREE.LineDashedMaterial({ color: HUES.blue, dashSize: 0.07, gapSize: 0.055, transparent: true, opacity: 0 });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
      line.computeLineDistances();
      g.add(line);
      const arrowMat = new THREE.MeshBasicMaterial({ color: HUES.blue, transparent: true, opacity: 0, depthWrite: false });
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.17, 12), arrowMat);
      arrow.position.set(1.44, 0, 0.74);
      arrow.visible = false;
      g.add(arrow);
      fieldMats.push({ mat, arrowMat, arrow, phase: k % 2 === 0 ? 'A' : 'B' });
    }

    /* ---------- 50-tooth rotor, magnet, shaft and marker ---------- */
    const rotor = new THREE.Group();
    root.add(rotor);
    const rotorCore = part(new THREE.CylinderGeometry(0.94, 0.94, 1.12, 48).rotateX(Math.PI / 2), M.dark);
    rotor.add(rotorCore);

    const toothGeo = new THREE.BoxGeometry(0.14, 0.085, 1.12);
    for (let k = 0; k < TEETH; k++) {
      const a = (k / TEETH) * Math.PI * 2;
      const tooth = part(toothGeo, M.steel, { edges: false, outline: false });
      tooth.position.set(Math.cos(a) * 1.055, Math.sin(a) * 1.055, 0);
      tooth.rotation.z = a;
      rotor.add(tooth);
    }

    const magnetRing = part(new THREE.TorusGeometry(0.43, 0.085, 12, 40), toon(HUES.red), { edges: false });
    magnetRing.position.z = 0.59;
    rotor.add(magnetRing);
    const magnetHub = part(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 32).rotateX(Math.PI / 2), toon(HUES.blue), { edges: false });
    magnetHub.position.z = 0.59;
    rotor.add(magnetHub);
    const rotorMark = kit.markLine(1.0, 0.02);
    rotorMark.position.z = 0.70;
    rotor.add(rotorMark);

    const shaft = part(new THREE.CylinderGeometry(0.13, 0.13, 2.25, 24).rotateX(Math.PI / 2), M.steel);
    shaft.position.z = 0.18;
    root.add(shaft);
    const bearing = part(new THREE.TorusGeometry(0.32, 0.105, 14, 36), M.dark);
    bearing.position.z = 0.88;
    root.add(bearing);
    const bearingInner = part(new THREE.TorusGeometry(0.17, 0.04, 10, 28), M.alloy, { edges: false });
    bearingInner.position.z = 0.99;
    root.add(bearingInner);

    /* ---------- current stream around the stator ---------- */
    const loopPts = [];
    for (let k = 0; k <= 90; k++) {
      const a = (k / 90) * Math.PI * 2;
      loopPts.push(new THREE.Vector3(Math.cos(a) * 2.43, Math.sin(a) * 2.43, 0.56));
    }
    const currentStream = stream(loopPts, HUES.blue, { count: 22, size: 5, parent: root });

    /* ---------- flash for step commutation ---------- */
    const spark = flash(0.46);
    spark.position.set(0, 0, 0.7);
    spark.material.opacity = 0;
    root.add(spark);

    const baseCopper = new THREE.Color('#e7c49c');
    const phaseHues = [new THREE.Color(HUES.blue), new THREE.Color(HUES.ochre), new THREE.Color(HUES.red), new THREE.Color(HUES.grey)];
    let lastTheta = state.theta ?? 0;

    function pose(theta) {
      const phi = mod(theta, CYCLE);
      const p = phaseIndex(phi);
      const activeColor = phaseHues[p];
      const aSign = coilSign(phi, 'A');
      const bSign = coilSign(phi, 'B');

      rotor.rotation.z = rotorAngle(theta);

      coilAMat.color.copy(baseCopper).lerp(aSign > 0 ? phaseHues[0] : phaseHues[2], Math.abs(aSign) * 0.9);
      coilBMat.color.copy(baseCopper).lerp(bSign > 0 ? phaseHues[1] : phaseHues[3], Math.abs(bSign) * 0.9);
      coilAMat.emissive.copy(aSign > 0 ? phaseHues[0] : phaseHues[2]);
      coilAMat.emissiveIntensity = Math.abs(aSign) * 0.45;
      coilBMat.emissive.copy(bSign > 0 ? phaseHues[1] : phaseHues[3]);
      coilBMat.emissiveIntensity = Math.abs(bSign) * 0.45;

      const activePhase = p % 2 === 0 ? 'A' : 'B';
      const activeSign = activePhase === 'A' ? aSign : bSign;
      fieldMats.forEach(({ mat, arrowMat, arrow, phase: fp }) => {
        const on = fp === activePhase && showField;
        mat.color.copy(activeColor);
        mat.opacity = on ? 0.78 : 0;
        arrowMat.color.copy(activeColor);
        arrowMat.opacity = on ? 0.9 : 0;
        arrow.visible = on;
        arrow.rotation.z = activeSign > 0 ? -Math.PI / 2 : Math.PI / 2;
      });

      let d = mod(theta - lastTheta + CYCLE / 2, CYCLE) - CYCLE / 2;
      lastTheta = theta;
      currentStream.advance((d / CYCLE) * 2.4);
      currentStream.mat.color.copy(activeColor);
      currentStream.mat.opacity = showCurrents ? 0.92 : 0;
      currentStream.points.visible = showCurrents;

      const pulsePos = (p + 0.5) * STEP_AT;
      const pulse = Math.max(0, 1 - Math.abs(phi - pulsePos) / 13);
      spark.position.set(Math.cos((p * 45 + 22.5) * D2R) * 1.35, Math.sin((p * 45 + 22.5) * D2R) * 1.35, 0.68);
      spark.material.opacity = pulse * 0.55;
      spark.scale.setScalar(0.25 + 0.65 * pulse);
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'carcasa') { showCasing = on; housing.visible = on; }
        if (key === 'campo') { showField = on; }
        if (key === 'corriente') { showCurrents = on; currentStream.points.visible = on; }
      },
      callouts: [
        { n: 1, name: 'Carcasa transparente', at: (v) => v.set(1.9, 1.65, 0.76) },
        { n: 2, name: 'Estator de 8 polos', at: (v) => v.set(2.1, -0.95, 0.35) },
        { n: 3, name: 'Bobina de fase A', at: (v) => v.set(-1.7, 0.42, 0.55) },
        { n: 4, name: 'Bobina de fase B', at: (v) => v.set(1.28, 1.42, 0.55) },
        { n: 5, name: 'Rotor dentado · 50 dientes', at: (v) => v.set(0.78, 0.78, 0.62) },
        { n: 6, name: 'Imán permanente', at: (v) => v.set(-0.4, -0.36, 0.68) },
        { n: 7, name: 'Eje', at: (v) => v.set(0.1, 0.02, 1.18) },
        { n: 8, name: 'Rodamiento', at: (v) => v.set(0.32, 0.26, 0.96) },
        { n: 9, name: 'Bornera y cable', at: (v) => v.set(-1.55, -2.42, 0.82) },
        { n: 10, name: 'Entrehierro', at: (v) => v.set(1.18, 0.2, 0.6) },
      ],
      readouts: [
        {
          label: 'Secuencia', value: ({ s }) => {
            const phi = mod(s.theta, CYCLE);
            return `${['A+', 'B+', 'A−', 'B−'][phaseIndex(phi)]} · ${Math.round(stepRate(s.input))} pasos/s`;
          },
        },
        {
          label: 'Rotor', value: ({ s }) => `${rotorDeg(s.theta).toFixed(1)}° · 200 pasos/vuelta`,
        },
        {
          label: 'Bobina A', value: ({ s }) => {
            const sign = coilSign(mod(s.theta, CYCLE), 'A');
            return sign ? `${sign > 0 ? '+' : '−'}${RATED_CURRENT.toFixed(2)} A` : '0.00 A';
          },
        },
        {
          label: 'Bobina B', value: ({ s }) => {
            const sign = coilSign(mod(s.theta, CYCLE), 'B');
            return sign ? `${sign > 0 ? '+' : '−'}${RATED_CURRENT.toFixed(2)} A` : '0.00 A';
          },
        },
      ],
    };
  },
};
