/* =========================================================================
   Mechanism: variable autotransformer (variac), 0-230 V, 50 Hz.
   A single 400-turn winding on a toroidal core is energized across its full
   length; the sliding brush picks N2 turns between common and output.
   The core flux is set by the line voltage and the full 400 turns, so the
   brush position changes the output voltage without changing the flux.
   Driver variable theta = electrical degrees of one 50 Hz cycle.
   ========================================================================= */
import { HUES, D2R, mod, clamp01 } from '../kit.js';

const CYCLE = 360;
const F_HZ = 50;
const OMEGA = 2 * Math.PI * F_HZ;         // 314.159 rad/s
const V_MAX = 240;                        // line voltage range, V RMS
const V_NOM = 230;                        // rated line voltage, V RMS
const N_TOTAL = 400;                      // turns of the single winding
const TAP_DEFAULT = 0.52;                 // brush default position
const R_LOAD = 240;                       // lamp resistance, ohms
const PLOT_MAX = 250;                     // plot/gauge full-scale output, V
const LAMP_MAX = V_MAX / R_LOAD;          // lamp current at 240 V, A

const voltsOf = (x) => V_MAX * x;
const fluxPeak = (V) => V * Math.SQRT2 / (N_TOTAL * OMEGA);   // Wb

const solve = (phi, s) => {
  const vin = voltsOf(clamp01(s.input ?? V_NOM / V_MAX));
  const tap = clamp01(s.inputs?.toma ?? TAP_DEFAULT);
  const pk = fluxPeak(vin);
  const flux = pk * Math.sin(phi * D2R);
  const Nact = N_TOTAL * tap;
  const Vout = vin * tap;
  const I = Vout / R_LOAD;
  const P = Vout * I;
  return { vin, tap, pk, flux, Nact, Vout, I, P };
};

const NO_FLUX = 'Sin tensión de red no hay corriente magnetizante: el flujo es cero, las flechas desaparecen y la lámpara queda apagada.';
const ZERO_TAP = 'La escobilla está en el terminal común: no hay espiras activas entre el común y la salida. El flujo alterno sí circula por el núcleo, pero la salida y la lámpara quedan a 0 V.';

// Six phase names stay put; the copy follows the line voltage and the brush.
function phaseText(phi, s, make) {
  const q = solve(phi, s);
  if (q.vin < 1) return NO_FLUX;
  if (Math.round(q.Nact) < 1) return ZERO_TAP;
  return make(q);
}

const PHASE_TEXT = {
  0: (s) => phaseText(mod(s.theta, CYCLE), s, (q) =>
    `La red aplica ${q.vin.toFixed(0)} V a las 400 espiras y el flujo crece desde cero por el núcleo toroidal. La escobilla toma ${Math.round(q.Nact)} espiras: la lámpara recibe ${q.Vout.toFixed(0)} V.`),
  1: (s) => phaseText(mod(s.theta, CYCLE), s, (q) =>
    `A 90° el flujo llega a su máximo de ${(q.pk * 1000).toFixed(2)} mWb. La toma no cambia el flujo del núcleo; la salida sí: con ${Math.round(q.Nact)} espiras la lámpara recibe ${q.Vout.toFixed(0)} V.`),
  2: (s) => phaseText(mod(s.theta, CYCLE), s, (q) =>
    `El flujo baja desde el pico y la tensión inducida cambia de signo. La porción del devanado entre el común y la escobilla entrega ${q.Vout.toFixed(0)} V a la carga.`),
  3: (s) => phaseText(mod(s.theta, CYCLE), s, (q) =>
    `El flujo cruza cero y crece en sentido inverso; las flechas rojas marcan el semiciclo negativo. La salida alterna mantiene ${q.Vout.toFixed(0)} V eficaces sobre la lámpara.`),
  4: (s) => phaseText(mod(s.theta, CYCLE), s, (q) =>
    `A 270° el flujo alcanza su máximo negativo de ${(q.pk * 1000).toFixed(2)} mWb. La escobilla no altera el flujo: solo cambia cuántas espiras comparten la entrada y la salida.`),
  5: (s) => phaseText(mod(s.theta, CYCLE), s, (q) =>
    `El flujo vuelve a cero y completa el ciclo de 50 Hz. Con la escobilla en ${Math.round(q.Nact)} espiras, el autotransformador entrega ${q.Vout.toFixed(0)} V sin aislamiento galvánico.`),
};

export default {
  id: 'autotransformador',
  meta: {
    pageTitle: 'Cómo funciona un autotransformador regulador de tensión',
    fig: 'Fig. 14',
    caption: 'Autotransformador regulador · 0–230 V · 50 Hz · núcleo toroidal',
    title: 'Cómo un <em>autotransformador</em> regula la tensión',
    lede: 'Una sola bobina de 400 espiras sirve de primario y de secundario. La red excita el devanado completo y la escobilla deslizante elige cuántas espiras comparten la salida: al 52 % entrega 120 V sin aislamiento galvánico.',
    titleBlock: { title: 'Autotransformador regulador 0–230 V', dwg: 'VAR-230' },
    alt: 'Modelo 3D interactivo de un autotransformador regulador (variac): núcleo toroidal con bobina única de cobre, escobilla con brazo giratorio, terminales común y de línea, fuente de corriente alterna, lámpara de carga y flechas del flujo magnético alterno',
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
  instances: { count: 1, label: 'Autotransformador', short: 'Variac', offset: [0] },
  driver: {
    inputLabel: 'Tensión de red',
    inputHint: 'La red excita las 400 espiras completas. El flujo pico no depende de la toma: a 230 V es 2,59 mWb; la salida sí. Al 52 % entrega 120 V.',
    input: V_NOM / V_MAX,
    target: () => 30,                    // one cycle every 2 s at 1x
    inputFormat: (x) => `${voltsOf(x).toFixed(0)} V`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  inputs: [
    {
      key: 'toma', label: 'Toma móvil', input: TAP_DEFAULT,
      format: (x) => `${Math.round(clamp01(x) * 100)} % · ${Math.round(N_TOTAL * clamp01(x))} esp.`,
      hint: 'La escobilla recorre 270° sobre la bobina y separa 0–400 espiras del común. Al 52 % (208 espiras) la salida es 120 V con red de 230 V.',
    },
  ],
  speeds: [120, 30, 12, 4],
  speed: 30,
  gauge: {
    max: PLOT_MAX, red: 240, minor: 10, major: 50, label: 'TENSIÓN DE SALIDA · V', unit: 'V',
    tick: (v) => v.toFixed(0),
    value: (s) => solve(mod(s.theta, CYCLE), s).Vout,
    readout: (v) => v.toFixed(0),
  },
  plot: {
    label: 'Tensión de salida frente a la toma',
    draw(ctx, W, H, state, { INK_HEX, PAPER_HEX }) {
      const padL = 72, padB = 52, padT = 18, padR = 20;
      const pw = W - padL - padR, ph = H - padB - padT;
      const q = solve(mod(state.theta, CYCLE), state);
      const X = (t) => padL + pw * clamp01(t);                 // tap 0..1
      const Y = (v) => padT + ph * (1 - clamp01(v / PLOT_MAX)); // output V

      // area under the straight transfer line
      ctx.fillStyle = 'rgba(47,125,225,.07)';
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      ctx.lineTo(X(1), Y(q.vin));
      ctx.lineTo(X(1), Y(0));
      ctx.closePath();
      ctx.fill();

      // grid
      ctx.strokeStyle = 'rgba(22,27,38,.14)';
      ctx.lineWidth = 1;
      for (const vv of [0, 50, 100, 150, 200, 250]) {
        ctx.beginPath(); ctx.moveTo(padL, Y(vv)); ctx.lineTo(W - padR, Y(vv)); ctx.stroke();
      }
      for (const tt of [0.25, 0.5, 0.75]) {
        ctx.beginPath(); ctx.moveTo(X(tt), padT); ctx.lineTo(X(tt), H - padB); ctx.stroke();
      }

      // axes
      ctx.strokeStyle = 'rgba(22,27,38,.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB);
      ctx.stroke();

      // ticks and labels
      ctx.fillStyle = 'rgba(22,27,38,.62)';
      ctx.font = '500 18px Geist Mono';
      ctx.textAlign = 'right';
      for (const vv of [0, 50, 100, 150, 200, 250]) ctx.fillText(String(vv), padL - 8, Y(vv) + 6);
      ctx.textAlign = 'center';
      for (const [tt, txt] of [[0, '0'], [0.25, '25'], [0.5, '50'], [0.75, '75'], [1, '100']]) {
        ctx.fillText(txt, X(tt), H - padB + 21);
      }
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.fillText('toma · %', padL + pw / 2, H - 9);
      ctx.save();
      ctx.translate(18, padT + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText('tensión · V', 0, 0);
      ctx.restore();

      // guide lines to the operating point
      const px = X(q.tap), py = Y(q.Vout);
      ctx.save();
      ctx.strokeStyle = 'rgba(217,142,4,.55)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(px, H - padB); ctx.lineTo(px, py); ctx.lineTo(padL, py);
      ctx.stroke();
      ctx.restore();

      // transfer line Vout = Vred * tap
      ctx.strokeStyle = HUES.blue;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      ctx.lineTo(X(1), Y(q.vin));
      ctx.stroke();

      // operating point
      ctx.fillStyle = PAPER_HEX;
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK_HEX;
      ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();

      // operating point annotation
      const txt = `${q.Vout.toFixed(0)} V`;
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
    note: 'Arrastra para recorrer un ciclo de 50 Hz. El flujo del núcleo no depende de la toma: las seis fases se repiten igual con la escobilla en cualquier posición; lo que cambia es la tensión de salida.',
    markers: [
      { at: 90, kind: 'spark' },
      { at: 180, kind: 'tick' },
      { at: 270, kind: 'spark' },
    ],
  },
  layers: [
    { key: 'nucleo', label: 'Núcleo', on: true },
    { key: 'bobina', label: 'Bobina', on: true },
    { key: 'contacto', label: 'Contacto', on: true },
    { key: 'flujo', label: 'Flujo', on: true },
  ],
  view: {
    target: [0, -0.62, 0.05], dir: [1.8, 4.6, 8.8],
    radius: 4.15, radiusFigure: 4.0, radiusCompact: 4.3,
    minDist: 3.0, maxDist: 32,
    box: [[-3.55, -1.9, -1.9], [3.55, 0.02, 1.9]],
  },
  compactCallouts: [1, 2, 5, 7, 10, 12],

  build(kit, { state }) {
    const { THREE, part, toon, M, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      nucleo: state.layers?.nucleo !== false,
      bobina: state.layers?.bobina !== false,
      contacto: state.layers?.contacto !== false,
      flujo: state.layers?.flujo !== false,
    };

    /* ---------- palette and key dimensions ---------- */
    const R = 1.30, TUBE = 0.34;              // toroidal core radii
    const Y0 = -0.78;                         // core centreline height
    const A_START = 135 * D2R;                // common terminal azimuth
    const ARC = 270 * D2R;                    // winding arc, gap faces front
    const ARM_Y = -0.24;                      // brush arm height
    const coreMat = toon('#b8c3d0');
    const coreMat2 = toon('#ccd6e1');
    const copperMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.05 });
    const copperDark = toon('#b77f4d');
    const redMat = toon(HUES.red);
    const blueMat = toon(HUES.blue);
    const carbonMat = toon('#3a4250');
    const bulbMat = toon('#f6e3b8', {
      transparent: true, opacity: 0.52, depthWrite: false,
      emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.1,
    });
    const filamentMat = toon('#d98e04', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.2 });

    /* ---------- bench ---------- */
    const base = part(new THREE.BoxGeometry(6.8, 0.20, 3.6), M.dark);
    base.position.set(0, -1.76, 0);
    root.add(base);
    const baseTop = part(new THREE.BoxGeometry(6.9, 0.08, 3.7), M.alloy);
    baseTop.position.set(0, -1.62, 0);
    root.add(baseTop);
    const plinth = part(new THREE.CylinderGeometry(1.05, 1.05, 0.48, 48), M.dark);
    plinth.position.set(0, -1.38, 0);
    root.add(plinth);

    /* ---------- toroidal core (nucleo) ---------- */
    const coreGroup = new THREE.Group();
    root.add(coreGroup);
    const core = part(new THREE.TorusGeometry(R, TUBE, 20, 96).rotateX(Math.PI / 2), coreMat);
    core.position.set(0, Y0, 0);
    coreGroup.add(core);

    /* ---------- single winding: 48 visible turns over 270° (bobina) ---------- */
    const windingGroup = new THREE.Group();
    root.add(windingGroup);
    const TURNS = 48;
    const turnGeo = new THREE.TorusGeometry(TUBE + 0.035, 0.032, 8, 24);
    const turnMat = copperMat;
    for (let k = 0; k < TURNS; k++) {
      const a = A_START + ((k + 0.5) / TURNS) * ARC;
      const turn = part(turnGeo, k % 2 ? turnMat : copperDark, { edges: false });
      turn.position.set(R * Math.cos(a), Y0, R * Math.sin(a));
      turn.rotation.y = -a;
      windingGroup.add(turn);
    }

    /* ---------- fixed terminals: common at 0 turns, line at 400 turns ---------- */
    const termR = R + TUBE + 0.24;
    const termPos = (a) => [termR * Math.cos(a), Y0 + 0.06, termR * Math.sin(a)];
    const [cx, cy, cz] = termPos(A_START);
    const [ex, ey, ez] = termPos(A_START + ARC);
    const commonPost = part(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 16), blueMat);
    commonPost.position.set(cx, cy, cz);
    root.add(commonPost);
    const commonNut = part(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 16), blueMat);
    commonNut.position.set(cx, cy + 0.14, cz);
    root.add(commonNut);
    const linePost = part(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 16), redMat);
    linePost.position.set(ex, ey, ez);
    root.add(linePost);
    const lineNut = part(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 16), redMat);
    lineNut.position.set(ex, ey + 0.14, ez);
    root.add(lineNut);

    /* ---------- pivot post under the wiper ---------- */
    const postMat = M.alloy;
    const post = part(new THREE.CylinderGeometry(0.13, 0.15, 1.34, 24), postMat);
    post.position.set(0, -0.91, 0);
    root.add(post);
    const collar = part(new THREE.CylinderGeometry(0.20, 0.20, 0.08, 24), M.dark);
    collar.position.set(0, -1.12, 0);
    root.add(collar);

    /* ---------- sliding contact assembly (contacto) ---------- */
    const contactGroup = new THREE.Group();
    root.add(contactGroup);
    const hub = part(new THREE.CylinderGeometry(0.22, 0.22, 0.22, 28), M.dark);
    hub.position.set(0, ARM_Y, 0);
    contactGroup.add(hub);
    const knob = part(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 20), M.alloy);
    knob.position.set(0, ARM_Y + 0.18, 0);
    contactGroup.add(knob);
    const arm = part(new THREE.BoxGeometry(R - 0.12, 0.11, 0.17), postMat);
    arm.position.set(0.12 + (R - 0.12) / 2, ARM_Y, 0);
    contactGroup.add(arm);
    const holder = part(new THREE.BoxGeometry(0.25, 0.20, 0.24), copperDark);
    holder.position.set(R, ARM_Y - 0.02, 0);
    contactGroup.add(holder);
    const brush = part(new THREE.CylinderGeometry(0.068, 0.068, 0.17, 16), carbonMat);
    brush.position.set(R, ARM_Y - 0.165, 0);
    contactGroup.add(brush);
    const brushTip = part(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), carbonMat);
    brushTip.position.set(R, Y0 + TUBE + 0.075, 0);
    contactGroup.add(brushTip);

    /* ---------- AC source box (always visible) ---------- */
    const boxX = -2.75, boxY = -1.22, boxZ = 0.85;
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
      const p = part(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M.copper);
      p.position.set(boxX + dx, boxY + 0.42, boxZ);
      root.add(p);
    });

    /* ---------- load lamp (always visible) ---------- */
    const lampX = 2.75, lampZ = 0.85;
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
      const p = part(new THREE.CylinderGeometry(0.04, 0.04, 0.10, 12), M.copper);
      p.position.set(lampX + dx, -1.40, lampZ);
      root.add(p);
    });

    /* ---------- wires ---------- */
    const wire = (pts, color, r = 0.025) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      root.add(part(new THREE.TubeGeometry(curve, 40, r, 8), toon(color), { edges: false }));
    };
    // source line post -> full-winding terminal (red)
    wire([
      [boxX + 0.20, boxY + 0.46, boxZ + 0.05], [-2.25, -0.92, 1.05], [-0.95, -1.02, 1.62],
      [0.55, -1.00, 1.70], [1.25, -0.84, 1.42], [ex, ey + 0.10, ez],
    ], HUES.red);
    // source common post -> common terminal (blue)
    wire([
      [boxX - 0.20, boxY + 0.46, boxZ + 0.05], [-2.95, -0.88, 1.05], [-2.15, -0.92, 1.42],
      [-1.62, -0.78, 1.36], [cx, ey + 0.10, cz],
    ], HUES.blue);
    // common terminal -> lamp left post (blue) along the front of the bench
    wire([
      [cx, ey - 0.10, cz], [cx - 0.12, -1.20, cz + 0.22], [-0.55, -1.50, 1.78],
      [0.85, -1.50, 1.78], [2.25, -1.46, 1.48], [lampX - 0.15, -1.36, lampZ + 0.04],
    ], HUES.blue);
    // slide post / knob -> lamp right post (ochre): adjustable output
    wire([
      [0.11, ARM_Y + 0.16, 0.06], [0.55, -0.02, 0.42], [1.35, -0.28, 0.78],
      [2.25, -0.78, 1.02], [lampX + 0.15, -1.36, lampZ + 0.04],
    ], HUES.ochre);

    /* ---------- alternating flux arrows inside the torus (flujo) ---------- */
    const FLUX_R = 0.80, ARROW_Y = Y0 + 0.10;
    const fluxGroup = new THREE.Group();
    root.add(fluxGroup);
    const fluxMat = toon(HUES.blue, {
      emissive: new THREE.Color(HUES.blue), emissiveIntensity: 0.35,
      transparent: true, opacity: 1,
    });
    const UP = new THREE.Vector3(0, 1, 0);
    const ARROWS = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const p = [FLUX_R * Math.cos(a), ARROW_Y, FLUX_R * Math.sin(a)];
      const d = [-Math.sin(a), 0, Math.cos(a)];          // tangent, increasing azimuth
      ARROWS.push({ p, d });
    }
    const arrows = ARROWS.map((a) => {
      const g = new THREE.Group();
      g.position.set(a.p[0], a.p[1], a.p[2]);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.26, 8), fluxMat);
      shaft.position.y = -0.06;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 10), fluxMat);
      head.position.y = 0.15;
      g.add(shaft, head);
      fluxGroup.add(g);
      return { g, d: a.d };
    });

    const brushAzimuth = () => A_START + clamp01(state.inputs?.toma ?? TAP_DEFAULT) * ARC;

    /* ---------- pose: closed-form from theta plus sliders ---------- */
    function pose(theta) {
      const phi = mod(theta, CYCLE);
      const q = solve(phi, state);
      const fNorm = q.pk > 0 ? clamp01(Math.abs(q.flux) / q.pk) : 0;
      const sign = q.flux >= 0 ? 1 : -1;

      // brush arm follows the tap
      const a = brushAzimuth();
      contactGroup.rotation.y = -a;

      fluxGroup.visible = flags.flujo && fNorm > 0.035;
      if (fluxGroup.visible) {
        const hue = sign > 0 ? HUES.blue : HUES.red;
        fluxMat.color.set(hue);
        fluxMat.emissive.set(hue);
        fluxMat.opacity = 0.35 + 0.65 * fNorm;
        const dir = new THREE.Vector3();
        arrows.forEach((ar) => {
          dir.set(ar.d[0] * sign, ar.d[1], ar.d[2] * sign).normalize();
          ar.g.quaternion.setFromUnitVectors(UP, dir);
        });
      }

      const glow = clamp01(q.I / LAMP_MAX);
      bulbMat.emissiveIntensity = 0.10 + 1.55 * glow;
      bulbMat.opacity = 0.50 + 0.30 * glow;
      filamentMat.emissiveIntensity = 0.20 + 2.20 * glow;
      copperMat.emissiveIntensity = 0.05 + 0.30 * glow;

      coreGroup.visible = flags.nucleo;
      windingGroup.visible = flags.bobina;
      contactGroup.visible = flags.contacto;
    }

    const brushAt = (v, s) => {
      const a = A_START + clamp01(s?.inputs?.toma ?? TAP_DEFAULT) * ARC;
      return v.set(R * Math.cos(a), Y0 + TUBE + 0.10, R * Math.sin(a));
    };
    const armAt = (v, s) => {
      const a = A_START + clamp01(s?.inputs?.toma ?? TAP_DEFAULT) * ARC;
      const r = 0.72;
      return v.set(r * Math.cos(a), ARM_Y, r * Math.sin(a));
    };

    return {
      root,
      pose,
      setLayer(key, on) {
        flags[key] = on;
      },
      callouts: [
        { n: 1, name: 'Núcleo toroidal', at: (v) => v.set(0, Y0 + TUBE + 0.03, R + 0.02) },
        { n: 2, name: 'Bobina de 400 espiras', at: (v) => v.set(-R * 0.78, Y0 + TUBE + 0.12, R * 0.56) },
        { n: 3, name: 'Terminal común', at: (v) => v.set(cx, ey + 0.20, cz) },
        { n: 4, name: 'Terminal de línea', at: (v) => v.set(ex, ey + 0.20, ez) },
        { n: 5, name: 'Fuente CA 230 V', at: (v) => v.set(boxX, boxY + 0.10, boxZ + 0.36) },
        { n: 6, name: 'Flujo magnético alterno', at: (v) => v.set(FLUX_R, ARROW_Y, 0) },
        { n: 7, name: 'Contacto deslizante', at: (v, s) => brushAt(v, s) },
        { n: 8, name: 'Brazo del contacto', at: (v, s) => armAt(v, s) },
        { n: 9, name: 'Eje de giro', at: (v) => v.set(0, ARM_Y + 0.22, 0) },
        { n: 10, name: 'Lámpara de carga', at: (v) => v.set(lampX, -0.94, lampZ + 0.30) },
        { n: 11, name: 'Base y soporte', at: (v) => v.set(0, -1.13, 0.97) },
        { n: 12, name: 'Sentido del flujo', at: (v) => v.set(-FLUX_R, ARROW_Y, 0) },
      ],
      readouts: [
        { label: 'Tensión de red', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).vin.toFixed(0)} V` },
        { label: 'Tensión de salida', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).Vout.toFixed(0)} V` },
        { label: 'Espiras activas', value: ({ s }) => `${Math.round(solve(mod(s.theta, CYCLE), s).Nact)} / ${N_TOTAL}` },
        { label: 'Corriente de carga', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).I.toFixed(2)} A` },
        { label: 'Potencia de carga', value: ({ s }) => `${solve(mod(s.theta, CYCLE), s).P.toFixed(0)} W` },
      ],
    };
  },
};
