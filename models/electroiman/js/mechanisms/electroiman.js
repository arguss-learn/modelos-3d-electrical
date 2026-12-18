/* =========================================================================
   Mechanism: U-core lifting electromagnet (solenoid) with guided armature.
   24 V DC coils magnetise a laminated iron yoke. Magnetic force closes the
   air gap and lifts a hanger with slotted weights. Current rises and decays
   with the electrical cycle; the armature moves only when force beats load.
   Driver variable theta = degrees of one attract-release cycle.
   Everything is closed-form from theta plus the two sliders.
   ========================================================================= */
import { HUES, mod, clamp01, smooth } from '../kit.js';

const CYCLE = 360;
const V_MAX = 24;                         // coil voltage range, V DC
const V_NOM = 24;                         // coil rated voltage, V DC
const R_COIL = 12;                        // coil resistance, ohms (2 A, 48 W)
const I_NOM = V_NOM / R_COIL;             // rated coil current, A
const TURNS = 1000;                       // total turns (two 500-turn coils)
const NI_NOM = TURNS * I_NOM;             // rated magnetomotive force, A-turn
const MU0 = 4e-7 * Math.PI;               // vacuum permeability, H/m
const B_SAT = 1.4;                        // iron saturation flux density, T
const A_TOTAL = 1.0e-4;                   // two pole faces, m2 total
const LC_MU = 0.0004;                     // core reluctance equivalent length, m
const G_OPEN = 0.001;                     // open air gap per side, m (1.0 mm)
const G_CLOSE = 0.00015;                  // working air gap at stop, m (0.15 mm)
const GRAV = 9.81;                        // m/s2
const ARM_WEIGHT = 2.0;                   // armature + hook weight, N (~0.2 kg)
const LOAD_MAX = 5;                       // hanger load range, kg
const ON0 = 60, ON1 = 285;                // coil supply window, cycle degrees
const RISE_RATE = 4.0;                    // current rise, normalized ON time
const DECAY_RATE = 5.0;                   // current decay after cutoff
const TRAVEL_DEG = 20;                    // degrees for the armature to pull in
const DROP_DEG = 16;                      // degrees for the armature to fall back
const LIFT_SCENE = 0.30;                  // scene travel for full pull-in

const voltsOf = (x) => V_MAX * x;
const loadOf = (x) => LOAD_MAX * x;
const loadForce = (kg) => GRAV * kg + ARM_WEIGHT;
const bAt = (gap, c) => Math.min(B_SAT, MU0 * NI_NOM * c / (2 * gap + LC_MU));
const forceAt = (gap, c) => { const B = bAt(gap, c); return B * B * A_TOTAL / (2 * MU0); };
const F_OPEN = forceAt(G_OPEN, 1);        // force at 1 mm gap, rated current, N
const F_TOP_RAW = (() => {                // top-gap force per c^2 before saturation, N
  const B = MU0 * NI_NOM / (2 * G_CLOSE + LC_MU);
  return B * B * A_TOTAL / (2 * MU0);
})();

const coilNorm = (phi, s) => {
  const peak = voltsOf(s.input) / V_NOM;
  if (phi >= ON0 && phi < ON1) {
    const t = (phi - ON0) / (ON1 - ON0);
    return peak * (1 - Math.exp(-RISE_RATE * t));
  }
  if (phi >= ON1) {
    const t = (phi - ON1) / (CYCLE - ON1);
    return peak * Math.exp(-DECAY_RATE * t);
  }
  return 0;
};
/** Pickup point for the set voltage and load, or null if the armature never lifts. */
const pickup = (s) => {
  const peak = voltsOf(s.input) / V_NOM;
  if (peak <= 0) return null;
  const fLoad = loadForce(loadOf(s.inputs?.load ?? 0.4));
  const cPick = Math.sqrt(fLoad / F_OPEN);
  const cEnd = peak * (1 - Math.exp(-RISE_RATE));
  if (cPick > cEnd) return null;
  const tPick = -Math.log(1 - cPick / peak) / RISE_RATE;
  const phiPick = ON0 + tPick * (ON1 - ON0);
  if (phiPick > ON1 - TRAVEL_DEG) return null;
  return { peak, fLoad, phiPick };
};
/** 0 closed at rest, 1 pulled against the poles. Snap action, closed-form. */
const liftAt = (phi, s) => {
  const pk = pickup(s);
  if (!pk) return 0;
  const { peak, fLoad, phiPick } = pk;
  if (phi < phiPick) return 0;
  if (phi < phiPick + TRAVEL_DEG) return smooth(phiPick, phiPick + TRAVEL_DEG, phi);
  if (phi < ON1) return 1;
  const cHold = Math.sqrt(fLoad / F_TOP_RAW);   // weight = raw top-gap force; the 78 N lift cap stays above it
  const tDrop = Math.log(peak / cHold) / DECAY_RATE;
  const phiDrop = ON1 + Math.min(1, Math.max(0, tDrop)) * (CYCLE - ON1);
  if (phi < phiDrop) return 1;
  if (phi < phiDrop + DROP_DEG) return 1 - smooth(phiDrop, phiDrop + DROP_DEG, phi);
  return 0;
};
const solve = (phi, s) => {
  const c = coilNorm(phi, s);
  const V = voltsOf(s.input);
  const loadKg = loadOf(s.inputs?.load ?? 0.4);
  const fLoad = loadForce(loadKg);
  const open = liftAt(phi, s);
  const gap = G_OPEN - (G_OPEN - G_CLOSE) * open;
  const B = bAt(gap, c);
  const force = B * B * A_TOTAL / (2 * MU0);
  return { c, V, I: c * I_NOM, loadKg, fLoad, open, gap, B, force };
};
const phaseAt = (phi) => {
  if (phi < 60) return 0;
  if (phi < 120) return 1;
  if (phi < 150) return 2;
  if (phi < 285) return 3;
  return 4;
};
// The five phase names stay put; the copy adapts to voltage and load so it never
// claims a lift or a hold the slider settings cannot deliver.
const PHASE_TEXT = {
  1: (s) => {
    const q = solve(mod(s.theta, CYCLE), s);
    if (q.open >= 0.999) return 'A los 60° se aplica tensión. La corriente crece y el núcleo se imanta. Con poca carga la fuerza ya venció el peso: la armadura se pegó a los polos.';
    if (q.open > 0) return 'A los 60° se aplica tensión. La corriente crece y el núcleo se imanta. Con poca carga la fuerza ya vence el peso: la armadura está subiendo.';
    if (!pickup(s)) return 'A los 60° se aplica tensión. La corriente crece y el núcleo se imanta, pero la fuerza magnética no vence el peso de la armadura y las pesas.';
    return 'A los 60° se aplica tensión. La corriente crece y el núcleo se imanta. La fuerza magnética crece; todavía no vence el peso de la armadura y las pesas.';
  },
  2: (s) => {
    const q = solve(mod(s.theta, CYCLE), s);
    if (!pickup(s)) return 'La carga es demasiada para la corriente disponible: la fuerza magnética no vence el peso y la armadura no sube.';
    if (q.open >= 0.999) return 'La armadura ya se pegó a los polos durante la imantación. La corriente sigue creciendo y la fuerza de sujeción aumenta.';
    if (q.open > 0) return 'La armadura sube hacia los polos. Al reducirse el entrehierro el campo se concentra y la fuerza crece: la armadura se pega de golpe.';
    return 'La corriente sigue creciendo y la fuerza se acerca al peso de la carga: en cuanto lo vence, la armadura sube de golpe hacia los polos.';
  },
  3: (s) => {
    const q = solve(mod(s.theta, CYCLE), s);
    if (!pickup(s)) return 'La fuerza magnética no vence el peso de la armadura y las pesas: el entrehierro sigue abierto y la armadura no sube.';
    if (q.open >= 0.999) return 'La armadura queda contra los polos con el entrehierro mínimo. La corriente mantiene la fuerza de sujeción y el gancho sostiene la carga.';
    if (q.open > 0) return 'La armadura sube hacia los polos: al cerrarse el entrehierro la fuerza crece hasta pegarla contra el núcleo.';
    return 'La corriente sigue creciendo y la fuerza se acerca al peso de la carga; la armadura todavía no se ha despegado.';
  },
  4: (s) => {
    const q = solve(mod(s.theta, CYCLE), s);
    if (!pickup(s)) return 'A los 285° se corta la alimentación y la corriente decae, pero la armadura nunca llegó a subir: sigue apoyada con el entrehierro de 1,0 mm.';
    if (q.open >= 0.999) return 'A los 285° se corta la alimentación. La corriente decae; la armadura sigue pegada mientras la fuerza supera el peso.';
    if (q.open > 0) return 'La fuerza ya no vence el peso: la armadura cae y el entrehierro vuelve a 1,0 mm.';
    return 'La armadura y las pesas descansan en el tope inferior; el entrehierro vuelve a 1,0 mm y el campo se apaga.';
  },
};

export default {
  id: 'electroiman',
  meta: {
    pageTitle: 'Cómo funciona un electroimán (solenoide) de 24 V DC',
    fig: 'Fig. 12',
    caption: 'Electroimán de herradura · armadura guiada · 24 V DC · carga hasta 5 kg',
    title: 'Cómo un <em>electroimán</em> atrae su armadura',
    lede: 'La corriente en las bobinas imanta el núcleo de hierro. La armadura se pega a los polos y levanta el gancho con las pesas. Cuanto menor es el entrehierro, más fuerte es la atracción: por eso la armadura se pega de golpe y sostiene la carga con poca corriente.',
    titleBlock: { title: 'Electroimán de herradura 24 V DC', dwg: 'MAG-24' },
    alt: 'Modelo 3D interactivo de un electroimán de herradura de 24 V DC: núcleo de hierro laminado en U, dos bobinas de excitación, armadura plana guiada por columnas, entrehierro visible, gancho con pesas de carga, fuente de alimentación y líneas de campo magnético',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 20,
  bounds: () => [0, ON0, 120, 150, ON1],
  phaseAt,
  phases: [
    {
      name: 'Reposo', nick: 'sin corriente', list: 'OFF', short: 'REPOSO', key: 'Reposo',
      color: HUES.grey,
      text: 'La bobina está sin tensión. La armadura y las pesas descansan en el tope inferior; el entrehierro es de 1,0 mm y no hay fuerza magnética.',
    },
    {
      name: 'Imantación', nick: 'el campo crece', list: 'ON', short: 'IMANTA', key: 'Imantación',
      color: HUES.blue,
      text: PHASE_TEXT[1],
    },
    {
      name: 'Atracción', nick: 'la fuerza vence', list: 'SUBE', short: 'ATRAE', key: 'Atracción',
      color: HUES.ochre,
      text: PHASE_TEXT[2],
    },
    {
      name: 'Sujeción', nick: 'armadura pegada', list: 'SUJETA', short: 'SUJETA', key: 'Sujeción',
      color: HUES.blue,
      text: PHASE_TEXT[3],
    },
    {
      name: 'Caída', nick: 'el peso la separa', list: 'CAE', short: 'CAÍDA', key: 'Caída',
      color: HUES.red,
      text: PHASE_TEXT[4],
    },
  ],
  instances: { count: 1, label: 'Electroimán', short: 'Imán', offset: [0] },
  driver: {
    inputLabel: 'Tensión de bobina',
    inputHint: 'A 24 V la armadura levanta hasta ≈4 kg. Con menos tensión la carga máxima baja: a 12 V es ≈0,9 kg.',
    input: 1.0,
    target: () => 30,                    // one cycle every 2 s at 1x, independent of voltage
    inputFormat: (x) => `${voltsOf(x).toFixed(1)} V`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  inputs: [
    {
      key: 'load', label: 'Carga colgante', input: 2 / LOAD_MAX,
      format: (x) => `${loadOf(x).toFixed(1)} kg`,
      hint: 'Pesas de 0,5 kg colgadas del gancho, de 0 a 5 kg. La armadura y el gancho suman 0,2 kg. A 12 V la carga máxima es ≈0,9 kg.',
    },
  ],
  speeds: [30, 8, 4, 1],
  speed: 8,
  gauge: {
    max: 80, red: 70, minor: 4, major: 20, label: 'FUERZA MAGNÉTICA · N', unit: 'N',
    value: (s) => solve(mod(s.theta, CYCLE), s).force,
    readout: (v) => v.toFixed(1),
  },
  plot: {
    label: 'Fuerza frente a entrehierro',
    draw(ctx, W, H, state, { INK_HEX, PAPER_HEX }) {
      const padL = 68, padB = 56, padT = 18, padR = 18;
      const pw = W - padL - padR, ph = H - padB - padT;
      const GAP_MAX = G_OPEN * 1000;       // 1.0 mm
      const F_MAX = 80;                    // N
      const X = (g) => padL + pw * clamp01(g / GAP_MAX);
      const Y = (f) => H - padB - ph * clamp01(f / F_MAX);
      const q = solve(mod(state.theta, CYCLE), state);

      // grid
      ctx.strokeStyle = 'rgba(22,27,38,.14)';
      ctx.lineWidth = 1;
      for (const fv of [20, 40, 60, 80]) {
        ctx.beginPath(); ctx.moveTo(padL, Y(fv)); ctx.lineTo(W - padR, Y(fv)); ctx.stroke();
      }
      for (const gv of [0.25, 0.5, 0.75, 1.0]) {
        ctx.beginPath(); ctx.moveTo(X(gv), padT); ctx.lineTo(X(gv), H - padB); ctx.stroke();
      }

      // axes
      ctx.strokeStyle = 'rgba(22,27,38,.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB);
      ctx.stroke();

      // ticks and labels
      ctx.fillStyle = 'rgba(22,27,38,.62)';
      ctx.font = '500 19px Geist Mono';
      ctx.textAlign = 'right';
      for (const fv of [0, 20, 40, 60, 80]) ctx.fillText(String(fv), padL - 8, Y(fv) + 6);
      ctx.textAlign = 'center';
      for (const [gv, txt] of [[0, '0'], [0.25, '0.25'], [0.5, '0.5'], [0.75, '0.75'], [1, '1.0']]) ctx.fillText(txt, X(gv), H - padB + 21);
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.fillText('entrehierro · mm', padL + pw / 2, H - 9);
      ctx.save();
      ctx.translate(18, padT + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText('fuerza · N', 0, 0);
      ctx.restore();

      // load line (weight of armature + hanger weights)
      const yLoad = Y(q.fLoad);
      ctx.save();
      ctx.strokeStyle = HUES.ochre;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(padL, yLoad); ctx.lineTo(W - padR, yLoad); ctx.stroke();
      ctx.restore();
      const loadTxt = `carga ${q.fLoad.toFixed(1)} N`;
      ctx.font = '500 18px Geist Mono';
      ctx.fillStyle = 'rgba(160,102,0,.92)';
      ctx.textAlign = 'right';
      ctx.fillText(loadTxt, W - padR - 4, yLoad - 7);

      // F-g curve for the instantaneous coil current
      ctx.strokeStyle = HUES.blue;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const N = 90;
      for (let k = 0; k <= N; k++) {
        const g = G_CLOSE + (G_OPEN - G_CLOSE) * k / N;
        const x = X(g * 1000), y = Y(forceAt(g, q.c));
        k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // operating point
      const px = X(q.gap * 1000), py = Y(q.force);
      ctx.fillStyle = PAPER_HEX;
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK_HEX;
      ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();

      // operating point annotation
      const txt = `${q.force.toFixed(1)} N`;
      ctx.font = '500 19px Geist Mono';
      const tw = ctx.measureText(txt).width;
      const placeLeft = px + 14 + tw > W - padR;
      ctx.textAlign = placeLeft ? 'right' : 'left';
      const tx = placeLeft ? px - 12 : px + 12;
      let ty = py - 16;
      if (ty < padT + 16) ty = py + 27;
      ctx.fillStyle = INK_HEX;
      ctx.fillText(txt, tx, ty);
    },
  },
  chart: {
    label: 'Ciclo de atracción · 5 fases',
    note: 'Arrastra para recorrer el ciclo. La bobina recibe tensión entre 60° y 285°; la armadura sube cuando la fuerza vence el peso y cae cuando la corriente decae.',
    markers: [
      { at: 60, kind: 'tick' },
      { at: 120, kind: 'spark' },
      { at: 150, kind: 'tick' },
      { at: 285, kind: 'tick' },
      { at: 309, kind: 'tick' },
    ],
  },
  layers: [
    { key: 'nucleo', label: 'Núcleo', on: true },
    { key: 'bobina', label: 'Bobina', on: true },
    { key: 'armadura', label: 'Armadura', on: true },
    { key: 'campo', label: 'Campo', on: true },
  ],
  view: {
    target: [-0.85, 0.02, 0.15], dir: [1.30, 2.0, 9],
    radius: 3.45, radiusFigure: 3.15, radiusCompact: 3.3,
    minDist: 2.5, maxDist: 30,
    box: [[-3.9, -1.95, -0.55], [1.55, 1.92, 1.25]],
  },
  compactCallouts: [1, 3, 4, 8, 12],

  build(kit, { state }) {
    const { THREE, part, toon, M, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      nucleo: state.layers?.nucleo !== false,
      bobina: state.layers?.bobina !== false,
      armadura: state.layers?.armadura !== false,
      campo: state.layers?.campo !== false,
    };

    /* ---------- palette and key positions ---------- */
    const PZ = 0.15;
    const PX = 1.06;
    const coreMat = toon('#b8c3d0');
    const coreMat2 = toon('#ccd6e1');
    const poleMat = toon('#8f9baa');
    const plateMat = toon('#c3ccd8');
    const weightA = toon('#586270');
    const weightB = toon('#707c8c');

    /* ---------- base bench ---------- */
    const base = part(new THREE.BoxGeometry(6.5, 0.20, 2.5), M.dark);
    base.position.set(-0.75, -1.76, PZ);
    root.add(base);
    const baseTop = part(new THREE.BoxGeometry(6.6, 0.08, 2.6), M.alloy);
    baseTop.position.set(-0.75, -1.62, PZ);
    root.add(baseTop);

    /* ---------- fixed frame: pedestals, guide columns, top crossbar ---------- */
    const COL_BOT = -0.90, COL_TOP = 1.60;
    const colH = COL_TOP - COL_BOT;
    [-PX, PX].forEach((x) => {
      const ped = part(new THREE.BoxGeometry(0.58, 0.66, 0.92), M.dark);
      ped.position.set(x, -1.28, PZ);
      root.add(ped);
      const cap = part(new THREE.BoxGeometry(0.64, 0.08, 0.98), M.alloy);
      cap.position.set(x, -0.92, PZ);
      root.add(cap);
      const col = part(new THREE.CylinderGeometry(0.07, 0.07, colH, 20), M.steel);
      col.position.set(x, (COL_TOP + COL_BOT) / 2, PZ);
      root.add(col);
      const foot = part(new THREE.CylinderGeometry(0.11, 0.11, 0.10, 20), M.dark);
      foot.position.set(x, COL_BOT + 0.05, PZ);
      root.add(foot);
    });
    const bar = part(new THREE.BoxGeometry(2.58, 0.18, 0.55), M.dark);
    bar.position.set(0, 1.69, PZ);
    root.add(bar);
    const barCap = part(new THREE.BoxGeometry(2.64, 0.06, 0.60), M.alloy);
    barCap.position.set(0, 1.79, PZ);
    root.add(barCap);

    /* ---------- laminated U-core (nucleo) ---------- */
    const coreGroup = new THREE.Group();
    root.add(coreGroup);
    const Z_OFFS = [-0.198, 0, 0.198];
    const addSlab = (w, h, x, y, k, mat) => {
      const p = part(new THREE.BoxGeometry(w, h, 0.19), mat);
      p.position.set(x, y, PZ + Z_OFFS[k]);
      coreGroup.add(p);
    };
    Z_OFFS.forEach((_, k) => {
      const mat = k === 1 ? coreMat2 : coreMat;
      addSlab(1.52, 0.30, 0, 1.36, k, mat);            // yoke
      addSlab(0.30, 1.00, -0.61, 0.71, k, mat);        // left leg
      addSlab(0.30, 1.00, 0.61, 0.71, k, mat);         // right leg
    });
    [-0.61, 0.61].forEach((x) => {
      const pole = part(new THREE.BoxGeometry(0.34, 0.055, 0.64), poleMat);
      pole.position.set(x, 0.2575, PZ);
      coreGroup.add(pole);
    });
    [-0.45, 0.45].forEach((x) => {
      const bracket = part(new THREE.BoxGeometry(0.18, 0.20, 0.56), M.steel);
      bracket.position.set(x, 1.55, PZ);
      coreGroup.add(bracket);
    });

    /* ---------- two excitation coils (bobina) ---------- */
    const coilGroup = new THREE.Group();
    root.add(coilGroup);
    const coilMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0 });
    const ringGeo = new THREE.TorusGeometry(0.31, 0.052, 10, 30).rotateX(Math.PI / 2);
    const collarGeo = new THREE.TorusGeometry(0.325, 0.045, 8, 30).rotateX(Math.PI / 2);
    [-0.61, 0.61].forEach((x) => {
      for (let k = 0; k < 6; k++) {
        const r = part(ringGeo, coilMat);
        r.position.set(x, 0.55 + k * 0.095, PZ);
        coilGroup.add(r);
      }
      [0.49, 1.12].forEach((y) => {
        const c = part(collarGeo, M.dark);
        c.position.set(x, y, PZ);
        coilGroup.add(c);
      });
    });

    /* ---------- supply box, knob, LED and wires ---------- */
    const boxX = -2.65, boxY = -1.30, boxZ = 0.66;
    const box = part(new THREE.BoxGeometry(0.82, 0.52, 0.55), M.dark);
    box.position.set(boxX, boxY, boxZ);
    root.add(box);
    const face = part(new THREE.BoxGeometry(0.72, 0.38, 0.04), toon('#e8edf4'));
    face.position.set(boxX, boxY + 0.01, boxZ + 0.285);
    root.add(face);
    const ledMat = toon('#8a96a8', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0 });
    const led = part(new THREE.SphereGeometry(0.055, 16, 10), ledMat, { edges: false });
    led.position.set(boxX + 0.24, boxY + 0.06, boxZ + 0.31);
    root.add(led);
    const knob = part(new THREE.CylinderGeometry(0.10, 0.10, 0.06, 20).rotateX(Math.PI / 2), toon('#465a7a'));
    knob.position.set(boxX - 0.12, boxY + 0.02, boxZ + 0.31);
    root.add(knob);
    const boxLabel = part(new THREE.BoxGeometry(0.28, 0.055, 0.02), toon('#465a7a'), { edges: false });
    boxLabel.position.set(boxX - 0.10, boxY - 0.11, boxZ + 0.31);
    root.add(boxLabel);

    const wireTube = (pts, color) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const w = part(new THREE.TubeGeometry(curve, 48, 0.028, 8, false), toon(color), { edges: false, outline: false });
      root.add(w);
    };
    const termGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.15, 12);
    const terminal = (x, color) => {
      const post = part(termGeo, toon(color));
      post.position.set(x, 1.15, 0.47);
      coilGroup.add(post);
    };
    terminal(-0.61, HUES.red);
    terminal(0.61, '#2f6fd0');
    wireTube([
      [boxX + 0.10, -1.05, boxZ], [boxX + 0.16, -0.55, 0.86], [-1.95, 0.35, 0.66],
      [-1.20, 1.00, 0.52], [-0.61, 1.14, 0.47],
    ], HUES.red);
    wireTube([
      [boxX - 0.12, -1.05, boxZ], [boxX - 0.34, -0.20, 0.90], [-1.45, 0.72, 0.72],
      [-0.25, 1.28, 0.58], [0.61, 1.14, 0.47],
    ], '#2f6fd0');

    /* ---------- guided armature, hanger and slotted weights (armadura) ---------- */
    const armatureGroup = new THREE.Group();
    root.add(armatureGroup);
    const plate = part(new THREE.BoxGeometry(1.90, 0.20, 0.58), plateMat);
    plate.position.set(0, -0.24, PZ);
    armatureGroup.add(plate);
    [-0.61, 0.61].forEach((x) => {
      const pad = part(new THREE.BoxGeometry(0.36, 0.03, 0.58), poleMat);
      pad.position.set(x, -0.125, PZ);
      armatureGroup.add(pad);
    });
    [-PX, PX].forEach((x) => {
      const bush = part(new THREE.CylinderGeometry(0.115, 0.115, 0.18, 20), toon('#b0894f'));
      bush.position.set(x, -0.24, PZ);
      armatureGroup.add(bush);
    });
    const rod = part(new THREE.CylinderGeometry(0.045, 0.045, 0.30, 16), M.steel);
    rod.position.set(0, -0.49, PZ);
    armatureGroup.add(rod);
    const eye = part(new THREE.TorusGeometry(0.10, 0.028, 8, 20), M.dark);
    eye.position.set(0, -0.63, PZ);
    armatureGroup.add(eye);
    const hangerPlate = part(new THREE.CylinderGeometry(0.30, 0.30, 0.06, 28), M.steel);
    hangerPlate.position.set(0, -0.68, PZ);
    armatureGroup.add(hangerPlate);

    const discGeo = new THREE.CylinderGeometry(0.285, 0.285, 0.072, 28);
    const discs = [];
    for (let k = 0; k < 10; k++) {
      const d = part(discGeo, k % 2 ? weightB : weightA);
      d.position.set(0, -0.74 - k * 0.080, PZ);
      d.visible = false;
      armatureGroup.add(d);
      discs.push(d);
    }

    /* ---------- dashed magnetic field loops (campo) ---------- */
    const fieldGroup = new THREE.Group();
    root.add(fieldGroup);
    const LOOP_SHOULDER = 0.24;               // where flux leaves the poles
    const POLE_FACE = 0.23;                   // pole face, world y
    const PAD_TOP = -0.11;                    // armature pad top at rest, local y
    const loopMats = [];
    const loopDefs = [[0, 0, 0.52], [0.10, 0.06, 0.56], [-0.10, 0.03, 0.60]];
    const loopPoints = (dx, dy, z, bottom) => [
      [-0.95 - dx, 1.57 + dy], [0.95 + dx, 1.57 + dy], [0.95 + dx, LOOP_SHOULDER],
      [0.67, LOOP_SHOULDER], [0.67, bottom], [-0.67, bottom], [-0.67, LOOP_SHOULDER],
      [-0.95 - dx, LOOP_SHOULDER], [-0.95 - dx, 1.57 + dy],
    ].map(([x, y]) => new THREE.Vector3(x, y, z));
    loopDefs.forEach(([dx, dy, z]) => {
      const m = new THREE.LineDashedMaterial({ color: HUES.blue, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0 });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(loopPoints(dx, dy, z, -0.40)), m);
      line.computeLineDistances();
      loopMats.push(m);
      fieldGroup.add(line);
      loopMats[loopMats.length - 1].userData = { line, dx, dy, z };
    });
    // short flux lines crossing the two air gaps, stretching as the gap opens
    const gapMats = [];
    [-0.61, 0.61].forEach((x) => {
      const m = new THREE.LineDashedMaterial({ color: HUES.blue, dashSize: 0.045, gapSize: 0.035, transparent: true, opacity: 0 });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, POLE_FACE, 0.50), new THREE.Vector3(x, PAD_TOP, 0.50),
      ]), m);
      line.computeLineDistances();
      gapMats.push(m);
      fieldGroup.add(line);
      gapMats[gapMats.length - 1].userData = { line, x };
    });

    /* ---------- pose: closed-form from theta ---------- */
    function pose(theta) {
      const phi = mod(theta, CYCLE);
      const q = solve(phi, state);
      armatureGroup.position.y = q.open * LIFT_SCENE;

      const cNorm = clamp01(q.c);
      coilMat.emissiveIntensity = 0.9 * cNorm;
      ledMat.emissiveIntensity = cNorm > 0.02 ? 1.1 : 0;
      ledMat.color.set(cNorm > 0.02 ? '#fff0c0' : '#8a96a8');

      const discCount = Math.round(q.loadKg / 0.5);
      discs.forEach((d, k) => { d.visible = k < discCount; });

      const fieldA = clamp01(q.B / B_SAT) * 0.8;
      // flux paths hug the armature: bottom of each loop and gap lines follow the lift
      loopMats.forEach((m) => {
        const { line, dx, dy, z } = m.userData;
        const bottom = -0.40 + armatureGroup.position.y;
        line.geometry.setFromPoints(loopPoints(dx, dy, z, bottom));
        line.computeLineDistances();
        m.opacity = fieldA;
      });
      gapMats.forEach((m) => {
        const { line, x } = m.userData;
        line.geometry.setFromPoints([
          new THREE.Vector3(x, POLE_FACE, 0.50),
          new THREE.Vector3(x, PAD_TOP + armatureGroup.position.y, 0.50),
        ]);
        line.computeLineDistances();
        m.opacity = fieldA;
      });
      fieldGroup.visible = flags.campo && fieldA > 0.005;

      coreGroup.visible = flags.nucleo;
      coilGroup.visible = flags.bobina;
      armatureGroup.visible = flags.armadura;
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        flags[key] = on;
      },
      callouts: [
        { n: 1, name: 'Bobina de excitación', at: (v) => v.set(-0.61, 0.84, 0.52) },
        { n: 2, name: 'Núcleo de hierro en U', at: (v) => v.set(-0.34, 1.36, 0.50) },
        { n: 3, name: 'Armadura móvil', at: (v) => armatureGroup.localToWorld(v.set(0.26, -0.24, 0.48)) },
        { n: 4, name: 'Entrehierro variable', at: (v, s) => { const q = solve(mod(s.theta, CYCLE), s); return v.set(0.30, (POLE_FACE + PAD_TOP + q.open * LIFT_SCENE) / 2, 0.52); } },
        { n: 5, name: 'Fuerza magnética', at: (v, s) => { const q = solve(mod(s.theta, CYCLE), s); return v.set(0.72, (POLE_FACE + PAD_TOP + q.open * LIFT_SCENE) / 2, 0.52); } },
        { n: 6, name: 'Guía de armadura', at: (v) => v.set(PX, 0.58, 0.34) },
        { n: 7, name: 'Gancho y portapesas', at: (v) => armatureGroup.localToWorld(v.set(0.10, -0.63, 0.48)) },
        { n: 8, name: 'Pesas de carga', at: (v) => armatureGroup.localToWorld(v.set(0.30, -1.04, 0.48)) },
        { n: 9, name: 'Fuente 0–24 V DC', at: (v) => v.set(boxX + 0.10, boxY + 0.02, boxZ + 0.34) },
        { n: 10, name: 'Conexión de bobinas', at: (v) => v.set(0.61, 1.16, 0.48) },
        { n: 11, name: 'Bastidor de soporte', at: (v) => v.set(-PX, -1.20, 0.55) },
        { n: 12, name: 'Líneas de campo magnético', at: (v) => v.set(1.02, 1.38, 0.62) },
      ],
      readouts: [
        { label: 'Tensión de bobina', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).V.toFixed(1)} V` },
        { label: 'Corriente de bobina', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).I.toFixed(2)} A` },
        { label: 'Fuerza magnética', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).force.toFixed(1)} N` },
        { label: 'Entrehierro', value: ({ s }) => `${(solve(mod(s.theta, CYCLE), s).gap * 1000).toFixed(2)} mm` },
        { label: 'Carga colgante', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).loadKg.toFixed(1)} kg` },
      ],
    };
  },
};
