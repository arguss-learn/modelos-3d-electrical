/* =========================================================================
   Mechanism: 14 V DC SPST relay.
   The coil pulls a hinged armature against a return spring. The armature
   closes the 30-87 contact and lights a lamp. A flyback diode protects the
   coil when the control circuit opens.
   Driver variable theta = degrees of one operate-release cycle.
   Everything is closed-form from theta. No wall-clock time in pose().
   ========================================================================= */
import { HUES, mod, clamp01, smooth } from '../kit.js';

// ---------- electrical and mechanical constants ----------
const CYCLE = 360;
const V_MAX = 16;                        // slider range, volts
const V_NOM = 14;                        // coil rating, volts DC
const R_COIL = 85;                       // coil resistance, ohms
const I_NOM = (V_NOM / R_COIL) * 1000;   // nominal coil current, mA
const ON0 = 90, ON1 = 270;               // control switch closed window, degrees
const RISE_TAU = 4.9;                    // coil current rise, normalized time
const DECAY_TAU = 3.55;                  // flyback decay after the switch opens
const SPRING = 0.39;                     // return-spring force, normalized
const ARM_ANGLE = 0.10;                  // armature travel, radians
const CONTACT_REST_Y = 0.425;            // moving bridge height with coil off
const CONTACT_DROP = 0.315;              // bridge travel until the pads touch
const SPRING_REST = 2.2;                 // spring scale with coil off
const CLOSE_AT = 126;                    // nominal contact close, degrees
const OPEN_AT = 290;                     // nominal contact open, degrees

const voltsOf = (x) => V_MAX * x;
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
const forceNorm = (phi, s) => coilNorm(phi, s) ** 2;
const coilCurrent = (phi, s) => I_NOM * coilNorm(phi, s);
const travelAt = (phi, s) => {
  const ratio = forceNorm(phi, s) / SPRING;
  if (phi >= ON0 && phi < ON1) return smooth(0.95, 1.05, ratio); // pull-in
  if (phi >= ON1) {
    // Drop-out has a lower force threshold, but the armature can only fall
    // from where it actually reached. This keeps low voltages from snapping shut.
    const peak = voltsOf(s.input) / V_NOM;
    const reached = smooth(0.95, 1.05, (peak * peak) / SPRING);
    return Math.min(reached, smooth(0.45, 0.55, ratio));
  }
  return 0;
};
const contactClosed = (phi, s) => travelAt(phi, s) > 0.8;
const diodeOn = (phi, s) => phi >= ON1 && coilNorm(phi, s) > 0.02;

export default {
  id: 'rele-14v-dc',
  meta: {
    pageTitle: 'Cómo funciona un relé de 14 V DC',
    fig: 'Fig. 07',
    caption: 'Relé SPST · 14 V DC · bobina, armadura y contacto normalmente abierto',
    title: 'Cómo un <em>relé</em> de 14 V DC cierra un circuito',
    lede: 'Una bobina de 14 V DC crea un campo que vence el resorte y mueve la armadura. El contacto 30–87 se cierra y enciende la lámpara. Al cortar la corriente, el diodo protege la bobina y el resorte devuelve la armadura.',
    titleBlock: { title: 'Relé SPST 14 V DC', dwg: 'RELAY-14' },
    alt: 'Modelo 3D interactivo de un relé SPST de 14 V DC con bobina, núcleo, armadura, resorte, contacto normalmente abierto, diodo de protección y lámpara de carga',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 20,
  phases: [
    {
      name: 'Reposo', nick: 'sin corriente', list: 'OFF', short: 'REPOSO', key: 'Reposo',
      color: HUES.grey,
      text: 'La bobina está desconectada. La armadura queda arriba, el resorte vence y el contacto 30–87 está abierto. La lámpara no recibe corriente y el diodo queda bloqueado.',
    },
    {
      name: 'Atracción', nick: 'campo crece', list: 'ON', short: 'ATRAE', key: 'Atracción',
      color: HUES.blue,
      text: 'Se aplican 14 V a la bobina. La corriente crece y el campo magnético atrae la armadura. Hacia 126° la fuerza vence al resorte, la armadura baja y el contacto empieza a cerrar.',
    },
    {
      name: 'Retención', nick: 'contacto cerrado', list: '87', short: 'CONTACTO', key: 'Contacto',
      color: HUES.ochre,
      text: 'La armadura queda pegada al núcleo. El contacto 30–87 está cerrado y la lámpara enciende. La corriente se mantiene en unos 165 mA y el diodo queda bloqueado.',
    },
    {
      name: 'Retorno', nick: 'resorte', list: 'OFF', short: 'RETORNO', key: 'Retorno',
      color: HUES.red,
      text: 'Se corta la alimentación. El campo colapsa y el diodo conduce el pico inductivo. El resorte devuelve la armadura y el contacto abre hacia 290°; la lámpara se apaga.',
    },
  ],
  instances: { count: 1, label: 'Relé', short: 'Relé', offset: [0] },
  driver: {
    inputLabel: 'Tensión de bobina',
    inputHint: 'A 14 V la bobina vence el resorte y cierra el contacto. Por debajo de unos 9 V, la fuerza magnética no alcanza.',
    input: V_NOM / V_MAX,
    target: () => 30,                    // one cycle every 2 s at 1x, independent of voltage
    inputFormat: (x) => `${(V_MAX * x).toFixed(1)} V`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  speeds: [30, 8, 4, 1],
  speed: 8,
  gauge: {
    max: 200, red: 190, minor: 10, major: 50, label: 'BOBINA · mA', unit: 'mA',
    value: (s) => coilCurrent(mod(s.theta, CYCLE), s),
    readout: (v) => Math.round(v),
  },
  plot: {
    label: 'Fuerza magnética frente al ciclo', x: (phi) => phi / CYCLE,
    y: (phi, s) => forceNorm(phi, s), yUnit: 'fuerza',
    xTicks: ['0°', 'ciclo', '360°'], yMin: 0.9,
    ref: SPRING, refLabel: 'resorte',
  },
  chart: {
    label: 'Ciclo de conmutación',
    note: 'Arrastra para recorrer el ciclo. La armadura se mueve cuando la fuerza magnética vence al resorte.',
    markers: [
      { at: 90, kind: 'tick' },
      { at: 126, kind: 'spark' },
      { at: 270, kind: 'tick' },
      { at: 290, kind: 'tick' },
    ],
  },
  layers: [
    { key: 'carcasa', label: 'Carcasa', on: true },
    { key: 'campo', label: 'Campo', on: true },
    { key: 'corriente', label: 'Corriente', on: true },
  ],
  view: {
    target: [0.45, -0.15, 0.15], dir: [3.4, 2.4, 8],
    radius: 3.7, radiusFigure: 3.45, radiusCompact: 4.3,
    minDist: 4.2, maxDist: 32,
    box: [[-2.7, -2.35, -1.0], [4.15, 1.8, 1.1]],
  },
  compactCallouts: [1, 2, 3, 4, 5, 9, 11],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, xCyl, springGeometry, flash, stream, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    let showCasing = state.layers?.carcasa !== false;
    let showField = state.layers?.campo !== false;
    let showCurrents = state.layers?.corriente !== false;

    /* ---------- base, terminals, transparent housing ---------- */
    const base = part(new THREE.BoxGeometry(5.0, 0.34, 1.7), M.dark);
    base.position.set(0, -1.55, 0);
    root.add(base);
    const bottom = part(new THREE.BoxGeometry(5.2, 0.10, 1.9), M.alloy);
    bottom.position.set(0, -1.74, 0);
    root.add(bottom);
    const housing = ghost(new THREE.BoxGeometry(5.0, 2.8, 1.8));
    housing.position.set(0, -0.02, 0);
    housing.visible = showCasing;
    root.add(housing);

    const terminal = (x, z = 0.35) => {
      const pin = part(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 16), M.copper);
      pin.position.set(x, -2.02, z);
      root.add(pin);
      const collar = part(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 16), M.steel);
      collar.position.set(x, -1.72, z);
      root.add(collar);
    };
    [-1.5, -0.6, 0.65, 1.55].forEach((x) => terminal(x));

    /* ---------- coil, core and bobbin ---------- */
    const core = part(new THREE.CylinderGeometry(0.27, 0.27, 1.8, 32), M.dark);
    core.position.set(-0.9, -0.25, 0);
    root.add(core);

    const winding = part(springGeometry(0.5, 11, 0.028), M.copper, { edges: false, outline: false });
    winding.position.set(-0.9, -1.05, 0);
    winding.scale.y = 1.15;
    root.add(winding);
    [-1.12, 0.12].forEach((y) => {
      const flange = part(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 32), M.ceramic);
      flange.position.set(-0.9, y, 0);
      root.add(flange);
    });

    const wire = (pts, color) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      root.add(part(new THREE.TubeGeometry(curve, 24, 0.026, 8), toon(color), { edges: false, outline: false }));
      return curve;
    };
    wire([
      new THREE.Vector3(-1.32, -1.05, 0.22),
      new THREE.Vector3(-1.55, -1.3, 0.38),
      new THREE.Vector3(-1.5, -1.7, 0.35),
    ], HUES.blue);
    wire([
      new THREE.Vector3(-0.52, 0.02, 0.22),
      new THREE.Vector3(-0.35, -0.8, 0.42),
      new THREE.Vector3(-0.6, -1.7, 0.35),
    ], HUES.blue);

    /* ---------- hinge, armature and pole face ---------- */
    const support = part(new THREE.BoxGeometry(0.18, 2.3, 0.45), M.steel);
    support.position.set(-2.05, -0.3, 0);
    root.add(support);
    const hinge = part(new THREE.CylinderGeometry(0.1, 0.1, 0.62, 16).rotateX(Math.PI / 2), M.steel);
    hinge.position.set(-2.05, 0.95, 0);
    root.add(hinge);

    const armature = new THREE.Group();
    armature.position.set(-2.05, 0.95, 0);
    root.add(armature);
    const beam = part(new THREE.BoxGeometry(3.6, 0.12, 0.32).translate(1.8, 0, 0), M.steel);
    armature.add(beam);
    const pole = part(new THREE.BoxGeometry(0.65, 0.10, 0.65), M.alloy);
    pole.position.set(1.15, -0.12, 0);
    armature.add(pole);

    /* ---------- movable bridge and fixed contacts ---------- */
    const contactGroup = new THREE.Group();
    contactGroup.position.set(1.1, CONTACT_REST_Y, 0);
    root.add(contactGroup);
    const bridge = part(new THREE.BoxGeometry(1.5, 0.10, 0.32), M.copper);
    contactGroup.add(bridge);
    const link = part(new THREE.CylinderGeometry(0.045, 0.045, 0.525, 12), M.steel);
    link.position.y = 0.2625;
    contactGroup.add(link);
    [0.65, 1.55].forEach((x) => {
      const pad = part(new THREE.BoxGeometry(0.24, 0.06, 0.30), M.alloy);
      pad.position.set(x - 1.1, -0.08, 0);
      contactGroup.add(pad);
    });

    [0.65, 1.55].forEach((x) => {
      const post = part(new THREE.BoxGeometry(0.18, 1.30, 0.22), M.steel);
      post.position.set(x, -0.73, 0);
      root.add(post);
      const pad = part(new THREE.BoxGeometry(0.26, 0.08, 0.30), M.alloy);
      pad.position.set(x, -0.04, 0);
      root.add(pad);
    });

    /* ---------- return spring ---------- */
    const spring = part(springGeometry(0.09, 9, 0.012), M.steel, { edges: false, outline: false });
    spring.position.set(0.25, -1.35, 0.45);
    spring.scale.y = SPRING_REST;
    root.add(spring);

    /* ---------- flyback diode ---------- */
    const diode = new THREE.Group();
    diode.position.set(-1.2, -1.12, 0.55);
    root.add(diode);
    diode.add(part(xCyl(0.09, 0.55, 16), toon('#2a3140'), { edges: false }));
    const band = part(xCyl(0.095, 0.08, 16), M.alloy);
    band.position.x = -0.2;
    diode.add(band);
    wire([
      new THREE.Vector3(-1.5, -1.12, 0.55),
      new THREE.Vector3(-1.5, -1.4, 0.45),
      new THREE.Vector3(-1.5, -1.7, 0.35),
    ], HUES.grey);
    wire([
      new THREE.Vector3(-0.9, -1.12, 0.55),
      new THREE.Vector3(-0.7, -1.4, 0.45),
      new THREE.Vector3(-0.6, -1.7, 0.35),
    ], HUES.grey);
    const diodeGlow = flash(0.55);
    diodeGlow.position.set(0, 0, 0.12);
    diodeGlow.material.opacity = 0;
    diode.add(diodeGlow);

    /* ---------- load: lamp, wires and ground ---------- */
    const lamp = new THREE.Group();
    lamp.position.set(3.35, -0.55, 0.15);
    root.add(lamp);
    const lampBase = part(new THREE.CylinderGeometry(0.22, 0.26, 0.35, 20), M.dark);
    lampBase.position.y = -0.35;
    lamp.add(lampBase);
    const bulbMat = toon('#fff4cf', {
      transparent: true, opacity: 0.45, depthWrite: false,
      emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0,
    });
    const bulb = part(new THREE.SphereGeometry(0.32, 24, 16), bulbMat);
    bulb.position.y = 0.1;
    lamp.add(bulb);
    const filamentMat = toon(HUES.ochre, { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0 });
    const filament = part(new THREE.TorusGeometry(0.1, 0.012, 8, 24), filamentMat, { edges: false, outline: false });
    filament.position.y = 0.1;
    lamp.add(filament);
    const lampGlow = flash(1.3);
    lampGlow.position.y = 0.1;
    lampGlow.material.opacity = 0;
    lamp.add(lampGlow);

    const loadPts = [
      new THREE.Vector3(1.55, -1.7, 0.35),
      new THREE.Vector3(2.05, -1.15, 0.55),
      new THREE.Vector3(2.8, -0.9, 0.45),
      new THREE.Vector3(3.2, -0.9, 0.15),
      new THREE.Vector3(3.35, -0.9, 0.15),
    ];
    const loadCurve = new THREE.CatmullRomCurve3(loadPts);
    root.add(part(new THREE.TubeGeometry(loadCurve, 30, 0.026, 8), toon(HUES.ochre), { edges: false, outline: false }));
    wire([
      new THREE.Vector3(3.35, -1.1, 0.15),
      new THREE.Vector3(3.35, -1.38, 0.15),
    ], HUES.grey);
    [0.28, 0.20, 0.12].forEach((w, i) => {
      const bar = part(new THREE.BoxGeometry(w, 0.025, 0.03), M.dark, { edges: false });
      bar.position.set(3.35, -1.42 - i * 0.07, 0.15);
      root.add(bar);
    });

    /* ---------- magnetic field loops ---------- */
    const fieldGroup = new THREE.Group();
    root.add(fieldGroup);
    const fieldMats = [];
    [[0.72, 1.15, -0.34], [0.88, 1.35, 0], [0.72, 1.15, 0.34]].forEach(([rx, ry, z]) => {
      const pts = [];
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        pts.push(new THREE.Vector3(-0.9 + Math.cos(a) * rx, -0.25 + Math.sin(a) * ry, z));
      }
      const mat = new THREE.LineDashedMaterial({ color: HUES.blue, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0 });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
      line.computeLineDistances();
      fieldMats.push(mat);
      fieldGroup.add(line);
    });

    /* ---------- current streams ---------- */
    const coilPts = [];
    for (let k = 0; k <= 96; k++) {
      const t = k / 96, a = t * Math.PI * 2 * 8;
      coilPts.push(new THREE.Vector3(-0.9 + Math.cos(a) * 0.52, -1.02 + t * 1.12, Math.sin(a) * 0.52));
    }
    const coilStream = stream(coilPts, HUES.blue, { count: 24, size: 5, parent: root });
    const loadStream = stream(loadPts, HUES.ochre, { count: 16, size: 5, parent: root });

    /* ---------- contact spark ---------- */
    const spark = flash(0.8);
    spark.position.set(1.1, -0.02, 0.35);
    spark.material.opacity = 0;
    root.add(spark);

    let lastTheta = state.theta ?? 0;

    /* ---------- pose: closed-form from theta ---------- */
    function pose(theta) {
      const phi = mod(theta, CYCLE);
      const travel = travelAt(phi, state);
      const closed = travel > 0.8;
      const current = coilNorm(phi, state);
      const diode = diodeOn(phi, state);

      armature.rotation.z = -ARM_ANGLE * travel;
      contactGroup.position.y = CONTACT_REST_Y - CONTACT_DROP * travel;
      spring.scale.y = SPRING_REST - 0.23 * travel;

      const fieldA = clamp01(current) * 0.78;
      fieldMats.forEach((m) => { m.opacity = fieldA; });
      fieldGroup.visible = showField && fieldA > 0.005;

      let d = mod(theta - lastTheta + CYCLE / 2, CYCLE) - CYCLE / 2;
      lastTheta = theta;
      coilStream.advance((d / CYCLE) * 3);
      loadStream.advance((d / CYCLE) * 3);
      coilStream.mat.opacity = clamp01(current) * 0.9;
      loadStream.mat.opacity = closed ? 0.9 : 0;
      coilStream.points.visible = showCurrents && current > 0.02;
      loadStream.points.visible = showCurrents && closed;

      bulbMat.emissiveIntensity = closed ? 0.9 : 0;
      filamentMat.emissiveIntensity = closed ? 1.2 : 0;
      filamentMat.color.set(closed ? '#fff3c4' : HUES.ochre);
      lampGlow.material.opacity = closed ? 0.72 : 0;

      diodeGlow.material.opacity = diode ? 0.65 : 0;

      const pulse = (center) => Math.max(0, 1 - Math.abs(phi - center) / 9);
      const sparkPulse = Math.max(pulse(CLOSE_AT), pulse(OPEN_AT));
      spark.material.opacity = sparkPulse * 0.9;
      spark.scale.setScalar(0.35 + 0.65 * sparkPulse);
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'carcasa') { showCasing = on; housing.visible = on; }
        if (key === 'campo') { showField = on; fieldGroup.visible = on; }
        if (key === 'corriente') { showCurrents = on; }
      },
      callouts: [
        { n: 1, name: 'Bobina de 14 V DC', at: (v) => v.set(-1.5, -0.35, 0.55) },
        { n: 2, name: 'Núcleo de hierro', at: (v) => v.set(-0.9, 0.56, 0.15) },
        { n: 3, name: 'Armadura móvil', at: (v) => armature.localToWorld(v.set(2.3, 0.1, 0.3)) },
        { n: 4, name: 'Resorte de retorno', at: (v) => v.set(0.25, -0.45, 0.55) },
        { n: 5, name: 'Contacto móvil', at: (v) => contactGroup.localToWorld(v.set(0, 0, 0.3)) },
        { n: 6, name: 'Contacto fijo 87', at: (v) => v.set(1.55, -0.02, 0.3) },
        { n: 7, name: 'Terminal 30', at: (v) => v.set(0.65, -2.05, 0.4) },
        { n: 8, name: 'Terminales 85/86', at: (v) => v.set(-1.05, -2.05, 0.4) },
        { n: 9, name: 'Diodo de protección', at: (v) => v.set(-1.2, -1.0, 0.68) },
        { n: 10, name: 'Carcasa transparente', at: (v) => v.set(2.3, 0.85, 0.8) },
        { n: 11, name: 'Lámpara de carga', at: (v) => v.set(3.35, -0.35, 0.3) },
      ],
      readouts: [
        {
          label: 'Bobina', value: ({ s }) => {
            const phi = mod(s.theta, CYCLE);
            return `${voltsOf(s.input).toFixed(1)} V · ${Math.round(coilCurrent(phi, s))} mA`;
          },
        },
        {
          label: 'Armadura', value: ({ s }) => {
            const on = travelAt(mod(s.theta, CYCLE), s) > 0.8;
            return { text: on ? 'atraída' : 'reposo', cls: on ? 'on' : '' };
          },
        },
        {
          label: 'Contacto 30–87', value: ({ s }) => {
            const on = contactClosed(mod(s.theta, CYCLE), s);
            return { text: on ? 'cerrado' : 'abierto', cls: on ? 'on' : '' };
          },
        },
        {
          label: 'Diodo', value: ({ s }) => {
            const on = diodeOn(mod(s.theta, CYCLE), s);
            return { text: on ? 'conduce' : 'bloqueado', cls: on ? 'hot' : '' };
          },
        },
      ],
    };
  },
};
