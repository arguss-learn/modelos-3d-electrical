/* =========================================================================
   Mechanism: independently excited 4-pole DC generator (dynamo).
   Four salient field poles (N, S, N, S) with field coils sit around a drum
   armature. Twelve coils, connected to a 12-segment commutator, are
   rectified by two fixed brushes (+ top, - bottom).
   Driver variable theta = electrical degrees, unbounded.
   Rotor mechanical angle = theta / 2, so one electrical cycle (360 deg)
   is half a mechanical turn and the chart is a 6-section commutation strip.
   Everything is closed-form from theta plus the three slider settings.
   ========================================================================= */
import { HUES, D2R, mod, clamp01, smooth } from '../kit.js';

const CYCLE = 360;
const POLE_PAIRS = 2;                    // 4 poles
const N_MIN = 600, N_MAX = 1800;         // shaft speed, rpm
const IF_MAX = 1.0;                      // field current, amps
const KE = 235 / (1500 * IF_MAX);        // E = KE * n * If -> 235 V at 1500 rpm, 1 A
const RA = 1.5;                          // armature resistance, ohms
const R_LOAD_NOM = 22;                   // load resistance at 100 %, ohms
const I_NOM = 10;                        // rated load current, amps
const V_NOM = 220;                       // rated terminal voltage, volts
const RIP_AMP = 0.008;                   // output ripple amplitude, fraction of V
const BARS = 12;                         // armature coils / commutator segments
const BAR_DEG = CYCLE * POLE_PAIRS / BARS; // electrical degrees between bars
const SECTOR = CYCLE / 6;                // commutation chart sector, electrical deg
const N_POLE = '#d9452f', S_POLE = '#2f6fd0';

const speedOf = (x) => N_MIN + (N_MAX - N_MIN) * x;
const fieldOf = (x) => IF_MAX * x;
const emfOf = (n, If) => KE * n * If;
const loadResOf = (x) => (x <= 1e-4 ? Infinity : R_LOAD_NOM / x);
const rippleFactor = (phi) => 1 + RIP_AMP * Math.cos(6 * phi * D2R);
const rippleHz = (n) => (n / 60) * (2 * BARS / POLE_PAIRS); // 12 pulses per mechanical turn

const solve = (s) => {
  const n = Math.max(0, s.rate);
  const If = fieldOf(s.inputs?.field ?? 1);
  const load = s.inputs?.load ?? 1;
  const E = emfOf(n, If);
  const Rc = loadResOf(load);
  const Ia = Rc === Infinity ? 0 : E / (RA + Rc);
  const V = E - Ia * RA;
  return { n, If, load, E, Rc, Ia, V, P: V * Ia };
};
const phaseOf = (phi) => Math.floor(mod(phi, CYCLE) / SECTOR);

export default {
  id: 'generador-cc',
  meta: {
    pageTitle: 'Cómo funciona un generador de CC de 4 polos',
    fig: 'Fig. 10',
    caption: 'Generador de CC · excitación independiente · 220 V · 1500 rpm · 10 A',
    title: 'Cómo un <em>generador de CC</em> convierte giro en corriente continua',
    lede: 'Cuatro polos con bobinas de campo crean un campo fijo. El inducido de tambor gira dentro de él y el conmutador de delgas invierte cada bobina justo a tiempo, para que las escobillas entreguen siempre corriente en el mismo sentido.',
    titleBlock: { title: 'Generador de CC 220 V', dwg: 'GEN-CC-220' },
    alt: 'Modelo 3D interactivo de un generador de corriente continua de 4 polos con estator de polos salientes N y S, bobinas de campo, inducido de tambor, conmutador de 12 delgas, dos escobillas, polea con correa, motor primo y carga resistiva variable',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 30,
  phases: [
    {
      name: 'Conmutación 1', nick: 'delga 1 en las escobillas', list: 'D1', short: 'D1', key: 'D1',
      color: HUES.blue,
      text: 'La escobilla positiva toca la delga 1 y la negativa la opuesta. Las bobinas bajo los polos N y S tienen la fem máxima y la salida es casi continua.',
    },
    {
      name: 'Conmutación 2', nick: 'relevo al par 2 de delgas', list: 'D2', short: 'D2', key: 'D2',
      color: HUES.ochre,
      text: 'El rotor avanza 30° mecánicos y el par de delgas 2 releva al 1. La corriente de cada bobina se invierte justo cuando su fem pasa por cero.',
    },
    {
      name: 'Conmutación 3', nick: 'polos S en acción', list: 'D3', short: 'D3', key: 'D3',
      color: HUES.red,
      text: 'Las bobinas activas pasan junto a los polos S y entregan la otra mitad de su ciclo. El conmutador las conecta con la polaridad correcta hacia la escobilla positiva.',
    },
    {
      name: 'Conmutación 4', nick: 'rizo de salida', list: 'D4', short: 'D4', key: 'D4',
      color: HUES.grey,
      text: 'Las delgas 4 y 10 toman el contacto. Con 12 delgas, cada vuelta mecánica produce 12 pulsos de rizo y mantiene la tensión en bornes casi constante.',
    },
    {
      name: 'Conmutación 5', nick: 'campo y par', list: 'D5', short: 'D5', key: 'D5',
      color: HUES.blue,
      text: 'La fem inducida depende de la excitación y de la velocidad: E = k·If·ω. Al subir la excitación, el campo de los cuatro polos crece y la tensión de salida sube.',
    },
    {
      name: 'Conmutación 6', nick: 'caída interna', list: 'D6', short: 'D6', key: 'D6',
      color: HUES.ochre,
      text: 'El par 6 completa el ciclo eléctrico y vuelve el par 1. La caída interna Ia·Ra reduce la tensión en bornes: V = E − Ia·Ra. Con 10 A y Ra = 1,5 Ω son 15 V menos.',
    },
  ],
  instances: { count: 1, label: 'Generador', short: 'Generador', offset: [0] },
  driver: {
    inputLabel: 'Velocidad',
    inputHint: 'Motor primo: 1500 rpm y 4 polos dan 50 Hz. Más velocidad, más fem.',
    input: (1500 - N_MIN) / (N_MAX - N_MIN),
    target: speedOf,                    // shaft speed, rpm
    inputFormat: (x) => `${Math.round(speedOf(x))} rpm`,
    inertia: 2.0,
    degPerSec: (rpm) => (rpm / 60) * 360 * POLE_PAIRS, // electrical deg/s
  },
  inputs: [
    {
      key: 'field', label: 'Excitación', input: 1.0,
      format: (x) => `${fieldOf(x).toFixed(2)} A`,
      hint: 'Corriente de campo de los 4 polos. Más excitación, más fem: E = k·If·ω.',
    },
    {
      key: 'load', label: 'Carga', input: 1.0,
      format: (x) => (x <= 0.0001 ? 'sin carga' : `${Math.round(x * 100)} %`),
      hint: '100 % = 22 Ω, carga nominal de 10 A. Al bajarla, la resistencia sube y la corriente cae.',
    },
  ],
  speeds: [600, 300, 120, 40],
  speed: 300,
  gauge: {
    max: 300, red: 240, minor: 20, major: 60, label: 'TENSIÓN · V', unit: 'V',
    value: (s) => solve(s).V,
    readout: (v) => Math.round(v),
  },
  plot: {
    label: 'Característica externa V–I',
    draw(ctx, W, H, state, { INK_HEX, PAPER_HEX }) {
      const padL = 64, padB = 56, padT = 18, padR = 16;
      const pw = W - padL - padR, ph = H - padB - padT;
      const I_MAX = 14, V_MAX = 300;
      const X = (i) => padL + pw * clamp01(i / I_MAX);
      const Y = (v) => H - padB - ph * clamp01(v / V_MAX);
      const q = solve(state);

      // red band over 240 V
      ctx.fillStyle = 'rgba(229,72,47,.075)';
      ctx.fillRect(padL, Y(V_MAX), pw, Y(240) - Y(V_MAX));

      // grid
      ctx.strokeStyle = 'rgba(22,27,38,.14)';
      ctx.lineWidth = 1;
      for (const v of [100, 200, 300]) {
        ctx.beginPath(); ctx.moveTo(padL, Y(v)); ctx.lineTo(W - padR, Y(v)); ctx.stroke();
      }
      for (const i of [4, 8, 12]) {
        ctx.beginPath(); ctx.moveTo(X(i), padT); ctx.lineTo(X(i), H - padB); ctx.stroke();
      }

      // 240 V limit
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(229,72,47,.65)';
      ctx.beginPath(); ctx.moveTo(padL, Y(240)); ctx.lineTo(W - padR, Y(240)); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(229,72,47,.85)';
      ctx.font = '500 19px Geist Mono';
      ctx.textAlign = 'right';
      ctx.fillText('240 V', W - padR - 4, Y(240) - 6);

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
      for (const v of [0, 100, 200, 300]) ctx.fillText(String(v), padL - 8, Y(v) + 6);
      ctx.textAlign = 'center';
      for (const i of [0, 4, 8, 12]) ctx.fillText(String(i), X(i), H - padB + 21);
      ctx.font = '500 19px Geist Mono';
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.fillText('corriente de carga · A', padL + pw / 2, H - 9);
      ctx.save();
      ctx.translate(16, padT + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText('tensión en bornes · V', 0, 0);
      ctx.restore();

      // external characteristic V = E - Ia * Ra up to 100 % load
      const iEnd = q.E > 0 ? q.E / (RA + R_LOAD_NOM) : 0;
      if (iEnd > 0.01) {
        const i1 = Math.min(iEnd, I_MAX);
        ctx.strokeStyle = HUES.red;
        ctx.lineWidth = 3.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(X(0), Y(q.E));
        ctx.lineTo(X(i1), Y(Math.max(0, q.E - i1 * RA)));
        ctx.stroke();
      }

      // operating point
      const px = X(q.Ia), py = Y(q.V);
      ctx.fillStyle = PAPER_HEX;
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK_HEX;
      ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();

      // point annotation
      const txt = `${q.V.toFixed(0)} V · ${q.Ia.toFixed(1)} A`;
      ctx.font = '500 19px Geist Mono';
      const tw = ctx.measureText(txt).width;
      const rightSide = px > W - tw - 26;
      ctx.textAlign = rightSide ? 'right' : 'left';
      const tx = rightSide ? Math.min(px + 12, W - padR - 4) : Math.max(px - 12, padL + 4);
      const ty = py < padT + 42 ? py + 27 : py - 16;
      ctx.fillText(txt, tx, ty);
    },
  },
  chart: {
    label: 'Tira de conmutación · 6 sectores',
    note: 'Arrastra para recorrer un ciclo eléctrico (180° mecánicos). Cada 60° cambia el par de delgas bajo las escobillas; con 12 delgas, el rizo de salida es de 12 pulsos por vuelta (300 Hz a 1500 rpm).',
    markers: [0, 60, 120, 180, 240, 300].map((at) => ({ at, kind: 'tick' })),
  },
  layers: [
    { key: 'carcasa', label: 'Carcasa', on: true },
    { key: 'campo', label: 'Campo', on: true },
    { key: 'inducido', label: 'Inducido', on: true },
    { key: 'carga', label: 'Carga', on: true },
  ],
  view: {
    target: [0.05, 0.28, 0.15], dir: [1.55, 2.05, 9],
    radius: 4.65, radiusFigure: 4.3, radiusCompact: 4.55,
    minDist: 6, maxDist: 40,
    box: [[-4.05, -1.75, -1.0], [4.35, 2.85, 1.55]],
  },
  compactCallouts: [1, 3, 6, 12],
  phaseAt(phi) { return phaseOf(phi); },

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, xCyl, springGeometry, markLine, flash, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      carcasa: state.layers?.carcasa !== false,
      campo: state.layers?.campo !== false,
      inducido: state.layers?.inducido !== false,
      carga: state.layers?.carga !== false,
    };

    const GX = 0.65, GY = 0.62;            // generator axis
    const PX = -3.05;                      // prime mover pulley axis
    const BASE_TOP = -1.54;

    /* ---------- badge textures (N/S poles and + / - brushes) ---------- */
    const badgeTex = (label, bg, fg = '#ffffff') => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const x = cv.getContext('2d');
      x.fillStyle = bg;
      x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(22,27,38,.75)'; x.lineWidth = 4;
      x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.stroke();
      x.fillStyle = fg;
      x.font = `700 ${label.length > 1 ? 58 : 72}px Geist, Arial, sans-serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(label, 64, 68);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const texN = badgeTex('N', N_POLE);
    const texS = badgeTex('S', S_POLE);
    const texPlus = badgeTex('+', '#d9452f');
    const texMinus = badgeTex('−', '#465a7a');

    /* ---------- base ---------- */
    const base = part(new THREE.BoxGeometry(8.45, 0.24, 2.4), M.steel);
    base.position.set(0.1, -1.74, 0.15);
    root.add(base);
    const baseTop = part(new THREE.BoxGeometry(8.55, 0.08, 2.5), M.alloy);
    baseTop.position.set(0.1, -1.58, 0.15);
    root.add(baseTop);

    /* ---------- transparent generator housing and feet ---------- */
    const housing = ghost(new THREE.CylinderGeometry(2.06, 2.06, 1.72, 56).rotateX(Math.PI / 2));
    housing.position.set(GX, GY, -0.04);
    housing.visible = flags.carcasa;
    root.add(housing);
    [-1.15, 1.15].forEach((dx) => {
      const foot = part(new THREE.BoxGeometry(0.62, 0.42, 1.55), M.dark);
      foot.position.set(GX + dx, -1.33, 0.02);
      root.add(foot);
    });

    /* ---------- 4-pole stator: yoke, salient poles and field coils ---------- */
    const stator = new THREE.Group();
    stator.position.set(GX, GY, 0);
    root.add(stator);
    const yoke = part(new THREE.TorusGeometry(1.85, 0.21, 16, 80), M.dark);
    yoke.position.z = -0.04;
    stator.add(yoke);

    const fieldMats = {
      N: toon('#d7a26c', { emissive: new THREE.Color(N_POLE), emissiveIntensity: 0 }),
      S: toon('#d7a26c', { emissive: new THREE.Color(S_POLE), emissiveIntensity: 0 }),
    };
    const poleBodyGeo = new THREE.BoxGeometry(0.56, 0.46, 1.10);
    const shoeGeo = new THREE.BoxGeometry(0.22, 0.82, 1.16);
    const coilGeo = new THREE.TorusGeometry(0.36, 0.105, 12, 36).rotateY(Math.PI / 2);
    const SHOE = 1.17;
    const POLES = [[0, 'N'], [90, 'S'], [180, 'N'], [270, 'S']];
    for (const [deg, kind] of POLES) {
      const g = new THREE.Group();
      g.rotation.z = deg * D2R;
      const body = part(poleBodyGeo, M.steel);
      body.position.x = 1.50;
      g.add(body);
      const shoe = part(shoeGeo, M.steel);
      shoe.position.x = SHOE;
      g.add(shoe);
      const coil = part(coilGeo, fieldMats[kind]);
      coil.position.x = 1.50;
      coil.scale.z = 1.38;
      g.add(coil);
      stator.add(g);
    }

    const badgeGeo = new THREE.PlaneGeometry(0.36, 0.36);
    const fieldBadges = POLES.map(([deg, kind]) => {
      const mat = new THREE.MeshBasicMaterial({ map: kind === 'N' ? texN : texS, transparent: true, depthWrite: false });
      const badge = new THREE.Mesh(badgeGeo, mat);
      badge.position.set(GX + Math.cos(deg * D2R) * SHOE, GY + Math.sin(deg * D2R) * SHOE, 0.60);
      badge.visible = flags.campo;
      root.add(badge);
      return { badge, mat };
    });

    /* ---------- rotor: drum core, 12 coil bars, end rings and marker ---------- */
    const rotor = new THREE.Group();
    rotor.position.set(GX, GY, 0);
    root.add(rotor);
    const rotorCore = part(new THREE.CylinderGeometry(0.82, 0.82, 1.46, 48).rotateX(Math.PI / 2), M.dark);
    rotorCore.position.z = -0.06;
    rotor.add(rotorCore);

    const armatureGroup = new THREE.Group();
    armatureGroup.visible = flags.inducido;
    rotor.add(armatureGroup);
    const barBase = new THREE.Color('#d39a63');
    const barHot = new THREE.Color('#f08a3c');
    const barCold = new THREE.Color('#4f8fe6');
    const barMats = [];
    const barGeo = new THREE.BoxGeometry(0.075, 0.135, 1.42);
    for (let k = 0; k < BARS; k++) {
      const mat = toon('#d39a63', { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0 });
      const g = new THREE.Group();
      g.rotation.z = (k * 30) * D2R;
      const bar = part(barGeo, mat, { edges: 20, outline: false });
      bar.position.set(0.855, 0, -0.06);
      g.add(bar);
      armatureGroup.add(g);
      barMats.push(mat);
    }
    [-0.70, 0.60].forEach((z) => {
      const ring = part(new THREE.TorusGeometry(0.83, 0.05, 10, 56), M.copper, { edges: false });
      ring.position.z = z;
      armatureGroup.add(ring);
    });
    const rotorMark = markLine(0.22, 0.56);
    rotorMark.position.z = 0.676;
    rotor.add(rotorMark);

    /* ---------- 12-segment commutator ---------- */
    const commGroup = new THREE.Group();
    rotor.add(commGroup);
    const commCore = part(new THREE.CylinderGeometry(0.54, 0.54, 0.30, 36).rotateX(Math.PI / 2), M.dark);
    commCore.position.z = 0.93;
    commGroup.add(commCore);
    const segGeo = new THREE.BoxGeometry(0.07, 0.20, 0.34);
    const segMats = [];
    for (let k = 0; k < BARS; k++) {
      const mat = toon('#e6b878', { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0 });
      const g = new THREE.Group();
      g.rotation.z = (k * 30) * D2R;
      const seg = part(segGeo, mat, { edges: 20, outline: false });
      seg.position.set(0.59, 0, 0.93);
      g.add(seg);
      commGroup.add(g);
      segMats.push(mat);
    }

    /* ---------- shaft, bearing and front pulley ---------- */
    const shaft = part(new THREE.CylinderGeometry(0.12, 0.12, 2.45, 24).rotateX(Math.PI / 2), M.steel);
    shaft.position.set(GX, GY, 0.35);
    root.add(shaft);
    const bearing = part(new THREE.TorusGeometry(0.24, 0.07, 12, 36), M.steel);
    bearing.position.set(GX, GY, 0.72);
    root.add(bearing);

    const PULLEY_Z = 1.32;
    const genPulley = new THREE.Group();
    genPulley.position.set(GX, GY, PULLEY_Z);
    root.add(genPulley);
    genPulley.add(part(new THREE.CylinderGeometry(0.30, 0.30, 0.16, 36).rotateX(Math.PI / 2), toon('#8d99aa')));
    const genHub = part(new THREE.CylinderGeometry(0.11, 0.11, 0.20, 24).rotateX(Math.PI / 2), M.alloy);
    genPulley.add(genHub);
    const genMark = markLine(0.24, 0.04);
    genMark.position.z = 0.088;
    genPulley.add(genMark);

    /* ---------- prime mover at the left, its pulley and the belt ---------- */
    const pedestal = part(new THREE.BoxGeometry(0.82, 1.46, 0.86), M.dark);
    pedestal.position.set(PX, -0.81, 0.30);
    root.add(pedestal);
    const cradle = part(new THREE.BoxGeometry(0.58, 0.26, 0.98), M.steel);
    cradle.position.set(PX, 0.02, 0.30);
    root.add(cradle);
    const driveHousing = ghost(new THREE.CylinderGeometry(0.55, 0.55, 1.0, 36).rotateX(Math.PI / 2));
    driveHousing.position.set(PX, GY, 0.30);
    root.add(driveHousing);
    const driveEnd = part(new THREE.CylinderGeometry(0.50, 0.55, 0.16, 36).rotateX(Math.PI / 2), M.steel);
    driveEnd.position.set(PX, GY, 0.84);
    root.add(driveEnd);
    const driveShaft = part(new THREE.CylinderGeometry(0.10, 0.10, 0.55, 20).rotateX(Math.PI / 2), M.steel);
    driveShaft.position.set(PX, GY, 1.08);
    root.add(driveShaft);

    const drivePulley = new THREE.Group();
    drivePulley.position.set(PX, GY, PULLEY_Z);
    root.add(drivePulley);
    drivePulley.add(part(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 32).rotateX(Math.PI / 2), toon('#8d99aa')));
    const driveMark = markLine(0.19, 0.03);
    driveMark.position.z = 0.088;
    drivePulley.add(driveMark);

    {
      const rA = 0.30, rB = 0.24;
      const L = Math.abs(PX - GX);
      const nx = (rB - rA) / L;                    // normal of the outer tangent
      const ny = Math.sqrt(1 - nx * nx);
      const aTop = Math.atan2(ny, nx), aBot = -aTop;
      const pts = [];
      const N = 28;
      for (let i = 0; i <= N; i++) {
        const a = aTop + (aBot - aTop) * i / N;    // right side of the generator pulley, clockwise
        pts.push(new THREE.Vector3(GX + rA * Math.cos(a), GY + rA * Math.sin(a), PULLEY_Z));
      }
      for (let i = 0; i <= N; i++) {
        const a = aBot + (aTop - 2 * Math.PI - aBot) * i / N; // left side of the drive pulley, clockwise
        pts.push(new THREE.Vector3(PX + rB * Math.cos(a), GY + rB * Math.sin(a), PULLEY_Z));
      }
      const beltCurve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
      const belt = part(new THREE.TubeGeometry(beltCurve, 180, 0.05, 10, true), toon('#4a5263'), { edges: false, outline: false });
      root.add(belt);
    }

    /* ---------- brush yoke, holders, brushes and polarity badges ---------- */
    const brushYoke = part(new THREE.TorusGeometry(0.92, 0.045, 10, 64), M.dark);
    brushYoke.position.set(GX, GY, 0.86);
    root.add(brushYoke);
    const holderGeo = new THREE.BoxGeometry(0.26, 0.30, 0.36);
    const topHolder = part(holderGeo, M.steel);
    topHolder.position.set(GX, GY + 0.90, 0.93);
    root.add(topHolder);
    const botHolder = part(holderGeo, M.steel);
    botHolder.position.set(GX, GY - 0.90, 0.93);
    root.add(botHolder);
    const brushPos = part(new THREE.BoxGeometry(0.20, 0.17, 0.38), toon(HUES.red));
    brushPos.position.set(GX, GY + 0.71, 0.93);
    root.add(brushPos);
    const brushNeg = part(new THREE.BoxGeometry(0.20, 0.17, 0.38), toon('#465a7a'));
    brushNeg.position.set(GX, GY - 0.71, 0.93);
    root.add(brushNeg);
    const badgeBrGeo = new THREE.PlaneGeometry(0.32, 0.32);
    const plusBadge = new THREE.Mesh(badgeBrGeo, new THREE.MeshBasicMaterial({ map: texPlus, transparent: true, depthWrite: false }));
    plusBadge.position.set(GX + 0.38, GY + 0.74, 1.14);
    root.add(plusBadge);
    const minusBadge = new THREE.Mesh(badgeBrGeo, new THREE.MeshBasicMaterial({ map: texMinus, transparent: true, depthWrite: false }));
    minusBadge.position.set(GX + 0.38, GY - 0.74, 1.14);
    root.add(minusBadge);

    const topSpark = flash(0.44);
    topSpark.position.set(GX, GY + 0.61, 1.14);
    topSpark.material.opacity = 0;
    root.add(topSpark);
    const botSpark = flash(0.44);
    botSpark.position.set(GX, GY - 0.61, 1.14);
    botSpark.material.opacity = 0;
    root.add(botSpark);

    /* ---------- terminals, load resistor box, lamp and load wires ---------- */
    const termGroup = new THREE.Group();
    root.add(termGroup);
    const termBlock = part(new THREE.BoxGeometry(0.72, 0.16, 0.46), M.dark);
    termBlock.position.set(2.62, -1.46, 1.02);
    termGroup.add(termBlock);
    [[HUES.red, 2.46], ['#465a7a', 2.78]].forEach(([hex, x]) => {
      const post = part(new THREE.CylinderGeometry(0.07, 0.08, 0.28, 16), toon(hex));
      post.position.set(x, -1.30, 1.02);
      termGroup.add(post);
      const cap = part(new THREE.SphereGeometry(0.09, 14, 10), toon('#e6b878'), { edges: false });
      cap.position.set(x, -1.13, 1.02);
      termGroup.add(cap);
    });

    const loadGroup = new THREE.Group();
    loadGroup.visible = flags.carga;
    root.add(loadGroup);
    const LOAD_X = 3.62, LOAD_Z = 0.36;
    const loadBox = part(new THREE.BoxGeometry(0.96, 0.95, 0.86), M.dark);
    loadBox.position.set(LOAD_X, BASE_TOP + 0.475, LOAD_Z);
    loadGroup.add(loadBox);
    const loadPlate = part(new THREE.BoxGeometry(0.80, 0.72, 0.04), M.alloy);
    loadPlate.position.set(LOAD_X, BASE_TOP + 0.49, LOAD_Z + 0.45);
    loadGroup.add(loadPlate);
    const resMat = toon('#d39a63', { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0 });
    const resistor = part(springGeometry(0.15, 6, 0.022), resMat, { edges: false, outline: false });
    resistor.position.set(LOAD_X, BASE_TOP + 0.22, LOAD_Z + 0.50);
    resistor.scale.y = 0.52;
    loadGroup.add(resistor);
    [-0.27, 0.27].forEach((dx) => {
      const pin = part(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 12).rotateX(Math.PI / 2), M.copper, { edges: false });
      pin.position.set(LOAD_X + dx, BASE_TOP + 0.22, LOAD_Z + 0.49);
      loadGroup.add(pin);
    });

    const lampGroup = new THREE.Group();
    lampGroup.position.set(LOAD_X, BASE_TOP + 0.95, LOAD_Z);
    loadGroup.add(lampGroup);
    const lampBase = part(new THREE.CylinderGeometry(0.15, 0.18, 0.16, 20), M.dark);
    lampBase.position.y = 0.08;
    lampGroup.add(lampBase);
    const bulbMat = toon('#fff4cf', {
      transparent: true, opacity: 0.48, depthWrite: false,
      emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0,
    });
    const bulb = part(new THREE.SphereGeometry(0.23, 24, 16), bulbMat, { edges: 0 });
    bulb.position.y = 0.35;
    lampGroup.add(bulb);
    const glowCv = document.createElement('canvas');
    glowCv.width = glowCv.height = 128;
    {
      const g2 = glowCv.getContext('2d');
      const rg = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, 'rgba(255,236,170,.95)');
      rg.addColorStop(0.35, 'rgba(255,201,58,.55)');
      rg.addColorStop(1, 'rgba(255,201,58,0)');
      g2.fillStyle = rg;
      g2.fillRect(0, 0, 128, 128);
    }
    const glowTex = new THREE.CanvasTexture(glowCv);
    glowTex.colorSpace = THREE.SRGBColorSpace;
    const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, transparent: true, depthWrite: false, depthTest: false,
    }));
    lampGlow.scale.setScalar(1.15);
    lampGlow.position.set(0, 0.35, 0.05);
    lampGlow.material.opacity = 0;
    lampGlow.renderOrder = 4;
    lampGroup.add(lampGlow);

    const wire = (pts, mat) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const w = part(new THREE.TubeGeometry(curve, 28, 0.034, 8), mat, { edges: false, outline: false });
      loadGroup.add(w);
    };
    wire([[2.46, -1.18, 1.04], [2.69, -1.33, 1.16], [2.97, -1.38, 1.03], [3.22, -1.34, 0.86]], toon(HUES.red));
    wire([[2.78, -1.18, 1.04], [2.92, -1.24, 1.10], [3.06, -1.22, 0.97], [3.22, -1.16, 0.86]], toon('#465a7a'));

    /* ---------- pose: closed-form from theta, sliders and rate ---------- */
    function pose(theta) {
      const phi = mod(theta, CYCLE);
      const rotMech = theta / POLE_PAIRS;
      const rotRad = rotMech * D2R;
      rotor.rotation.z = rotRad;
      genPulley.rotation.z = rotRad;
      drivePulley.rotation.z = rotRad * (0.30 / 0.24);

      const q = solve(state);
      const fieldNorm = clamp01(q.If / IF_MAX);
      const speedNorm = clamp01(q.n / N_MAX);
      const curNorm = clamp01(q.Ia / I_NOM);

      // field coils and N/S pole badges
      const fieldOn = flags.campo;
      const fGlow = fieldOn ? 0.55 * fieldNorm : 0;
      fieldMats.N.emissiveIntensity = fGlow;
      fieldMats.S.emissiveIntensity = fGlow;
      fieldBadges.forEach(({ badge, mat }) => {
        badge.visible = fieldOn;
        mat.opacity = 0.3 + 0.7 * fieldNorm;
      });

      // induced emf in the 12 armature coils: sign and magnitude
      const armOn = flags.inducido;
      armatureGroup.visible = armOn;
      for (let k = 0; k < BARS; k++) {
        const e = Math.cos((theta + k * BAR_DEG) * D2R);
        const mag = Math.abs(e);
        const col = e >= 0 ? barHot : barCold;
        const mat = barMats[k];
        mat.color.copy(barBase).lerp(col, 0.5 * mag * (0.25 + 0.75 * fieldNorm));
        mat.emissive.copy(col);
        mat.emissiveIntensity = (armOn ? 0.8 : 0) * mag * (0.15 + 0.85 * fieldNorm) * (0.4 + 0.6 * speedNorm);
      }

      // commutator segments: the pair under the brushes lights up, edges spark
      const rotMechDeg = mod(rotMech, 360);
      const segLoop = mod(-rotMechDeg, 30) / 30; // 0 = segment centred under the top brush
      const edgeDist = Math.min(segLoop, 1 - segLoop); // 0 at a segment boundary
      const sparkAmt = Math.pow(Math.max(0, 1 - edgeDist * 10), 2);
      for (let k = 0; k < BARS; k++) {
        const lab = mod(rotMechDeg + k * 30 - 90 + 180, 360) - 180; // relative to top (+90)
        const dTop = Math.abs(lab);
        const dBot = Math.abs(mod(lab + 180 + 180, 360) - 180);
        const topC = 1 - smooth(8, 15, dTop);
        const botC = 1 - smooth(8, 15, dBot);
        const mat = segMats[k];
        if (topC >= botC) { mat.emissive.set(HUES.red); mat.emissiveIntensity = 0.7 * topC * (0.25 + 0.75 * fieldNorm); }
        else { mat.emissive.set('#2f6fd0'); mat.emissiveIntensity = 0.7 * botC * (0.25 + 0.75 * fieldNorm); }
      }
      const spark = sparkAmt * (0.25 + 0.75 * curNorm) * fieldNorm;
      topSpark.material.opacity = 0.6 * spark;
      botSpark.material.opacity = 0.6 * spark;
      topSpark.scale.setScalar(0.26 + 0.34 * spark);
      botSpark.scale.setScalar(0.26 + 0.34 * spark);

      // output voltage ripple, lamp and resistor heat
      const vInst = q.V * rippleFactor(phi);
      const pNorm = clamp01(q.P / (V_NOM * I_NOM));
      const lit = clamp01(vInst / (V_NOM * 1.05));
      bulbMat.emissiveIntensity = 1.2 * pNorm;
      bulbMat.opacity = 0.38 + 0.42 * pNorm;
      lampGlow.material.opacity = 0.78 * Math.pow(pNorm, 0.8);
      lampGlow.scale.setScalar(0.55 + 0.55 * lit);
      resMat.emissiveIntensity = 0.85 * pNorm;
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'carcasa') { flags.carcasa = on; housing.visible = on; }
        if (key === 'campo') { flags.campo = on; }
        if (key === 'inducido') { flags.inducido = on; armatureGroup.visible = on; }
        if (key === 'carga') { flags.carga = on; loadGroup.visible = on; }
      },
      callouts: [
        { n: 1, name: 'Carcasa transparente', at: (v) => v.set(GX + 1.72, GY + 1.16, 0.78) },
        { n: 2, name: 'Polo N del estator', at: (v) => v.set(GX + SHOE, GY, 0.66) },
        { n: 3, name: 'Bobina de campo', at: (v) => v.set(GX, GY + 1.50, 0.74) },
        { n: 4, name: 'Inducido de tambor', at: (v) => v.set(GX - 0.58, GY - 0.58, 0.72) },
        { n: 5, name: 'Delgas del conmutador', at: (v) => v.set(GX - 0.42, GY - 0.42, 1.09) },
        { n: 6, name: 'Escobilla positiva (+)', at: (v) => v.set(GX, GY + 0.71, 1.13) },
        { n: 7, name: 'Escobilla negativa (−)', at: (v) => v.set(GX, GY - 0.71, 1.13) },
        { n: 8, name: 'Eje', at: (v) => v.set(GX + 0.16, GY + 0.14, 1.42) },
        { n: 9, name: 'Polea y correa', at: (v) => v.set(-0.95, GY + 0.30, 1.33) },
        { n: 10, name: 'Motor primo', at: (v) => v.set(PX, GY + 0.50, 0.84) },
        { n: 11, name: 'Bornera + / −', at: (v) => v.set(2.62, -1.28, 1.16) },
        { n: 12, name: 'Carga resistiva variable', at: (v) => v.set(LOAD_X, BASE_TOP + 0.38, LOAD_Z + 0.55) },
      ],
      readouts: [
        {
          label: 'Velocidad', value: ({ s }) => `${Math.round(s.rate)} rpm · ${(s.rate * POLE_PAIRS / 60).toFixed(0)} Hz`,
        },
        {
          label: 'Excitación', value: ({ s }) => `${fieldOf(s.inputs?.field ?? 1).toFixed(2)} A`,
        },
        {
          label: 'FEM inducida E', value: ({ s }) => `${solve(s).E.toFixed(0)} V`,
        },
        {
          label: 'Tensión en bornes V', value: ({ s }) => ({ text: `${solve(s).V.toFixed(1)} V`, cls: 'on' }),
        },
        {
          label: 'Corriente de carga Ia', value: ({ s }) => {
            const q = solve(s);
            return `${q.Ia.toFixed(1)} A · ${(q.P / 1000).toFixed(2)} kW`;
          },
        },
      ],
    };
  },
};
