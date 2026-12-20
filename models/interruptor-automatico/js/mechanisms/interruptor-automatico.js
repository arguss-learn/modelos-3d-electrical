/* =========================================================================
   Mechanism: 1-pole modular miniature circuit breaker (MCB), 230 V, curve C.
   A thermal bimetal trips on overloads above 1.13 In; a magnetic solenoid
   trips almost instantly from 5 In. Either one releases the latch, the
   opening spring separates the contacts and the arc is stretched into the
   splitter-plate chamber until it extinguishes.
   Driver theta = degrees of one close, trip and reset cycle.
   Everything is closed-form from theta plus the two sliders.
   ========================================================================= */
import { HUES, mod, clamp01, smooth } from '../kit.js';

// ---------- electrical and mechanical constants ----------
const CYCLE = 360;
const I_MAX = 100;                       // load-current slider, A
const I_DEFAULT = 32;                    // default load current, A
const IN_MIN = 6, IN_MAX = 32;           // rating slider, A
const IN_DEFAULT = 16;                   // default rating, A
const R_THERM = 1.13;                    // thermal threshold, x In
const R_MAG = 5.0;                       // curve C magnetic threshold, x In
const CLOSE_U = 0.42;                    // contact make, fraction of Cierre
const HANDLE_RISE = 0.55;                // handle OFF -> ON, fraction of Cierre
const HANDLE_FALL = 0.60;                // handle trip -> OFF, fraction of Rearme
const ARM_OPEN = 0.62;                   // moving-arm travel, radians
const OPEN_LAG = 0.035;                  // latch release -> contact part, Disparo
const OPEN_TRAVEL = 0.095;               // contact parting travel, Disparo
const ARC_KILL_U = 0.42;                 // arc extinction, fraction of Apertura
const PLOT_T_MAX = 8;                    // inverse-time plot full scale, s

const currentOf = (x) => Math.round(I_MAX * clamp01(x));
const calibreOf = (x) => Math.round(IN_MIN + (IN_MAX - IN_MIN) * clamp01(x));
const tripTime = (kind, ratio) => {
  if (kind === 'magnetic') return 0.04;
  if (kind === 'thermal') return Math.min(0.86, Math.max(0.08, 1.5 / (ratio * ratio - 1)));
  return 1;
};
const thermalSeconds = (ratio) => 2 / (ratio * ratio - 1);   // illustrative inverse-time curve

function solve(phi, s) {
  const p = mod(phi, CYCLE);
  const Iset = currentOf(s.input ?? I_DEFAULT / I_MAX);
  const In = calibreOf(s.inputs?.calibre ?? (IN_DEFAULT - IN_MIN) / (IN_MAX - IN_MIN));
  const ratio = In > 0 ? Iset / In : 0;
  const tripKind = Iset < 0.5 ? 'none' : ratio >= R_MAG ? 'magnetic' : ratio > R_THERM ? 'thermal' : 'none';
  const tripT = tripTime(tripKind, ratio);
  const phase = Math.min(5, Math.floor(p / 60));
  const u = (p - phase * 60) / 60;

  let handle = 1, closed = false, springLoad = 1, armOpen = 0;
  let arcPower = 0, arcStretch = 0, latchReleased = false, tripped = false;
  let plunger = 0, heatPhase = 0, magBuild = 0;

  if (phase === 0) {                       // Cierre, also when no trip follows
    handle = -1 + 2 * smooth(0, HANDLE_RISE, u);
    springLoad = smooth(0, CLOSE_U, u);
    closed = u >= CLOSE_U;
    heatPhase = closed ? 0.06 * (u - CLOSE_U) / (1 - CLOSE_U) : 0;
    magBuild = closed ? 0.30 : 0;
  } else if (tripKind === 'none') {
    // Below 1.13 In the breaker never trips: it stays closed after Cierre.
    handle = 1; closed = true; springLoad = 1;
    heatPhase = phase === 1 ? 0.10 + 0.20 * u
      : phase === 2 ? 0.30 + 0.55 * u
      : phase === 3 ? 0.85 - 0.25 * u
      : phase === 4 ? 0.60 - 0.40 * u
      : 0.20 - 0.15 * u;
    magBuild = 0.30 + 0.10 * u;
  } else if (phase === 1) {                // Cerrado
    handle = 1; closed = true; springLoad = 1;
    heatPhase = 0.10 + 0.20 * u;
    magBuild = 0.35 + 0.10 * u;
  } else if (phase === 2) {                // Sobrecarga
    handle = 1; closed = true; springLoad = 1;
    heatPhase = 0.30 + 0.55 * u;
    magBuild = 0.45 + 0.55 * u;
  } else if (phase === 3) {                // Disparo
    if (u < tripT) {
      handle = 1; closed = true; springLoad = 1;
      heatPhase = 0.85 + 0.15 * (u / tripT);
      magBuild = 1;
    } else {
      const dt = u - tripT;
      tripped = true; latchReleased = true;
      handle = 1 - smooth(0, 0.16, dt);
      springLoad = 1 - smooth(0, 0.10, dt);
      heatPhase = 1 - 0.30 * smooth(0, 0.25, dt);
      if (dt >= OPEN_LAG) {
        closed = false;
        armOpen = smooth(OPEN_LAG, OPEN_LAG + OPEN_TRAVEL, dt);
        arcPower = smooth(OPEN_LAG, OPEN_LAG + 0.025, dt);
        arcStretch = 0.38 * smooth(OPEN_LAG, OPEN_LAG + 0.20, dt);
        magBuild = 0;
      } else {
        closed = true;
        magBuild = tripKind === 'magnetic' ? 1 : 0.35;
      }
      if (tripKind === 'magnetic') plunger = smooth(0, 0.05, dt);
    }
  } else if (phase === 4) {                // Apertura
    tripped = true; latchReleased = true;
    handle = 0; closed = false; springLoad = 0; armOpen = 1;
    plunger = tripKind === 'magnetic' ? 1 : 0;
    heatPhase = 0.70 - 0.50 * smooth(0, 1, u);
    if (u < ARC_KILL_U) {
      arcPower = 1 - smooth(0.06, ARC_KILL_U, u);
      arcStretch = 0.38 + 0.62 * smooth(0, ARC_KILL_U, u);
    }
  } else {                                 // Rearme
    tripped = true; closed = false; armOpen = 1; springLoad = 0;
    handle = -smooth(0, HANDLE_FALL, u);
    latchReleased = u < 0.52;
    plunger = tripKind === 'magnetic' ? 1 - smooth(0.10, 0.55, u) : 0;
    heatPhase = 0.20 - 0.15 * smooth(0, 1, u);
  }

  const heatDrive = tripKind === 'magnetic' ? 0.10
    : tripKind === 'thermal' ? 0.62 + 0.38 * clamp01((ratio - R_THERM) / (2 - R_THERM))
    : 0.16;
  const heat = heatPhase * heatDrive;
  const mag = clamp01((ratio - 1.2) / (R_MAG - 1.2)) * magBuild;
  const conduction = closed ? 1 : 0;
  const actualI = Iset * conduction;
  const contact = closed ? 'cerrado' : armOpen > 0.02 && armOpen < 0.98 ? 'abriendo' : 'abierto';
  const arcOn = tripKind !== 'none' && arcPower > 0.01;
  return {
    p, u, phase, Iset, In, ratio, tripKind, tripT,
    tripAngle: 180 + 60 * tripT,
    handle, closed, springLoad, armOpen, latchReleased, tripped, plunger,
    heat, mag, conduction, actualI, contact, arcPower: arcOn ? arcPower : 0, arcStretch, arcOn,
  };
}

const NO_CURRENT = 'Sin corriente de carga no hay calentamiento ni fuerza magnética: el bimetal no se dobla, el electroimán no actúa y el interruptor permanece cerrado.';

// Common edge case: closed contacts with no load current.
function phaseText(s, make) {
  const q = solve(mod(s.theta, CYCLE), s);
  if (q.closed && q.Iset < 0.5) return NO_CURRENT;
  return make(q);
}
const fmt = (v, d = 0) => v.toFixed(d);

const PHASE_TEXT = {
  0: (s) => phaseText(s, (q) => {
    if (!q.closed) return `La manecilla sube de OFF a ON y comprime el resorte. Los contactos aún están abiertos; al cerrar, ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In) pasarán por el bimetal y la bobina.`;
    if (q.tripKind === 'none') return `Los contactos están cerrados y el resorte cargado. Con ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In) no se supera 1.13×In: el breaker permanece cerrado.`;
    if (q.tripKind === 'magnetic') return `Los contactos cierran y el resorte queda cargado. Con ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In) el electroimán ya está energizado y disparará al llegar a Disparo.`;
    return `Los contactos cierran y el resorte queda cargado. Con ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In) el bimetal empieza a calentarse: disparará durante la fase de Disparo.`;
  }),
  1: (s) => phaseText(s, (q) => {
    if (q.tripKind === 'none') return `Circuito cerrado con ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In): por debajo de 1.13×In el bimetal solo se templa y el electroimán no alcanza a disparar.`;
    if (q.tripKind === 'magnetic') return `Circuito cerrado: ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In) recorren el contacto móvil y la trenza de cobre. El electroimán de disparo ya está listo para actuar.`;
    return `Circuito cerrado: ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In) recorren el contacto móvil y la trenza de cobre. El bimetal acumula calor y el resorte espera retenido por el pestillo.`;
  }),
  2: (s) => phaseText(s, (q) => {
    if (q.tripKind === 'none') return `Con ${fmt(q.ratio, 2)}×In (${fmt(q.Iset)} A) no se supera el umbral térmico de 1.13×In. El pestillo aguanta, el resorte sigue comprimido y el breaker continúa cerrado.`;
    if (q.tripKind === 'magnetic') return `La corriente de ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In) energiza con fuerza la bobina de disparo. El émbolo se prepara para golpear el pestillo en cuanto comience la fase Disparo.`;
    return `La sobrecorriente de ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In) calienta el bimetal. La lámina se dobla hacia el pestillo y enrojece: el disparo térmico está a punto de producirse.`;
  }),
  3: (s) => phaseText(s, (q) => {
    if (q.tripKind === 'none') return `No hay disparo: con ${fmt(q.ratio, 2)}×In no se supera 1.13×In. El resorte sigue comprimido, los contactos cerrados y la carga conduce ${fmt(q.Iset)} A.`;
    if (!q.latchReleased) {
      if (q.tripKind === 'magnetic') return `El electroimán ya tiene corriente suficiente (${fmt(q.ratio, 2)}×In) y su émbolo va a golpear el pestillo: el disparo magnético llega casi de inmediato, hacia ${fmt(q.tripAngle)}°.`;
      return `El bimetal sigue doblando y empuja el pestillo. El disparo térmico se produce hacia ${fmt(q.tripAngle)}°; hasta entonces el resorte sigue comprimido y los contactos cerrados.`;
    }
    if (!q.closed) {
      return q.tripKind === 'magnetic'
        ? `El émbolo del electroimán golpea el pestillo y lo suelta: el resorte abre los contactos de golpe. Salta un arco entre el contacto fijo y el móvil, camino de la cámara apagachispas.`
        : `El bimetal caliente suelta el pestillo y el resorte expande su energía: los contactos se separan de golpe. El arco salta entre el contacto fijo y el móvil, hacia la cámara apagachispas.`;
    }
    return `El pestillo ya soltó el brazo y el resorte empieza a vencer la presión de los contactos: el arco está a punto de saltar entre el contacto fijo y el móvil.`;
  }),
  4: (s) => phaseText(s, (q) => {
    if (q.tripKind === 'none') return `Sin disparo no hay apertura: el breaker sigue cerrado con ${fmt(q.Iset)} A (${fmt(q.ratio, 2)}×In), el resorte comprimido y la carga encendida.`;
    return `Los contactos están abiertos y la corriente se corta. El arco asciende entre las placas de la cámara, se alarga y se enfría hasta extinguirse; la carga queda apagada.`;
  }),
  5: (s) => phaseText(s, (q) => {
    if (q.tripKind === 'none') return `No hubo disparo que rearmar: la manecilla sigue en ON, el pestillo retenido y la carga conduce ${fmt(q.Iset)} A.`;
    return `La manecilla baja de la posición disparada a OFF y el pestillo vuelve a engancharse. El resorte queda relajado, listo para comprimirse de nuevo en Cierre; la carga sigue apagada.`;
  }),
};

export default {
  id: 'interruptor-automatico',
  meta: {
    pageTitle: 'Cómo funciona un interruptor automático (breaker)',
    fig: 'Fig. 15',
    caption: 'Interruptor automático · 230 V · 16 A · curva C · riel DIN',
    title: 'Cómo un <em>interruptor automático</em> corta la sobrecorriente',
    lede: 'Un breaker termomagnético de 230 V y 16 A vigila la corriente de carga. El bimetal dispara con sobrecargas lentas y el electroimán con sobrecorrientes altas; al soltar el pestillo, el resorte abre los contactos y la cámara extingue el arco.',
    titleBlock: { title: 'Interruptor automático 230 V · 16 A', dwg: 'MCB-C16' },
    alt: 'Modelo 3D interactivo de un interruptor automático modular de un módulo sobre riel DIN: carcasa translúcida, manecilla pivotante, clip DIN, bornes con tornillos, contactos fijo y móvil, resorte de apertura, pestillo, bimetal térmico, electroimán de disparo, cámara apagachispas y carga resistiva',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 80,
  bounds: () => [0, 60, 120, 180, 240, 300],
  phaseAt: (phi) => Math.min(5, Math.floor(mod(phi, CYCLE) / 60)),
  phases: [
    {
      name: 'Cierre', nick: 'manecilla a ON', list: 'ON', short: 'CIERRE', key: 'Cierre',
      color: HUES.blue,
      text: PHASE_TEXT[0],
    },
    {
      name: 'Cerrado', nick: 'corriente circula', list: 'I', short: 'CERRADO', key: 'Cerrado',
      color: HUES.ochre,
      text: PHASE_TEXT[1],
    },
    {
      name: 'Sobrecarga', nick: 'bimetal caliente', list: 'I↑', short: 'SOBRECARGA', key: 'Sobrecarga',
      color: HUES.red,
      text: PHASE_TEXT[2],
    },
    {
      name: 'Disparo', nick: 'pestillo suelta', list: 'TRIP', short: 'DISPARO', key: 'Disparo',
      color: HUES.ochre,
      text: PHASE_TEXT[3],
    },
    {
      name: 'Apertura', nick: 'arco y corte', list: 'ARC', short: 'APERTURA', key: 'Apertura',
      color: HUES.red,
      text: PHASE_TEXT[4],
    },
    {
      name: 'Rearme', nick: 'vuelta a OFF', list: 'RESET', short: 'REARME', key: 'Rearme',
      color: HUES.grey,
      text: PHASE_TEXT[5],
    },
  ],
  instances: { count: 1, label: 'Interruptor automático', short: 'Breaker', offset: [0] },
  driver: {
    inputLabel: 'Corriente de carga',
    inputHint: 'Con 32 A y calibre de 16 A, el múltiplo es 2×In: el bimetal dispara a mitad de la fase Disparo. Desde 5×In el electroimán dispara casi al instante.',
    input: I_DEFAULT / I_MAX,
    target: () => 30,                    // one cycle every 2 s at 1x
    inputFormat: (x) => `${currentOf(x)} A`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  inputs: [
    {
      key: 'calibre', label: 'Calibre In', input: (IN_DEFAULT - IN_MIN) / (IN_MAX - IN_MIN),
      format: (x) => `${calibreOf(x)} A`,
      hint: 'Curva C: el bimetal dispara por encima de 1.13×In y el electroimán desde 5×In. Un calibre menor dispara con corrientes más bajas.',
    },
  ],
  speeds: [120, 30, 12, 4],
  speed: 30,
  gauge: {
    max: 6, red: R_MAG, minor: 0.25, major: 1, label: 'SOBRECORRIENTE · ×In', unit: '×In',
    tick: (v) => v.toFixed(0),
    value: (s) => solve(mod(s.theta, CYCLE), s).ratio,
    readout: (v) => v.toFixed(2),
  },
  plot: {
    label: 'Curva tiempo–corriente · disparo',
    draw(ctx, W, H, state, { INK_HEX, PAPER_HEX }) {
      const padL = 72, padB = 52, padT = 18, padR = 24;
      const pw = W - padL - padR, ph = H - padB - padT;
      const q = solve(mod(state.theta, CYCLE), state);
      const X = (r) => padL + pw * clamp01(r / 6);
      const Y = (t) => padT + ph * (1 - clamp01(t / PLOT_T_MAX));

      // magnetic instantaneous zone
      ctx.fillStyle = 'rgba(229,72,47,.08)';
      ctx.fillRect(X(R_MAG), padT, X(6) - X(R_MAG), ph);

      // grid
      ctx.strokeStyle = 'rgba(22,27,38,.14)';
      ctx.lineWidth = 1;
      for (const t of [0, 2, 4, 6, 8]) { ctx.beginPath(); ctx.moveTo(padL, Y(t)); ctx.lineTo(W - padR, Y(t)); ctx.stroke(); }
      for (let r = 1; r <= 6; r++) { ctx.beginPath(); ctx.moveTo(X(r), padT); ctx.lineTo(X(r), H - padB); ctx.stroke(); }

      // axes
      ctx.strokeStyle = 'rgba(22,27,38,.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB); ctx.stroke();

      // tick labels
      ctx.fillStyle = 'rgba(22,27,38,.62)';
      ctx.font = '500 18px Geist Mono';
      ctx.textAlign = 'right';
      for (const t of [0, 2, 4, 6, 8]) ctx.fillText(String(t), padL - 8, Y(t) + 6);
      ctx.textAlign = 'center';
      for (let r = 0; r <= 6; r++) ctx.fillText(String(r), X(r), H - padB + 21);
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.fillText('I / In', padL + pw / 2, H - 9);
      ctx.save();
      ctx.translate(18, padT + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText('t · s', 0, 0);
      ctx.restore();

      // thermal inverse-time curve (1.13 In to 5 In)
      ctx.strokeStyle = HUES.ochre;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let r = R_THERM; r <= R_MAG + 1e-6; r += 0.025) {
        const x = X(r), y = Y(Math.min(PLOT_T_MAX, thermalSeconds(r)));
        r === R_THERM ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // magnetic instantaneous segment (5 In to 6 In)
      ctx.strokeStyle = HUES.red;
      ctx.beginPath(); ctx.moveTo(X(R_MAG), Y(0.04)); ctx.lineTo(X(6), Y(0.04)); ctx.stroke();

      // magnetic threshold marker
      ctx.save();
      ctx.strokeStyle = 'rgba(229,72,47,.65)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(X(R_MAG), padT); ctx.lineTo(X(R_MAG), H - padB); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = HUES.red;
      ctx.font = '500 17px Geist Mono';
      ctx.textAlign = 'center';
      ctx.fillText('5×In', X(R_MAG), padT - 2);

      // operating point
      const px = X(Math.min(6, q.ratio));
      let py, label;
      const noTrip = q.Iset < 0.5 || q.ratio <= R_THERM;
      if (noTrip) {
        py = Y(0);
        label = q.Iset < 0.5 ? '0 A' : 'no dispara';
      } else if (q.ratio >= R_MAG) {
        py = Y(0.04);
        label = `instantáneo`;
      } else {
        const ts = thermalSeconds(q.ratio);
        py = Y(Math.min(PLOT_T_MAX, ts));
        label = `${ts.toFixed(1)} s`;
      }

      // guides
      ctx.save();
      ctx.strokeStyle = 'rgba(47,125,225,.55)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(px, H - padB); ctx.lineTo(px, py);
      if (!noTrip) ctx.lineTo(padL, py);
      ctx.stroke();
      ctx.restore();

      if (q.Iset >= 0.5) {
        ctx.fillStyle = PAPER_HEX;
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK_HEX;
        ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();
      }

      // annotation
      ctx.font = '500 19px Geist Mono';
      const txt = `${txtMul(q.ratio)} · ${label}`;
      const tw = ctx.measureText(txt).width;
      const right = px + 14 + tw > W - padR;
      ctx.textAlign = right ? 'right' : 'left';
      const tx = right ? px - 12 : px + 12;
      let ty = py - 16;
      if (ty < padT + 16) ty = py + 28;
      if (tx < padL + 4 && !right) ty = Math.min(H - padB - 12, py + 28);
      ctx.fillStyle = INK_HEX;
      ctx.fillText(txt, tx, ty);
    },
  },
  chart: {
    label: 'Ciclo de cierre, disparo y apertura',
    note: 'Arrastra para recorrer el ciclo. Hasta 1.13×In el breaker no dispara; por encima lo hace el bimetal, y desde 5×In el electroimán dispara al instante.',
    markers: [
      { at: 60 * CLOSE_U, kind: 'spark' },
      { at: (s) => solve(0, s).tripKind === 'none' ? null : 180 + 60 * solve(0, s).tripT, kind: 'tick' },
      { at: (s) => solve(0, s).tripKind === 'none' ? null : 240 + 60 * ARC_KILL_U, kind: 'spark' },
    ],
  },
  layers: [
    { key: 'carcasa', label: 'Carcasa', on: true },
    { key: 'contactos', label: 'Contactos', on: true },
    { key: 'resorte', label: 'Resorte', on: true },
    { key: 'disparo', label: 'Disparo', on: true },
    { key: 'arco', label: 'Arco', on: true },
  ],
  view: {
    target: [0.0, 0.48, 0.12], dir: [-9.8, 2.55, 2.55],
    radius: 4.55, radiusFigure: 4.25, radiusCompact: 5.15,
    minDist: 3.6, maxDist: 36,
    box: [[-0.8, -1.95, -3.45], [0.8, 3.42, 3.80]],
  },
  compactCallouts: [1, 3, 5, 8, 9, 13],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, springGeometry, flash, stream, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      carcasa: state.layers?.carcasa !== false,
      contactos: state.layers?.contactos !== false,
      resorte: state.layers?.resorte !== false,
      disparo: state.layers?.disparo !== false,
      arco: state.layers?.arco !== false,
    };

    /* ---------- palette ---------- */
    const copperMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.04 });
    const busMat = toon(HUES.red, { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0.10 });
    const padMat = toon('#dde5ef');
    const darkMat = toon('#3c4657');
    const ceramicMat = toon('#f1eee7');
    const latchMat = toon(HUES.blue);
    const bimetalMat = toon('#d8b56c', { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0 });
    const coilMat = toon('#c77b45', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.06 });
    const springMat = toon('#a9b8ca');
    const gripMat = toon(HUES.red, { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0.12 });
    const loadCoilMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.05 });

    /* ---------- canvas labels ---------- */
    function makeLabel(text, w, h, { fg = '#161b26', bg = 'rgba(248,249,251,.92)', border = null, weight = 600 } = {}) {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 192;
      const ctx = cv.getContext('2d');
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      const mesh = new THREE.PlaneGeometry(w, h);
      const plane = new THREE.Mesh(mesh, mat);
      plane.renderOrder = 2;
      const set = (str) => {
        ctx.clearRect(0, 0, 512, 192);
        if (bg) {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, 512, 192);
        }
        if (border) {
          ctx.strokeStyle = border; ctx.lineWidth = 8;
          ctx.strokeRect(4, 4, 504, 184);
        }
        let size = 104;
        do { ctx.font = `${weight} ${size}px Geist Mono, monospace`; size -= 2; } while (ctx.measureText(str).width > 462 && size > 24);
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(str, 256, 100);
        tex.needsUpdate = true;
      };
      set(text);
      plane.userData.set = set;
      return plane;
    }

    /* ---------- helpers for side cutaway (YZ plane, viewed from -X) ---------- */
    const prismZY = (pts, width) => {
      const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 8 });
      geo.rotateY(-Math.PI / 2);
      geo.translate(width / 2, 0, 0);
      return geo;
    };
    const addTube = (parent, pts, r, mat, seg = 40) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      parent.add(part(new THREE.TubeGeometry(curve, seg, r, 8), mat, { edges: false }));
    };

    /* ---------- bench ---------- */
    const base = part(new THREE.BoxGeometry(2.20, 0.18, 7.20), M.dark);
    base.position.set(0, -1.78, 0.12);
    root.add(base);
    const baseTop = part(new THREE.BoxGeometry(2.24, 0.07, 7.28), M.alloy);
    baseTop.position.set(0, -1.655, 0.12);
    root.add(baseTop);
    const BENCH_Y = -1.62;

    /* ---------- DIN rail (cross-section seen from the side) and stand ---------- */
    const railGroup = new THREE.Group();
    root.add(railGroup);
    const railProfile = [
      [-0.98, 0.16], [-0.58, 0.16], [-0.58, 0.215], [-0.905, 0.215],
      [-0.905, 0.745], [-0.58, 0.745], [-0.58, 0.80], [-0.98, 0.80],
    ];
    railGroup.add(part(prismZY(railProfile, 1.78), M.steel));
    for (const y of [0.34, 0.49, 0.64]) {
      const slot = part(new THREE.BoxGeometry(0.014, 0.15, 0.06), darkMat, { edges: false });
      slot.position.set(-0.896, y, -0.85);
      railGroup.add(slot);
    }
    const railPost = part(new THREE.BoxGeometry(0.28, 1.74, 0.18), M.dark);
    railPost.position.set(0, -0.71, -1.02);
    railGroup.add(railPost);
    const railFoot = part(new THREE.BoxGeometry(0.58, 0.08, 0.52), M.dark);
    railFoot.position.set(0, BENCH_Y + 0.04, -1.00);
    railGroup.add(railFoot);

    /* ---------- translucent 1-module MCB casing ---------- */
    const casingGroup = new THREE.Group();
    casingGroup.name = 'casing';
    root.add(casingGroup);

    const MCB_W = 0.92;
    const MCB_PROFILE = [
      [-0.58, -1.18], [1.60, -1.18], [1.98, -0.88], [1.98, 0.44],
      [2.36, 0.80], [2.36, 2.04], [2.04, 2.46], [1.26, 2.90],
      [0.10, 2.90], [-0.58, 2.30],
    ];
    const halfW = MCB_W / 2 - 0.012;
    [-1, 1].forEach((side) => {
      const geo = prismZY(MCB_PROFILE, halfW);
      const shell = ghost(geo, 22);
      shell.add(new THREE.LineSegments(
        new THREE.EdgesGeometry(geo, 22),
        new THREE.LineBasicMaterial({ color: '#161b26', transparent: true, opacity: 0.26 }),
      ));
      shell.position.x = side * (halfW / 2 + 0.012);
      casingGroup.add(shell);
    });
    const backPlate = part(new THREE.BoxGeometry(0.66, 3.34, 0.045), M.dark);
    backPlate.position.set(0, 0.72, -0.34);
    casingGroup.add(backPlate);

    // DIN clip: two jaws, spine and rear release tab.
    const clipTop = part(new THREE.BoxGeometry(0.62, 0.065, 0.28), M.alloy);
    clipTop.position.set(0, 0.80, -0.60);
    casingGroup.add(clipTop);
    const clipBottom = part(new THREE.BoxGeometry(0.62, 0.075, 0.30), M.steel);
    clipBottom.position.set(0, 0.145, -0.60);
    casingGroup.add(clipBottom);
    const clipSpine = part(new THREE.BoxGeometry(0.62, 0.72, 0.055), M.alloy);
    clipSpine.position.set(0, 0.48, -0.455);
    casingGroup.add(clipSpine);
    const clipLever = part(new THREE.BoxGeometry(0.26, 1.22, 0.06), M.steel);
    clipLever.position.set(0, -0.45, -0.65);
    clipLever.rotation.x = 0.17;
    casingGroup.add(clipLever);
    const clipFoot = part(new THREE.BoxGeometry(0.36, 0.10, 0.085), M.steel);
    clipFoot.position.set(0, -1.022, -0.748);
    clipFoot.rotation.x = 0.17;
    casingGroup.add(clipFoot);
    const clipNotch = part(new THREE.BoxGeometry(0.18, 0.045, 0.09), darkMat, { edges: false });
    clipNotch.position.set(0, -1.075, -0.757);
    clipNotch.rotation.x = 0.17;
    casingGroup.add(clipNotch);

    // Front bezel around the toggle slot.
    [-0.365, 0.365].forEach((x) => {
      const bar = part(new THREE.BoxGeometry(0.035, 1.20, 0.05), toon('#c3ccd8'));
      bar.position.set(x, 1.43, 2.368);
      casingGroup.add(bar);
    });
    [0.84, 2.02].forEach((y) => {
      const bar = part(new THREE.BoxGeometry(0.765, 0.035, 0.05), toon('#c3ccd8'));
      bar.position.set(0, y, 2.368);
      casingGroup.add(bar);
    });
    const slot = new THREE.Group();
    slot.name = 'slot';
    slot.position.set(0, 1.42, 2.366);
    casingGroup.add(slot);
    const slotBody = part(new THREE.BoxGeometry(0.16, 0.68, 0.028), darkMat, { edges: false });
    slot.add(slotBody);
    [-0.34, 0.34].forEach((dy) => {
      const cap = part(new THREE.CylinderGeometry(0.08, 0.08, 0.028, 20).rotateX(Math.PI / 2), darkMat, { edges: false });
      cap.position.y = dy;
      slot.add(cap);
    });

    // Front markings, rating badge and status flag on the lower face.
    const ratingLabel = makeLabel('C16', 0.52, 0.21, { fg: '#161b26', bg: 'rgba(248,249,251,.95)', border: '#161b26', weight: 600 });
    ratingLabel.position.set(-0.03, -0.12, 1.992);
    casingGroup.add(ratingLabel);
    const voltageLabel = makeLabel('230/400 V~', 0.64, 0.19, { fg: '#161b26', bg: null, weight: 600 });
    voltageLabel.position.set(-0.03, -0.35, 1.992);
    casingGroup.add(voltageLabel);
    const breakingLabel = makeLabel('6000 A · 50 Hz', 0.64, 0.17, { fg: 'rgba(22,27,38,.68)', bg: null, weight: 600 });
    breakingLabel.position.set(-0.03, -0.56, 1.992);
    casingGroup.add(breakingLabel);

    const onLabel = makeLabel('ON', 0.17, 0.075, { fg: 'rgba(22,27,38,.74)', bg: null, weight: 600 });
    onLabel.position.set(-0.27, 1.68, 2.392);
    casingGroup.add(onLabel);
    const offLabel = makeLabel('OFF', 0.19, 0.075, { fg: 'rgba(22,27,38,.58)', bg: null, weight: 600 });
    offLabel.position.set(-0.27, 1.00, 2.392);
    casingGroup.add(offLabel);

    const indicatorMat = toon(HUES.red, { emissive: new THREE.Color(HUES.red), emissiveIntensity: 0.6 });
    const indFrame = part(new THREE.BoxGeometry(0.30, 0.19, 0.035), darkMat);
    indFrame.position.set(0.22, 0.20, 1.992);
    casingGroup.add(indFrame);
    const indicator = part(new THREE.BoxGeometry(0.21, 0.11, 0.022), indicatorMat, { edges: false });
    indicator.position.set(0.22, 0.20, 2.014);
    casingGroup.add(indicator);

    // Top and bottom terminal wells with screw heads.
    const TOP_SCREW_Y = 2.905, BOT_SCREW_Y = -1.195;
    const terminalWell = (y) => {
      const well = part(new THREE.BoxGeometry(0.58, 0.045, 0.52), darkMat);
      well.position.set(0, y, 0.95);
      casingGroup.add(well);
      const screw = part(new THREE.CylinderGeometry(0.13, 0.13, 0.075, 22), M.steel);
      screw.position.set(0, y + Math.sign(y) * 0.035, 0.95);
      casingGroup.add(screw);
      const slotBar = part(new THREE.BoxGeometry(0.18, 0.018, 0.035), darkMat, { edges: false });
      slotBar.position.set(0, y + Math.sign(y) * 0.077, 0.95);
      casingGroup.add(slotBar);
    };
    terminalWell(TOP_SCREW_Y);
    terminalWell(BOT_SCREW_Y);

    /* ---------- toggle handle (stays visible when casing is hidden) ---------- */
    const handleGroup = new THREE.Group();
    handleGroup.name = 'toggle';
    handleGroup.position.set(0, 1.42, 2.16);
    root.add(handleGroup);
    const toggleAxle = part(new THREE.CylinderGeometry(0.075, 0.075, 0.30, 18).rotateZ(Math.PI / 2), M.dark);
    handleGroup.add(toggleAxle);
    const toggleStem = part(new THREE.BoxGeometry(0.18, 0.13, 0.26), M.steel);
    toggleStem.position.set(0, 0, 0.15);
    handleGroup.add(toggleStem);
    const grip = part(new THREE.BoxGeometry(0.20, 0.32, 0.14), gripMat);
    grip.position.set(0, 0, 0.36);
    handleGroup.add(grip);
    const gripBand = part(new THREE.BoxGeometry(0.205, 0.045, 0.15), toon('#f8f9fb'), { edges: false });
    gripBand.position.set(0, 0, 0.36);
    handleGroup.add(gripBand);
    /* ---------- current path: lugs, fixed contact, moving arm, shunt ---------- */
    const contactGroup = new THREE.Group();
    root.add(contactGroup);
    const terminalLug = (y) => {
      const block = part(new THREE.BoxGeometry(0.36, 0.30, 0.40), copperMat);
      block.position.set(0, y, 0.95);
      contactGroup.add(block);
      const clamp = part(new THREE.BoxGeometry(0.42, 0.055, 0.46), darkMat);
      clamp.position.set(0, y + 0.09, 0.95);
      contactGroup.add(clamp);
    };
    terminalLug(2.72);
    terminalLug(-0.99);

    // Top (line) terminal bus runs down behind the arc chamber to the fixed contact.
    addTube(contactGroup, [
      [0.14, 2.70, 0.95], [0.20, 2.56, 0.82], [0.20, 2.42, 0.66], [0.20, 1.68, 0.62],
    ], 0.052, copperMat, 34);
    // Bottom (load) terminal bus returns from the trip solenoid base.
    addTube(contactGroup, [
      [0, -0.96, 0.93], [-0.06, -0.84, 0.90], [-0.08, -0.60, 0.86], [-0.08, -0.32, 0.82],
      [-0.06, -0.08, 0.80], [-0.04, 0.01, 0.74], [-0.02, 0.03, 0.67],
    ], 0.050, copperMat, 40);
    const fixedBus = part(new THREE.BoxGeometry(0.15, 0.50, 0.15), copperMat);
    fixedBus.position.set(0.20, 1.42, 0.62);
    contactGroup.add(fixedBus);
    const fixedPad = part(new THREE.BoxGeometry(0.28, 0.11, 0.26), padMat);
    fixedPad.position.set(0, 1.245, 0.63);
    contactGroup.add(fixedPad);

    const ARM_PIVOT = new THREE.Vector3(0, 1.12, 1.12);
    const ARM_LEN = 0.52;
    const armGroup = new THREE.Group();
    armGroup.position.copy(ARM_PIVOT);
    contactGroup.add(armGroup);
    const armBar = part(new THREE.BoxGeometry(0.22, 0.10, ARM_LEN), copperMat);
    armBar.position.set(0, 0, -ARM_LEN / 2);
    armGroup.add(armBar);
    const movingPad = part(new THREE.BoxGeometry(0.26, 0.12, 0.18), padMat);
    movingPad.position.set(0, 0.018, -0.50);
    armGroup.add(movingPad);
    const armLug = part(new THREE.BoxGeometry(0.16, 0.09, 0.12), darkMat, { edges: false });
    armLug.position.set(0, -0.06, -0.10);
    armGroup.add(armLug);
    const pivotPlate = part(new THREE.BoxGeometry(0.07, 0.28, 0.28), darkMat);
    pivotPlate.position.set(0.22, 1.10, 1.13);
    contactGroup.add(pivotPlate);
    const pivotPin = part(new THREE.CylinderGeometry(0.085, 0.085, 0.38, 24).rotateZ(Math.PI / 2), M.dark);
    pivotPin.position.copy(ARM_PIVOT);
    contactGroup.add(pivotPin);
    const pivotCap = part(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 20).rotateZ(Math.PI / 2), M.alloy);
    pivotCap.position.set(-0.205, ARM_PIVOT.y, ARM_PIVOT.z);
    contactGroup.add(pivotCap);

    // Flexible copper shunt from the moving arm back up to the bimetal anchor.
    addTube(contactGroup, [
      [-0.10, 1.12, 1.10], [-0.10, 1.00, 0.98], [-0.10, 0.95, 0.72], [-0.10, 1.04, 0.42],
      [-0.10, 1.42, 0.26], [-0.10, 1.90, 0.22], [-0.10, 2.28, 0.21], [-0.08, 2.40, 0.16],
    ], 0.045, copperMat, 72);

    /* ---------- opening spring under the moving arm ---------- */
    const springGroup = new THREE.Group();
    root.add(springGroup);
    const SPRING = { x: 0, y: 0.30, z: 1.02 };
    const springBase = part(new THREE.BoxGeometry(0.34, 0.06, 0.26), M.dark);
    springBase.position.set(SPRING.x, SPRING.y - 0.03, SPRING.z);
    springGroup.add(springBase);
    const guideRod = part(new THREE.CylinderGeometry(0.022, 0.022, 0.94, 12), M.steel);
    guideRod.position.set(SPRING.x, SPRING.y + 0.44, SPRING.z);
    springGroup.add(guideRod);
    const springCoil = part(springGeometry(0.105, 7, 0.020), springMat, { edges: false });
    springCoil.position.set(SPRING.x, SPRING.y, SPRING.z);
    springGroup.add(springCoil);
    const springTop = part(new THREE.BoxGeometry(0.32, 0.055, 0.24), M.alloy);
    springTop.position.set(SPRING.x, SPRING.y, SPRING.z);
    springGroup.add(springTop);
    const springLink = part(new THREE.BoxGeometry(0.04, 1, 0.04), M.steel, { edges: false });
    springGroup.add(springLink);

    /* ---------- trip mechanism: latch, bimetal, lever, solenoid ---------- */
    const tripGroup = new THREE.Group();
    root.add(tripGroup);

    // blue carrier link from the handle axis to the latch
    const carrierLink = part(new THREE.BoxGeometry(0.09, 0.08, 0.64), latchMat);
    carrierLink.position.set(0.12, 1.48, 1.82);
    carrierLink.rotation.x = 0.10;
    tripGroup.add(carrierLink);

    // latch pawl that holds the moving arm closed
    const latchGroup = new THREE.Group();
    latchGroup.position.set(0, 1.66, 1.40);
    tripGroup.add(latchGroup);
    const pawl = part(new THREE.BoxGeometry(0.14, 0.30, 0.12), latchMat);
    latchGroup.add(pawl);
    const hook = part(new THREE.BoxGeometry(0.16, 0.10, 0.22), latchMat);
    hook.position.set(0, -0.21, -0.06);
    latchGroup.add(hook);
    const latchTail = part(new THREE.BoxGeometry(0.14, 0.12, 0.16), latchMat);
    latchTail.position.set(0, 0.16, 0.10);
    latchGroup.add(latchTail);
    const latchPin = part(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 20).rotateZ(Math.PI / 2), M.steel);
    latchGroup.add(latchPin);
    const latchCap = part(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 18).rotateZ(Math.PI / 2), M.alloy);
    latchCap.position.set(-0.195, 0, 0);
    latchGroup.add(latchCap);

    // horizontal bimetal strip above the arc chamber, anchored at the rear
    const BIMETAL = { x: 0, y: 2.42, z: 0.12, len: 1.14 };
    const bimetalGroup = new THREE.Group();
    bimetalGroup.position.set(BIMETAL.x, BIMETAL.y, BIMETAL.z);
    tripGroup.add(bimetalGroup);
    const passiveStrip = part(new THREE.BoxGeometry(0.18, 0.04, BIMETAL.len), M.steel);
    passiveStrip.position.set(0, -0.022, BIMETAL.len / 2 + 0.02);
    bimetalGroup.add(passiveStrip);
    const activeStrip = part(new THREE.BoxGeometry(0.18, 0.05, BIMETAL.len), bimetalMat);
    activeStrip.position.set(0, 0.026, BIMETAL.len / 2 + 0.02);
    bimetalGroup.add(activeStrip);
    const bimetalClamp = part(new THREE.BoxGeometry(0.26, 0.16, 0.14), darkMat);
    bimetalClamp.position.set(0, 0, 0.02);
    bimetalGroup.add(bimetalClamp);
    const bimetalFoot = part(new THREE.BoxGeometry(0.16, 0.10, 0.12), copperMat);
    bimetalFoot.position.set(0, -0.09, 0.035);
    bimetalGroup.add(bimetalFoot);
    const bimetalTip = part(new THREE.BoxGeometry(0.16, 0.12, 0.12), ceramicMat);
    bimetalTip.position.set(0, -0.06, 1.14);
    bimetalGroup.add(bimetalTip);

    // copper lead from the bimetal anchor down to the trip solenoid
    addTube(tripGroup, [
      [0.08, 2.34, 0.06], [0.09, 1.95, 0.06], [0.09, 1.38, 0.08],
      [0.08, 1.06, 0.18], [0.04, 0.96, 0.42], [0.00, 0.90, 0.60], [0.00, 0.88, 0.64],
    ], 0.055, copperMat, 44);

    // trip lever: left bar lifted by the plunger, right finger pushed by the bimetal
    const tripLever = new THREE.Group();
    tripLever.position.set(0, 1.40, 1.18);
    tripGroup.add(tripLever);
    const leverBar = part(new THREE.BoxGeometry(0.12, 0.10, 0.62), latchMat);
    leverBar.position.set(0, 0.05, -0.27);
    tripLever.add(leverBar);
    const leverFinger = part(new THREE.BoxGeometry(0.12, 0.52, 0.10), latchMat);
    leverFinger.position.set(0, 0.30, 0.10);
    tripLever.add(leverFinger);
    const leverPad = part(new THREE.BoxGeometry(0.16, 0.10, 0.16), padMat);
    leverPad.position.set(0, 0.58, 0.10);
    tripLever.add(leverPad);
    const leverPin = part(new THREE.CylinderGeometry(0.06, 0.06, 0.30, 18).rotateZ(Math.PI / 2), M.steel);
    tripLever.add(leverPin);
    const leverCap = part(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 18).rotateZ(Math.PI / 2), M.alloy);
    leverCap.position.set(-0.175, 0, 0);
    tripLever.add(leverCap);

    // vertical magnetic trip solenoid with plunger
    const magBack = part(new THREE.BoxGeometry(0.07, 0.86, 0.30), M.dark);
    magBack.position.set(0.23, 0.44, 0.64);
    tripGroup.add(magBack);
    const magGroup = new THREE.Group();
    magGroup.position.set(0, 0.04, 0.64);
    tripGroup.add(magGroup);
    const magBase = part(new THREE.BoxGeometry(0.40, 0.08, 0.40), M.dark);
    magBase.position.set(0, -0.02, 0);
    magGroup.add(magBase);
    const magCore = part(new THREE.CylinderGeometry(0.065, 0.065, 0.82, 18), darkMat, { edges: false });
    magCore.position.y = 0.41;
    magGroup.add(magCore);
    const magCoil = part(springGeometry(0.16, 7, 0.028), coilMat, { edges: false });
    magCoil.scale.y = 0.80;
    magGroup.add(magCoil);
    [0, 0.80].forEach((y) => {
      const ring = part(new THREE.TorusGeometry(0.16, 0.032, 8, 28).rotateX(Math.PI / 2), M.dark, { edges: false });
      ring.position.y = y;
      magGroup.add(ring);
    });
    const plungerGroup = new THREE.Group();
    magGroup.add(plungerGroup);
    const plungerRod = part(new THREE.CylinderGeometry(0.052, 0.052, 1.04, 18), M.steel);
    plungerRod.position.y = 0.55;
    plungerGroup.add(plungerRod);
    const plungerCap = part(new THREE.CylinderGeometry(0.095, 0.095, 0.09, 20), M.dark);
    plungerCap.position.y = 1.055;
    plungerGroup.add(plungerCap);
    const magGlow = flash(0.9);
    magGlow.position.set(-0.19, 0.44, 0.64);
    magGlow.material.opacity = 0;
    tripGroup.add(magGlow);

    /* ---------- arc chamber with splitter plates ---------- */
    const chamberGroup = new THREE.Group();
    root.add(chamberGroup);
    const archBack = part(new THREE.BoxGeometry(0.05, 0.80, 0.70), M.dark);
    archBack.position.set(0.135, 1.88, 0.82);
    chamberGroup.add(archBack);
    [0.455, 1.185].forEach((z) => {
      const wall = part(new THREE.BoxGeometry(0.30, 0.80, 0.055), M.alloy);
      wall.position.set(-0.03, 1.88, z);
      chamberGroup.add(wall);
    });
    const chamberTop = part(new THREE.BoxGeometry(0.30, 0.055, 0.78), M.alloy);
    chamberTop.position.set(-0.03, 2.285, 0.82);
    chamberGroup.add(chamberTop);
    for (let i = 0; i < 8; i++) {
      const plate = part(new THREE.BoxGeometry(0.24, 0.034, 0.62), toon('#6f7b8d'));
      plate.position.set(-0.03, 1.58 + i * 0.09, 0.82);
      chamberGroup.add(plate);
    }

    /* ---------- arc effect ---------- */
    const arcFx = new THREE.Group();
    root.add(arcFx);
    const ARC_N = 14;
    const ARC_DEFS = [
      { color: HUES.red, amp: 0.12, seed: 1.3, width: 0.95 },
      { color: '#f59e0b', amp: 0.085, seed: 3.7, width: 0.95 },
      { color: '#fff3c4', amp: 0.045, seed: 6.1, width: 0.95 },
    ];
    const arcLines = ARC_DEFS.map((d) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_N * 3), 3));
      const mat = new THREE.LineBasicMaterial({ color: d.color, transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.renderOrder = 4;
      arcFx.add(line);
      return { ...d, geo, mat };
    });
    const arcFlashA = flash(1);
    const arcFlashB = flash(1);
    const arcFlashC = flash(1);
    [arcFlashA, arcFlashB, arcFlashC].forEach((s) => { s.material.opacity = 0; root.add(s); });

    /* ---------- bench power source (left) and resistive load (right) ---------- */
    const sideLabel = (parent, text, w, h, opt) => {
      const { x, y, z, fg = '#161b26', bg = null, border = null, weight = 600 } = opt;
      const l = makeLabel(text, w, h, { fg, bg, border, weight });
      l.position.set(x, y, z);
      l.rotation.y = -Math.PI / 2;
      parent.add(l);
      return l;
    };
    const makePost = (z) => {
      const post = part(new THREE.CylinderGeometry(0.055, 0.055, 0.20, 16), copperMat);
      post.position.set(0, BENCH_Y + 0.86 + 0.10, z);
      root.add(post);
      const nut = part(new THREE.CylinderGeometry(0.10, 0.10, 0.05, 16), M.steel);
      nut.position.set(0, BENCH_Y + 0.86 + 0.17, z);
      root.add(nut);
      return new THREE.Vector3(0, BENCH_Y + 0.86 + 0.20, z);
    };

    const SRC = { x: 0, y: -1.19, z: -2.78 };
    const srcBox = part(new THREE.BoxGeometry(1.05, 0.86, 0.78), M.dark);
    srcBox.position.set(SRC.x, SRC.y, SRC.z);
    root.add(srcBox);
    const srcPanel = part(new THREE.BoxGeometry(0.035, 0.64, 0.62), M.alloy);
    srcPanel.position.set(-0.53, SRC.y, SRC.z);
    root.add(srcPanel);
    sideLabel(root, 'FUENTE', 0.50, 0.19, { x: -0.552, y: SRC.y + 0.15, z: SRC.z, fg: '#161b26' });
    sideLabel(root, '230 V~ · 50 Hz', 0.56, 0.16, { x: -0.552, y: SRC.y - 0.11, z: SRC.z, fg: HUES.blue });
    const srcPostN = makePost(SRC.z - 0.22);
    const srcPostL = makePost(SRC.z + 0.22);

    const LD = { x: 0, y: -1.19, z: 2.82 };
    const ldBack = part(new THREE.BoxGeometry(0.06, 0.86, 0.78), M.dark);
    ldBack.position.set(0.495, LD.y, LD.z);
    root.add(ldBack);
    [-0.40, 0.40].forEach((dy) => {
      const plate = part(new THREE.BoxGeometry(1.05, 0.06, 0.78), M.dark);
      plate.position.set(0, LD.y + dy, LD.z);
      root.add(plate);
    });
    [-0.36, 0.36].forEach((dz) => {
      const wall = part(new THREE.BoxGeometry(1.05, 0.86, 0.06), M.dark);
      wall.position.set(0, LD.y, LD.z + dz);
      root.add(wall);
    });
    // framed window on the cutaway face
    const ldTopBar = part(new THREE.BoxGeometry(0.05, 0.14, 0.78), M.alloy);
    ldTopBar.position.set(-0.505, -0.81, LD.z);
    root.add(ldTopBar);
    const ldBotBar = part(new THREE.BoxGeometry(0.05, 0.20, 0.78), M.alloy);
    ldBotBar.position.set(-0.505, -1.52, LD.z);
    root.add(ldBotBar);
    [-0.355, 0.355].forEach((dz) => {
      const jamb = part(new THREE.BoxGeometry(0.05, 0.60, 0.07), M.alloy);
      jamb.position.set(-0.505, -1.16, LD.z + dz);
      root.add(jamb);
    });
    sideLabel(root, 'CARGA R', 0.50, 0.10, { x: -0.533, y: -0.81, z: LD.z, fg: '#161b26' });
    sideLabel(root, '230 V~', 0.42, 0.11, { x: -0.533, y: -1.52, z: LD.z, fg: '#161b26' });

    const LOAD_Y = -1.15;
    const LOAD_X = -0.02;
    const loadCore = part(new THREE.CylinderGeometry(0.075, 0.075, 0.58, 20).rotateX(Math.PI / 2), ceramicMat);
    loadCore.position.set(LOAD_X, LOAD_Y, LD.z);
    root.add(loadCore);
    [-0.29, 0.29].forEach((dz) => {
      const collar = part(new THREE.CylinderGeometry(0.115, 0.115, 0.045, 18).rotateX(Math.PI / 2), ceramicMat);
      collar.position.set(LOAD_X, LOAD_Y, LD.z + dz);
      root.add(collar);
    });
    const loadCoil = part(springGeometry(0.125, 8, 0.020), loadCoilMat, { edges: false });
    loadCoil.position.set(LOAD_X, LOAD_Y, LD.z - 0.28);
    loadCoil.rotation.x = Math.PI / 2;
    loadCoil.scale.y = 0.56;
    root.add(loadCoil);
    [-1, 1].forEach((side) => {
      addTube(root, [
        [LOAD_X, LOAD_Y, LD.z + side * 0.31],
        [LOAD_X - 0.10, LOAD_Y - 0.01, LD.z + side * 0.34],
        [LOAD_X - 0.14, -0.90, LD.z + side * 0.30],
        [LOAD_X - 0.10, -0.66, LD.z + side * 0.24],
        [0, -0.585, LD.z + side * 0.22],
      ], 0.026, copperMat, 34);
    });
    const loadPostL = makePost(LD.z - 0.22);
    const loadPostR = makePost(LD.z + 0.22);
    const loadGlow = flash(1.0);
    loadGlow.position.set(-0.16, LOAD_Y, LD.z);
    loadGlow.material.opacity = 0;
    root.add(loadGlow);

    /* ---------- wires and current streams ---------- */
    const wire = (pts, color, r = 0.035) => {
      const parent = root;
      parent.add(part(new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 72, r, 8,
      ), toon(color), { edges: false }));
    };
    const livePts = [
      [0, -0.58, SRC.z + 0.22], [-0.12, -0.44, -2.52], [-0.24, 0.10, -2.42], [-0.26, 1.30, -2.25],
      [-0.26, 2.50, -1.90], [-0.22, 3.16, -1.20], [-0.10, 3.28, -0.30], [0, 3.14, 0.42],
      [0, 3.02, 0.80], [0, 2.88, 0.94],
    ];
    const loadPts = [
      [0, -1.12, 0.95], [-0.10, -1.24, 0.98], [-0.22, -1.44, 1.18], [-0.24, -1.52, 1.62],
      [-0.24, -1.52, 2.02], [-0.20, -1.36, 2.32], [-0.12, -1.02, 2.50], [-0.04, -0.72, 2.58],
      [0, -0.58, LD.z - 0.22],
    ];
    const neutralPts = [
      [0, -0.58, SRC.z - 0.22], [0.12, -0.66, -3.06], [0.48, -0.74, -3.08], [0.62, -1.20, -3.10],
      [0.62, -1.52, -2.96], [0.62, -1.56, -2.55], [0.62, -1.57, 0.10], [0.62, -1.56, 2.30],
      [0.62, -1.52, 2.76], [0.62, -1.20, 2.98], [0.50, -0.78, 3.08], [0.14, -0.64, 3.06],
      [0, -0.58, LD.z + 0.22],
    ];
    wire(livePts, HUES.red, 0.035);
    wire(loadPts, HUES.red, 0.035);
    wire(neutralPts, HUES.blue, 0.035);
    const liveStream = stream(livePts.map((p) => new THREE.Vector3(...p)), HUES.ochre, { count: 18, size: 5, parent: root });
    const loadStream = stream(loadPts.map((p) => new THREE.Vector3(...p)), HUES.ochre, { count: 18, size: 5, parent: root });
    const neutralStream = stream(neutralPts.map((p) => new THREE.Vector3(...p)), HUES.blue, { count: 22, size: 5, parent: root });

    let lastTheta = state.theta ?? 0;
    let lastCal = '';
    const cur = (s) => solve(mod(s.theta, CYCLE), s);
    const tmpLug = new THREE.Vector3();
    const armLocal = (v, q, lx, ly, lz) => {
      const a = ARM_OPEN * q.armOpen;
      const c = Math.cos(a), sn = Math.sin(a);
      return v.set(
        ARM_PIVOT.x + lx,
        ARM_PIVOT.y + ly * c - lz * sn,
        ARM_PIVOT.z + ly * sn + lz * c,
      );
    };
    const armPoint = (v, q, lx, ly, lz) => armLocal(v, q, lx, ly, lz);
    const springScaleOf = (q) => 0.50 + 0.34 * (1 - q.springLoad);

    function updateArc(q, phi) {
      const tip = armPoint(new THREE.Vector3(), q, -0.18, 0.075, -0.50);
      const F = new THREE.Vector3(-0.18, 1.195, 0.63);
      const top = new THREE.Vector3(-0.18, 2.27, 0.86);
      const end = tip.clone().lerp(top, clamp01(q.arcStretch) * 0.94);
      const ang = phi * 0.18;
      arcLines.forEach((ln) => {
        const pos = ln.geo.attributes.position;
        for (let k = 0; k < ARC_N; k++) {
          const t = k / (ARC_N - 1);
          const w = Math.sin(Math.PI * t);
          const amp = ln.amp * w * (0.45 + 0.55 * q.arcPower);
          const x = F.x + (end.x - F.x) * t + amp * 0.55 * Math.sin(t * 21 + ln.seed + ang);
          const y = F.y + (end.y - F.y) * t + amp * 0.6 * Math.sin(t * 17 + ln.seed * 1.7 - ang);
          const z = F.z + (end.z - F.z) * t + amp * 0.9 * Math.sin(t * 13 + ln.seed * 2.3 + ang * 0.5);
          pos.setXYZ(k, x, y, z);
        }
        pos.needsUpdate = true;
        ln.mat.opacity = 0.35 + 0.65 * q.arcPower;
      });
      const mid = F.clone().add(end).multiplyScalar(0.5);
      arcFlashA.position.copy(F);
      arcFlashA.scale.setScalar(0.42 + 0.28 * q.arcPower);
      arcFlashA.material.opacity = 0.72 * q.arcPower;
      arcFlashB.position.copy(end);
      arcFlashB.scale.setScalar(0.36 + 0.26 * q.arcPower);
      arcFlashB.material.opacity = 0.68 * q.arcPower;
      arcFlashC.position.copy(mid);
      arcFlashC.scale.setScalar(0.30 + 0.22 * q.arcPower);
      arcFlashC.material.opacity = 0.55 * q.arcPower;
    }

    /* ---------- pose: closed-form from theta plus sliders ---------- */
    function pose(theta) {
      const phi = mod(theta, CYCLE);
      const q = solve(phi, state);

      // toggle: OFF = -1, tripped = 0, ON = +1; it swings in the front slot
      handleGroup.rotation.x = -q.handle * 0.72;
      const gripHue = q.handle > 0.25 ? HUES.red : q.handle < -0.25 ? HUES.grey : HUES.ochre;
      gripMat.color.set(gripHue);
      gripMat.emissive.set(gripHue);
      gripMat.emissiveIntensity = q.closed ? 0.24 : 0.10;

      // red flag when closed, green when open
      const flagHue = q.closed ? HUES.red : '#2f9e6b';
      indicatorMat.color.set(flagHue);
      indicatorMat.emissive.set(flagHue);
      indicatorMat.emissiveIntensity = q.closed ? 0.75 : 0.55;

      // moving arm swings up into the arc chamber; tip rises as it opens
      armGroup.rotation.x = ARM_OPEN * q.armOpen;

      // opening spring under the arm and its short link
      const springScale = springScaleOf(q);
      springCoil.scale.y = springScale;
      const springTopY = SPRING.y + springScale;
      springTop.position.y = springTopY;
      armLocal(tmpLug, q, 0, -0.065, -0.105);
      {
        const dx = tmpLug.x - SPRING.x, dy = tmpLug.y - springTopY, dz = tmpLug.z - SPRING.z;
        const len = Math.max(0.06, Math.hypot(dx, dy, dz));
        springLink.position.set((SPRING.x + tmpLug.x) / 2, (springTopY + tmpLug.y) / 2, (SPRING.z + tmpLug.z) / 2);
        springLink.scale.y = len;
        springLink.rotation.x = Math.atan2(dz, dy);
      }

      // latch and trip lever
      const latchAngle = q.latchReleased ? 0.85 : 0;
      latchGroup.rotation.x = latchAngle;
      const heatDeflect = clamp01((q.heat - 0.18) / 0.50);
      tripLever.rotation.x = 0.20 * q.plunger + 0.14 * heatDeflect;

      // horizontal bimetal: anchored at left, free tip bends down as it heats
      const bend = 0.24 * q.heat;
      bimetalGroup.rotation.x = bend;
      bimetalMat.emissiveIntensity = 0.08 + 2.6 * q.heat * q.heat;
      bimetalMat.color.set(q.heat > 0.62 ? '#d67d4d' : q.heat > 0.3 ? '#d9a15e' : '#d8b56c');

      // magnetic solenoid: plunger rises out of the coil and lifts the lever
      plungerGroup.position.y = 0.30 * q.plunger;
      coilMat.emissiveIntensity = 0.06 + 1.9 * q.mag;
      magGlow.material.opacity = 0.40 * q.mag;
      magGlow.scale.setScalar(0.65 + 0.65 * q.mag);

      // resistive load coil glows with actual load current
      const glow = clamp01(q.actualI / 45);
      loadCoilMat.emissiveIntensity = 0.05 + 2.3 * glow;
      loadCoilMat.color.set(glow > 0.04 ? '#e5a13a' : '#d39a63');
      loadGlow.material.opacity = 0.55 * glow;
      loadGlow.scale.setScalar(0.55 + 0.65 * glow);

      // rating label follows the calibre slider
      const calTxt = `C${q.In}`;
      if (calTxt !== lastCal) { ratingLabel.userData.set(calTxt); lastCal = calTxt; }

      // current dots advance with the driver, never with wall-clock time
      let d = mod(theta - lastTheta + CYCLE / 2, CYCLE) - CYCLE / 2;
      lastTheta = theta;
      const flow = flags.contactos && q.actualI > 0.5;
      liveStream.advance((d / CYCLE) * 2.6);
      loadStream.advance((d / CYCLE) * 2.6);
      neutralStream.advance((d / CYCLE) * 2.6);
      [[liveStream, 'ochre'], [loadStream, 'ochre'], [neutralStream, 'blue']].forEach(([st], i) => {
        st.points.visible = flow;
        st.mat.opacity = i === 2 ? 0.72 : 0.86;
      });

      // layer visibility
      casingGroup.visible = flags.carcasa;
      contactGroup.visible = flags.contactos;
      springGroup.visible = flags.resorte;
      tripGroup.visible = flags.disparo;
      chamberGroup.visible = flags.arco;

      // arc
      const arcOn = flags.arco && q.arcOn;
      arcFx.visible = arcOn;
      arcFlashA.visible = arcOn;
      arcFlashB.visible = arcOn;
      arcFlashC.visible = arcOn;
      if (arcOn) updateArc(q, phi);
    }

    return {
      root,
      pose,
      setLayer(key, on) { flags[key] = on; },
      callouts: [
        { n: 1, name: 'Carcasa modular 1P', at: (v) => v.set(-0.47, 1.90, 2.18) },
        { n: 2, name: 'Clip DIN', at: (v) => v.set(-0.16, -0.78, -0.74) },
        { n: 3, name: 'Terminal de línea', at: (v) => v.set(-0.18, 2.79, 1.02) },
        { n: 4, name: 'Contacto fijo', at: (v) => v.set(-0.15, 1.26, 0.66) },
        { n: 5, name: 'Contacto móvil', at: (v, s) => armPoint(v, cur(s), -0.14, 0.0, -0.50) },
        { n: 6, name: 'Brazo de contacto', at: (v, s) => armPoint(v, cur(s), -0.10, 0.0, -0.28) },
        { n: 7, name: 'Resorte de apertura', at: (v, s) => {
          const q = cur(s);
          return v.set(SPRING.x - 0.13, SPRING.y + springScaleOf(q) * 0.52, SPRING.z);
        } },
        { n: 8, name: 'Pestillo de disparo', at: (v, s) => {
          const q = cur(s); const a = q.latchReleased ? 0.85 : 0; const ly = -0.22, lz = -0.08;
          return v.set(-0.12, 1.66 + ly * Math.cos(a) - lz * Math.sin(a), 1.40 + ly * Math.sin(a) + lz * Math.cos(a));
        } },
        { n: 9, name: 'Bimetal térmico', at: (v, s) => {
          const q = cur(s); const b = 0.24 * q.heat; const lz = 0.62;
          return v.set(BIMETAL.x - 0.10, BIMETAL.y - lz * Math.sin(b), BIMETAL.z + lz * Math.cos(b));
        } },
        { n: 10, name: 'Electroimán de disparo', at: (v) => v.set(-0.18, 0.50, 0.67) },
        { n: 11, name: 'Cámara apagachispas', at: (v) => v.set(-0.19, 2.20, 0.56) },
        { n: 12, name: 'Carga resistiva', at: (v) => v.set(-0.16, -1.15, LD.z + 0.04) },
        { n: 13, name: 'Manecilla ON/OFF', at: (v, s) => {
          const q = cur(s); const a = -q.handle * 0.72;
          return v.set(-0.11, 1.42 - 0.36 * Math.sin(a), 2.16 + 0.36 * Math.cos(a));
        } },
      ],
      readouts: [
        { label: 'Corriente de carga', value: ({ s }) => { const q = cur(s); return { text: `${q.actualI.toFixed(0)} A`, cls: q.actualI > 0.5 ? 'on' : '' }; } },
        { label: 'Calibre', value: ({ s }) => ({ text: `${cur(s).In} A`, cls: '' }) },
        { label: 'Múltiplo I/In', value: ({ s }) => { const q = cur(s); return { text: `${q.ratio.toFixed(2)} ×In`, cls: q.Iset >= 0.5 && q.ratio > R_THERM ? 'hot' : '' }; } },
        { label: 'Contacto', value: ({ s }) => { const q = cur(s); return { text: q.contact, cls: q.contact === 'cerrado' ? 'on' : q.contact === 'abriendo' ? 'hot' : '' }; } },
        { label: 'Resorte', value: ({ s }) => { const q = cur(s); const loaded = q.springLoad > 0.5; return { text: loaded ? 'cargado' : 'liberado', cls: loaded ? 'on' : '' }; } },
      ],
    };
  },
};

function txtMul(r) { return `${r.toFixed(2)}×`; }
