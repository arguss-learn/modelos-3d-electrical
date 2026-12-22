/* =========================================================================
   Mechanism: analog DC voltmeter with three selectable ranges.
   Moving-coil movement, I_fs = 50 µA, R_coil = 2 kΩ.
   Series multiplier resistors: 998 kΩ (50 V), 3,398 MΩ (170 V), 5,998 MΩ (300 V).
   Deflection α = V / range. If V > range the needle pegs at full scale.
   Driver theta = phase of the range selector (50 V, 170 V, 300 V).
   Source voltage comes from the main slider (0–300 V DC).
   ========================================================================= */
import { HUES, mod, clamp01, smooth } from '../kit.js';

// ---------- electrical constants ----------
const CYCLE = 360;
const PHASE = 120;                        // 3 ranges, 120° of the selector cycle each
const SCALES = [50, 170, 300];            // full-scale volts per range
const MINOR = [1, 2, 10];                 // smallest division, V
const MAJOR = [10, 20, 50];               // numbered division, V
const SCALE_COLORS = [HUES.blue, HUES.ochre, HUES.red];
const I_FS = 50e-6;                       // full-scale coil current, A
const R_COIL = 2000;                      // moving-coil resistance, Ω
const R_TOTAL = SCALES.map((S) => S / I_FS);
const R_SERIES = R_TOTAL.map((R) => R - R_COIL);
const V_MAX = 300;
const V_DEFAULT = 230;
const LOW_FRACTION = 0.30;                // below this the range is too high

const voltsOf = (x) => Math.round(V_MAX * clamp01(x));
const fmt = (v, d = 0) => v.toFixed(d).replace('.', ',');

function solve(phi, s) {
  const p = mod(phi, CYCLE);
  const phase = Math.min(2, Math.floor(p / PHASE));
  const scale = SCALES[phase];
  const V = voltsOf(s.input ?? V_DEFAULT / V_MAX);
  const ratio = V / scale;
  const alpha = clamp01(ratio);
  const over = V > scale;
  const reading = alpha * scale;
  const minor = MINOR[phase];
  const major = MAJOR[phase];
  const low = V > 0 && ratio < LOW_FRACTION;
  const I = V / R_TOTAL[phase];
  return { p, phase, scale, V, ratio, alpha, over, reading, minor, major, low, Rtot: R_TOTAL[phase], Rserie: R_SERIES[phase], uA: I * 1e6 };
}

function scaleText(s, idx) {
  const q = solve(s.theta, s);
  const base = `Alcance de ${SCALES[idx]} V: cada división menor vale ${MINOR[idx]} V y las numeradas van cada ${MAJOR[idx]} V. `;
  if (s.mech?.quiz) return base + 'Modo lectura: mira la aguja sobre esta escala y escribe el valor que marca.';
  if (q.V === 0) return base + 'Sin tensión, la aguja queda en el cero de la escala.';
  if (q.over) return base + `Con ${q.V} V la aguja topa a fondo de escala: SOBREESCALA. Pasa a un alcance mayor.`;
  if (q.low) return base + `Con ${q.V} V la aguja solo llega al ${Math.round(q.ratio * 100)} %: el alcance es demasiado alto, usa uno menor.`;
  return base + `Con ${q.V} V la aguja se queda en ${fmt(q.reading)} V (${Math.round(q.ratio * 100)} % de la escala): el alcance es correcto.`;
}

// ---------- quiz (modo lectura) ----------
function setQuizFeedback(s) {
  const fb = document.getElementById('quizFb');
  if (!fb) return;
  fb.textContent = s.mech.fb || '';
  fb.className = `quiz-fb${s.mech.fbCls ? ` ${s.mech.fbCls}` : ''}`;
}

function syncQuizUi(s) {
  const on = !!s.mech.quiz;
  document.body.classList.toggle('quiz', on);
  const drv = document.getElementById('drive');
  const ctrl = drv?.closest('.ctrl');
  if (ctrl) ctrl.style.display = on ? 'none' : '';
  const gauge = document.querySelector('.gauge-wrap');
  if (gauge) gauge.style.display = on ? 'none' : '';
  const check = document.getElementById('act1');
  if (check) check.disabled = !on;
  const exit = document.getElementById('act2');
  if (exit) exit.disabled = !on;
  setQuizFeedback(s);
}

function startQuiz(s) {
  s.mech.quiz = true;
  const v = 12 + Math.floor(Math.random() * 270);   // 12..281 V, always inside 300 V
  const drv = document.getElementById('drive');
  if (drv) {
    drv.value = v;
    drv.dispatchEvent(new Event('input', { bubbles: true }));
  }
  s.theta = 2 * PHASE + 2;                          // start at 300 V, the range the student reads
  s.tween = null;
  s.playing = false;
  s.mech.fb = 'Lee la aguja en la escala activa. Si topa, indica sobreescala.';
  s.mech.fbCls = '';
  const inp = document.getElementById('quizAnswer');
  if (inp) inp.value = '';
  syncQuizUi(s);
}

function checkQuiz(s) {
  const q = solve(s.theta, s);
  const inp = document.getElementById('quizAnswer');
  const raw = (inp?.value || '').trim().replace(',', '.');
  const ans = Number(raw);
  let fb = '';
  let cls = 'bad';
  if (!raw || !Number.isFinite(ans)) {
    fb = 'Escribe un número en voltios.';
  } else if (q.over) {
    fb = `La aguja topa a fondo de escala (${q.scale} V): es sobreescala. Cambia a un alcance mayor.`;
  } else if (Math.abs(ans - q.reading) <= q.minor) {
    fb = `Correcto: la aguja marca ${fmt(q.reading)} V (tolerancia ±${q.minor} V).`;
    cls = 'good';
  } else {
    fb = `No: la aguja marca ${fmt(q.reading)} V. Cuenta las divisiones desde el cero de la escala de ${q.scale} V.`;
  }
  s.mech.fb = fb;
  s.mech.fbCls = cls;
  setQuizFeedback(s);
}

function exitQuiz(s) {
  s.mech.quiz = false;
  s.mech.fb = '';
  s.mech.fbCls = '';
  syncQuizUi(s);
}

function setupQuizUi(state) {
  const host = document.querySelector('.instr-panel') || document.querySelector('.fig-foot');
  if (!host) return;
  const box = document.createElement('div');
  box.className = 'quiz-box';
  box.innerHTML = '<label for="quizAnswer">Tu lectura</label><input id="quizAnswer" type="text" inputmode="decimal" autocomplete="off" placeholder="ej. 120"><span class="quiz-unit">V</span><p class="quiz-fb" id="quizFb"></p>';
  const head = host.querySelector('.block-head');
  if (head) host.insertBefore(box, head.nextSibling);
  else host.appendChild(box);
  box.querySelector('#quizAnswer').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); checkQuiz(state); }
  });
  syncQuizUi(state);
}

const PHASE_TEXT = {
  0: (s) => scaleText(s, 0),
  1: (s) => scaleText(s, 1),
  2: (s) => scaleText(s, 2),
};

export default {
  id: 'voltimetro-analogico',
  meta: {
    pageTitle: 'Voltímetro analógico de continua 0–300 V · escalas 50/170/300 V · Modelos 3D',
    fig: 'Fig. 18',
    caption: 'Voltímetro analógico de continua · 0–300 V · escalas 50 / 170 / 300 V',
    title: 'Cómo leer un <em>voltímetro analógico</em> de continua con tres alcances',
    lede: 'Una aguja, tres escalas y un selector: 50 V, 170 V y 300 V. La fuente de continua varía de 0 a 300 V; elige el alcance, cuenta las divisiones y comprueba tu lectura.',
    titleBlock: { title: 'Voltímetro CC · 0–300 V · 50/170/300 V', dwg: 'VOM-300-DC' },
    alt: 'Modelo 3D interactivo de un voltímetro analógico de corriente continua con tres escalas concéntricas de 50, 170 y 300 voltios, aguja roja, espejo, selector rotativo, bornes, fuente variable de 0 a 300 voltios y corte con bobina móvil, resorte espiral, imán y resistencias multiplicadoras',
    layout: 'sheet',
  },
  cycle: CYCLE,
  start: 2 * PHASE + 2,
  autoplay: false,
  bounds: () => [0, PHASE, 2 * PHASE],
  phaseAt: (phi) => Math.min(2, Math.floor(mod(phi, CYCLE) / PHASE)),
  phases: [
    {
      name: 'Alcance 50 V', nick: '1 V por división · fondo 50 V', list: '50', short: '50 V', key: '50 V',
      color: HUES.blue,
      text: PHASE_TEXT[0],
    },
    {
      name: 'Alcance 170 V', nick: '2 V por división · fondo 170 V', list: '170', short: '170 V', key: '170 V',
      color: HUES.ochre,
      text: PHASE_TEXT[1],
    },
    {
      name: 'Alcance 300 V', nick: '10 V por división · fondo 300 V', list: '300', short: '300 V', key: '300 V',
      color: HUES.red,
      text: PHASE_TEXT[2],
    },
  ],
  instances: { count: 1, label: 'Voltímetro', short: 'Voltímetro', offset: [0] },
  driver: {
    inputLabel: 'Tensión de fuente',
    inputHint: 'Mueve la tensión de la fuente de continua entre 0 y 300 V. La aguja se desvía según la tensión dividida por el alcance elegido. Si supera el alcance, la aguja topa a fondo de escala.',
    input: V_DEFAULT / V_MAX,
    max: V_MAX,
    target: () => 0,
    inputFormat: (x) => `${voltsOf(x)} V=`,
    inertia: 1,
    degPerSec: () => 0,
  },
  inputs: [],
  speeds: [120, 30, 12, 4],
  speed: 30,
  gauge: {
    max: 120, red: 100, minor: 5, major: 20, label: 'USO DE LA ESCALA · %', unit: '%',
    tick: (v) => v.toFixed(0),
    value: (s) => { const q = solve(s.theta, s); return Math.min(120, q.ratio * 100); },
    readout: (v) => (v >= 119.5 ? '>120' : Math.round(v)),
  },
  plot: {
    label: 'Voltios por división',
    draw(ctx, W, H, state, { INK_HEX }) {
      const q = solve(state.theta, state);
      const padL = 46, padR = 18, padT = 46, padB = 62;
      const pw = W - padL - padR, ph = H - padT - padB;
      const base = padT + ph;
      const bars = [
        { label: '50 V', v: 1, color: HUES.blue },
        { label: '170 V', v: 2, color: HUES.ochre },
        { label: '300 V', v: 10, color: HUES.red },
      ];
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(22,27,38,.65)';
      ctx.beginPath(); ctx.moveTo(padL, padT - 6); ctx.lineTo(padL, base); ctx.lineTo(W - padR, base); ctx.stroke();
      ctx.fillStyle = 'rgba(22,27,38,.55)';
      ctx.font = '500 15px Geist Mono';
      ctx.textAlign = 'left';
      ctx.fillText('V/div', padL + 4, padT - 18);
      ctx.fillText('menor división', padL + 4, padT - 2);
      const slot = pw / 3;
      bars.forEach((b, i) => {
        const cx = padL + slot * (i + 0.5);
        const bw = Math.min(76, slot * 0.48);
        const hgt = ph * Math.sqrt(b.v / 10);
        const y = base - hgt;
        const active = i === q.phase;
        ctx.fillStyle = active ? b.color : 'rgba(22,27,38,.15)';
        ctx.fillRect(cx - bw / 2, y, bw, hgt);
        if (active) {
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2;
          ctx.strokeRect(cx - bw / 2, y, bw, hgt);
        }
        ctx.fillStyle = active ? INK_HEX : 'rgba(22,27,38,.55)';
        ctx.font = '600 21px Geist Mono';
        ctx.textAlign = 'center';
        ctx.fillText(`${b.v} V`, cx, Math.max(padT - 4, y - 9));
        ctx.fillStyle = active ? INK_HEX : 'rgba(22,27,38,.5)';
        ctx.font = '500 16px Geist Mono';
        ctx.fillText(b.label, cx, H - 34);
        ctx.fillStyle = active ? b.color : 'rgba(22,27,38,.38)';
        ctx.font = '500 13px Geist Mono';
        ctx.fillText(active ? 'activo' : '—', cx, H - 15);
      });
    },
  },
  chart: {
    label: 'Escalas del voltímetro: 50, 170 y 300 V',
    note: 'Cada tramo es un alcance. Haz clic en una fase, en la lista o en las flechas para girar el selector; la tensión de la fuente no cambia.',
    markers: [{ at: 120, kind: 'tick' }, { at: 240, kind: 'tick' }],
  },
  layers: [
    { key: 'circuito', label: 'Circuito', on: true },
    { key: 'cristal', label: 'Cristal', on: true },
  ],
  view: {
    target: [-0.62, -0.02, 0.0], dir: [0.16, 0.95, 8.0],
    radius: 3.10, radiusFigure: 2.95, radiusCompact: 3.2,
    minDist: 2.4, maxDist: 40,
    box: [[-2.95, -1.66, -0.78], [1.58, 1.52, 0.58]],
  },
  compactCallouts: [1, 2, 4, 6],
  actions: [
    { label: 'Nueva medida', run: (s) => startQuiz(s) },
    { label: 'Comprobar', run: (s) => checkQuiz(s) },
    { label: 'Salir', run: (s) => exitQuiz(s) },
  ],

  build(kit, { state }) {
    const { THREE, part, toon, M, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    const flags = {
      circuito: state.layers?.circuito !== false,
      cristal: state.layers?.cristal !== false,
    };
    state.mech.quiz = false;
    state.mech.fb = '';
    state.mech.fbCls = '';
    state.mech.needle = null;
    state.mech.knob = null;

    /* ---------- canvas labels ---------- */
    function makeLabel(text, w, h, { fg = '#161b26', bg = 'rgba(248,249,251,.92)', border = null, weight = 600, font = 'Geist Mono, monospace' } = {}) {
      const cv = document.createElement('canvas');
      const cw = 1024, ch = Math.max(64, Math.round(cw * h / w));
      cv.width = cw; cv.height = ch;
      const ctx = cv.getContext('2d');
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      plane.renderOrder = 2;
      const set = (str) => {
        ctx.clearRect(0, 0, cw, ch);
        if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch); }
        if (border) { ctx.strokeStyle = border; ctx.lineWidth = Math.max(4, ch * 0.05); ctx.strokeRect(3, 3, cw - 6, ch - 6); }
        let size = Math.round(ch * 0.70);
        do { ctx.font = `${weight} ${size}px ${font}`; size -= 2; } while (ctx.measureText(str).width > cw - ch * 0.30 && size > 18);
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(str, cw / 2, ch / 2 + ch * 0.04);
        tex.needsUpdate = true;
      };
      set(text);
      plane.userData.set = set;
      return plane;
    }

    /* ---------- dial face texture ---------- */
    const FACE_W = 2.10, FACE_H = 2.05;
    const FACE_CX = -0.9, FACE_CY = 0.34, FACE_Z = 0.105;
    const PIVOT_X = -0.9, PIVOT_Y = -0.52;
    const TEX = 1536;
    const PX = TEX / FACE_W;
    const DCX = TEX / 2;
    const DCY = TEX / 2 - (PIVOT_Y - FACE_CY) * PX;
    const A0 = Math.PI * 210 / 180, A1 = Math.PI * 330 / 180;
    const RADII = [0.50 * PX, 0.72 * PX, 0.95 * PX];
    const dialCanvas = document.createElement('canvas');
    dialCanvas.width = dialCanvas.height = TEX;
    const dctx = dialCanvas.getContext('2d');
    const dialTex = new THREE.CanvasTexture(dialCanvas);
    dialTex.colorSpace = THREE.SRGBColorSpace;
    dialTex.anisotropy = 8;

    function drawDial(active) {
      const ctx = dctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, TEX, TEX);
      ctx.fillStyle = '#f4ecd7';
      ctx.fillRect(0, 0, TEX, TEX);
      const vg = ctx.createRadialGradient(DCX, DCY - 120, 120, DCX, DCY - 120, 1180);
      vg.addColorStop(0, 'rgba(255,255,255,.42)');
      vg.addColorStop(1, 'rgba(150,120,70,.12)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, TEX, TEX);
      ctx.strokeStyle = 'rgba(22,27,38,.16)';
      ctx.lineWidth = 6;
      ctx.strokeRect(24, 24, TEX - 48, TEX - 48);

      // title
      ctx.fillStyle = '#161b26';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 400 185px "Instrument Serif", Georgia, serif';
      ctx.fillText('V=', DCX, 240);
      ctx.fillStyle = 'rgba(22,27,38,.66)';
      ctx.font = '500 38px "Geist Mono", monospace';
      ctx.fillText('VOLTÍMETRO · CORRIENTE CONTINUA', DCX, 362);

      // mirror band
      const mr = 0.31 * PX;
      ctx.beginPath(); ctx.arc(DCX, DCY, mr, A0, A1);
      ctx.strokeStyle = 'rgba(120,140,160,.42)'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.arc(DCX, DCY, mr, A0, A1);
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
      ctx.fillStyle = 'rgba(22,27,38,.42)';
      ctx.font = '500 25px "Geist Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('espejo', DCX, DCY - mr - 30);

      const drawScale = (i, isActive) => {
        const scale = SCALES[i], minor = MINOR[i], major = MAJOR[i];
        const r = RADII[i];
        const ink = isActive ? '#161b26' : 'rgba(22,27,38,.42)';
        const arcCol = isActive ? SCALE_COLORS[i] : 'rgba(22,27,38,.22)';
        ctx.beginPath(); ctx.arc(DCX, DCY, r, A0, A1);
        ctx.strokeStyle = arcCol; ctx.lineWidth = isActive ? 9 : 4; ctx.lineCap = 'round'; ctx.stroke();

        const n = Math.round(scale / minor);
        for (let k = 0; k <= n; k++) {
          const v = k * minor;
          const a = A0 + (A1 - A0) * (v / scale);
          const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6 || k === n;
          const len = (isMajor ? 0.064 : 0.034) * PX;
          ctx.beginPath();
          ctx.moveTo(DCX + Math.cos(a) * r, DCY + Math.sin(a) * r);
          ctx.lineTo(DCX + Math.cos(a) * (r + len), DCY + Math.sin(a) * (r + len));
          ctx.strokeStyle = ink;
          ctx.lineWidth = isActive ? (isMajor ? 6 : 3) : (isMajor ? 3.2 : 1.7);
          ctx.lineCap = 'butt';
          ctx.stroke();
        }

        const nums = i === 0 ? [0, 10, 20, 30, 40, 50]
          : i === 1 ? [0, 20, 40, 60, 80, 100, 120, 140, 170]
          : [0, 50, 100, 150, 200, 250, 300];
        const fs = (isActive ? [0.108, 0.104, 0.120] : [0.084, 0.082, 0.092])[i] * PX;
        for (const v of nums) {
          const a = A0 + (A1 - A0) * (v / scale);
          const rr = r + 0.135 * PX;
          ctx.save();
          ctx.translate(DCX + Math.cos(a) * rr, DCY + Math.sin(a) * rr);
          ctx.rotate(a + Math.PI / 2);
          ctx.font = `${isActive ? 600 : 500} ${fs}px "Geist Mono", monospace`;
          ctx.fillStyle = isActive ? '#161b26' : 'rgba(22,27,38,.42)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(v), 0, 0);
          ctx.restore();
        }
      };

      // outer (300 V), middle (170 V), inner (50 V); active drawn last
      [2, 1, 0].filter((i) => i !== active).forEach((i) => drawScale(i, false));
      drawScale(active, true);
      dialTex.needsUpdate = true;
    }

    /* ---------- bench ---------- */
    const bench = part(new THREE.BoxGeometry(4.80, 0.12, 1.25), M.dark);
    bench.position.set(-0.62, -1.53, -0.10);
    root.add(bench);
    const benchTop = part(new THREE.BoxGeometry(4.84, 0.05, 1.29), M.alloy);
    benchTop.position.set(-0.62, -1.445, -0.10);
    root.add(benchTop);

    /* ---------- main meter body ---------- */
    const meterMat = toon('#39465b');
    const body = part(new THREE.BoxGeometry(2.30, 2.95, 0.60), meterMat);
    body.position.set(-0.9, 0.0, -0.20);
    root.add(body);

    // bezel around the dial
    const bezelMat = toon('#c3ccd8');
    const bezTop = part(new THREE.BoxGeometry(2.18, 0.06, 0.07), bezelMat);
    bezTop.position.set(-0.9, FACE_CY + FACE_H / 2 + 0.03, 0.11); root.add(bezTop);
    const bezBot = part(new THREE.BoxGeometry(2.18, 0.06, 0.07), bezelMat);
    bezBot.position.set(-0.9, FACE_CY - FACE_H / 2 - 0.03, 0.11); root.add(bezBot);
    const bezL = part(new THREE.BoxGeometry(0.06, FACE_H + 0.12, 0.07), bezelMat);
    bezL.position.set(-0.9 - FACE_W / 2 - 0.03, FACE_CY, 0.11); root.add(bezL);
    const bezR = part(new THREE.BoxGeometry(0.06, FACE_H + 0.12, 0.07), bezelMat);
    bezR.position.set(-0.9 + FACE_W / 2 + 0.03, FACE_CY, 0.11); root.add(bezR);

    // dial face
    drawDial(2);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(FACE_W, FACE_H), new THREE.MeshBasicMaterial({ map: dialTex }));
    face.position.set(FACE_CX, FACE_CY, FACE_Z);
    root.add(face);

    // glass
    const glassGeo = new THREE.PlaneGeometry(FACE_W + 0.02, FACE_H + 0.02);
    const glass = new THREE.Mesh(glassGeo, new THREE.MeshBasicMaterial({ color: '#bfe0ff', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide }));
    glass.position.set(FACE_CX, FACE_CY, 0.30);
    glass.renderOrder = 4;
    root.add(glass);
    const glassEdge = new THREE.LineSegments(new THREE.EdgesGeometry(glassGeo), new THREE.LineBasicMaterial({ color: '#161b26', transparent: true, opacity: 0.18 }));
    glassEdge.position.copy(glass.position);
    glassEdge.renderOrder = 5;
    root.add(glassEdge);

    // needle
    const needleGroup = new THREE.Group();
    needleGroup.position.set(PIVOT_X, PIVOT_Y, 0.18);
    root.add(needleGroup);
    const needleMat = toon('#e5482f', { emissive: new THREE.Color('#e5482f'), emissiveIntensity: 0.18 });
    const nShape = new THREE.Shape();
    nShape.moveTo(-0.028, 0); nShape.lineTo(0.028, 0); nShape.lineTo(0.007, 1.00); nShape.lineTo(-0.007, 1.00); nShape.closePath();
    const nGeo = new THREE.ExtrudeGeometry(nShape, { depth: 0.018, bevelEnabled: false });
    nGeo.translate(0, 0, -0.009);
    needleGroup.add(new THREE.Mesh(nGeo, needleMat));
    const needleTail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.018), needleMat);
    needleTail.position.y = -0.10;
    needleGroup.add(needleTail);
    const pivotCap = part(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 24).rotateX(Math.PI / 2), toon('#1f2735'));
    pivotCap.position.set(PIVOT_X, PIVOT_Y, 0.22);
    root.add(pivotCap);

    // over-range warning on the dial (hidden unless V > selected range)
    const overLbl = makeLabel('SOBREESCALA', 1.05, 0.17, { fg: '#ffffff', bg: '#e5482f', weight: 600 });
    overLbl.position.set(PIVOT_X, 0.62, 0.14);
    overLbl.visible = false;
    root.add(overLbl);

    /* ---------- range selector ---------- */
    const KNOB_X = -0.9, KNOB_Y = -1.19, KNOB_Z = 0.16;
    const knobBase = part(new THREE.CylinderGeometry(0.22, 0.22, 0.045, 32).rotateX(Math.PI / 2), toon('#c3ccd8'));
    knobBase.position.set(KNOB_X, KNOB_Y, 0.125);
    root.add(knobBase);
    const selectorKnob = new THREE.Group();
    selectorKnob.position.set(KNOB_X, KNOB_Y, KNOB_Z);
    root.add(selectorKnob);
    const knobBody = part(new THREE.CylinderGeometry(0.15, 0.17, 0.13, 32).rotateX(Math.PI / 2), toon('#1f2735'));
    knobBody.position.z = 0.07;
    selectorKnob.add(knobBody);
    const knobPointer = part(new THREE.BoxGeometry(0.035, 0.18, 0.025), toon('#f8f9fb'), { edges: false, outline: false });
    knobPointer.position.set(0, 0.065, 0.15);
    selectorKnob.add(knobPointer);

    const selLabels = [];
    [60, 0, -60].forEach((ang, i) => {
      const rad = ang * Math.PI / 180;
      const lbl = makeLabel(String(SCALES[i]), 0.38, 0.15, { fg: '#dbe3ee', bg: null, weight: 600 });
      lbl.position.set(KNOB_X - Math.sin(rad) * 0.38, KNOB_Y + Math.cos(rad) * 0.38, 0.20);
      root.add(lbl);
      selLabels.push(lbl);
    });

    /* ---------- binding posts ---------- */
    const post = (x, y, col) => {
      const base = part(new THREE.CylinderGeometry(0.11, 0.11, 0.045, 24).rotateX(Math.PI / 2), toon('#c3ccd8'));
      base.position.set(x, y, 0.13); root.add(base);
      const shaft = part(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 20).rotateX(Math.PI / 2), toon(col));
      shaft.position.set(x, y, 0.22); root.add(shaft);
      const cap = part(new THREE.CylinderGeometry(0.095, 0.095, 0.045, 24).rotateX(Math.PI / 2), toon(col));
      cap.position.set(x, y, 0.31); root.add(cap);
    };
    post(-1.58, -1.16, '#e5482f');   // +
    post(-0.22, -1.16, '#1f2735');   // −
    const plusLbl = makeLabel('+', 0.20, 0.20, { fg: '#ffffff', bg: '#e5482f', weight: 600 });
    plusLbl.position.set(-1.58, -0.93, 0.115); root.add(plusLbl);
    const minusLbl = makeLabel('−', 0.20, 0.20, { fg: '#ffffff', bg: '#1f2735', weight: 600 });
    minusLbl.position.set(-0.22, -0.93, 0.115); root.add(minusLbl);

    /* ---------- DC source ---------- */
    const SRC_X = -2.43, SRC_Y = -0.62, SRC_Z = -0.10;
    const srcBody = part(new THREE.BoxGeometry(0.80, 1.55, 0.65), toon('#4a5d7d'));
    srcBody.position.set(SRC_X, SRC_Y, SRC_Z);
    root.add(srcBody);
    const srcPanel = part(new THREE.BoxGeometry(0.72, 0.92, 0.03), toon('#e8edf4'));
    srcPanel.position.set(SRC_X, SRC_Y + 0.10, SRC_Z + 0.34);
    root.add(srcPanel);
    const srcLbl1 = makeLabel('FUENTE', 0.60, 0.12, { fg: '#161b26', bg: null, border: null });
    srcLbl1.position.set(SRC_X, SRC_Y + 0.34, SRC_Z + 0.365); root.add(srcLbl1);
    const srcLbl2 = makeLabel('0–300 V=', 0.62, 0.13, { fg: '#161b26', bg: null, border: null });
    srcLbl2.position.set(SRC_X, SRC_Y + 0.15, SRC_Z + 0.365); root.add(srcLbl2);
    const srcLbl3 = makeLabel('CC', 0.24, 0.11, { fg: '#e5482f', bg: null, weight: 600 });
    srcLbl3.position.set(SRC_X, SRC_Y - 0.01, SRC_Z + 0.365); root.add(srcLbl3);

    const srcPlus = { x: SRC_X + 0.18, y: -1.12, z: 0.28 };
    const srcMinus = { x: SRC_X + 0.18, y: -1.31, z: 0.28 };
    const srcPost = (p, col) => {
      const shaft = part(new THREE.CylinderGeometry(0.055, 0.055, 0.15, 20).rotateX(Math.PI / 2), toon(col));
      shaft.position.set(p.x, p.y, p.z); root.add(shaft);
      const cap = part(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 24).rotateX(Math.PI / 2), toon(col));
      cap.position.set(p.x, p.y, p.z + 0.09); root.add(cap);
    };
    srcPost(srcPlus, '#e5482f');
    srcPost(srcMinus, '#1f2735');
    const spLbl = makeLabel('+', 0.15, 0.15, { fg: '#e5482f', bg: null, weight: 600 });
    spLbl.position.set(srcPlus.x + 0.25, srcPlus.y, 0.29); root.add(spLbl);
    const smLbl = makeLabel('−', 0.15, 0.15, { fg: '#161b26', bg: null, weight: 600 });
    smLbl.position.set(srcMinus.x + 0.25, srcMinus.y, 0.29); root.add(smLbl);

    // cables: source + goes to meter + (left), source − goes to meter − (right)
    const cable = (pts, col) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.026, 8, false), toon(col));
      root.add(mesh);
    };
    cable([
      [srcPlus.x, srcPlus.y, srcPlus.z + 0.11],
      [-2.12, -1.28, 0.44], [-1.88, -1.34, 0.48], [-1.68, -1.26, 0.40],
      [-1.58, -1.16, 0.31],
    ], '#e5482f');
    cable([
      [srcMinus.x, srcMinus.y, srcMinus.z + 0.11],
      [-2.10, -1.40, 0.46], [-1.55, -1.41, 0.52], [-0.95, -1.41, 0.52],
      [-0.48, -1.36, 0.46], [-0.22, -1.24, 0.36], [-0.22, -1.16, 0.31],
    ], '#2f3747');

    /* ---------- cutaway: movement and multiplier resistors ---------- */
    const cut = new THREE.Group();
    cut.name = 'cutaway';
    root.add(cut);
    const CXW = 0.68;
    const board = part(new THREE.BoxGeometry(1.50, 2.30, 0.10), toon('#e7ecf3'));
    board.position.set(CXW, 0.10, -0.42); cut.add(board);
    const stand = part(new THREE.BoxGeometry(1.50, 0.40, 0.48), toon('#4d5a6e'));
    stand.position.set(CXW, -1.25, -0.22); cut.add(stand);
    const cutTitle = makeLabel('CORTE · MOVIMIENTO', 1.00, 0.16, { fg: '#161b26', bg: 'rgba(248,249,251,.92)', border: '#161b26' });
    cutTitle.position.set(0.88, 1.12, -0.355); cut.add(cutTitle);

    // moving-coil movement (placed in the part of the board not hidden by the meter)
    const MOVX = 0.82, MOVY = 0.57;
    const mov = new THREE.Group();
    mov.position.set(MOVX, MOVY, -0.12);
    cut.add(mov);
    const magnetMat = toon('#3f4a5c', { emissive: new THREE.Color(HUES.blue), emissiveIntensity: 0.02 });
    [-0.31, 0.31].forEach((x) => {
      const pole = part(new THREE.BoxGeometry(0.16, 0.72, 0.34), magnetMat);
      pole.position.set(x, 0, 0); mov.add(pole);
    });
    const yoke = part(new THREE.BoxGeometry(0.78, 0.15, 0.34), magnetMat);
    yoke.position.set(0, -0.40, 0); mov.add(yoke);
    [-0.22, 0.22].forEach((x) => {
      const face = part(new THREE.BoxGeometry(0.055, 0.46, 0.28), toon('#c3ccd8'));
      face.position.set(x, 0, 0.02); mov.add(face);
    });
    const core = part(new THREE.CylinderGeometry(0.13, 0.13, 0.38, 28).rotateX(Math.PI / 2), toon('#aab4c3'));
    core.position.set(0, 0, -0.02); mov.add(core);

    const coilGroup = new THREE.Group();
    mov.add(coilGroup);
    const copperMat = toon('#d39a63', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.05 });
    for (const z of [-0.10, -0.03, 0.04, 0.11]) {
      const w = 0.20, h = 0.28;
      const pts = [
        [-w, -h], [0, -h], [w, -h], [w, 0], [w, h], [0, h], [-w, h], [-w, 0],
      ].map(([x, y]) => new THREE.Vector3(x, y, z));
      const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.15);
      coilGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.019, 8, true), copperMat));
    }
    const coilArm = part(new THREE.BoxGeometry(0.022, 0.25, 0.02), toon('#e5482f'), { edges: false, outline: false });
    coilArm.position.set(0, 0.43, 0.16);
    coilGroup.add(coilArm);

    // hairspring
    const springPts = [];
    for (let k = 0; k <= 150; k++) {
      const t = k / 150, a = t * 3.5 * Math.PI * 2, r = 0.17 + (0.045 - 0.17) * t;
      springPts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    const spring = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(springPts), 220, 0.010, 5, false),
      toon('#d9a15f', { emissive: new THREE.Color(HUES.ochre), emissiveIntensity: 0.08 }),
    );
    spring.position.set(0, 0, 0.24);
    mov.add(spring);
    const movCap = part(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 20).rotateX(Math.PI / 2), toon('#1f2735'));
    movCap.position.set(0, 0, 0.27); mov.add(movCap);

    // multiplier resistors: three horizontal resistors stacked in the visible part
    const resMats = [];
    const resX = 0.64, resZ = -0.10;
    const resY = [-0.12, -0.44, -0.76];
    const bandSets = [
      ['#6b4a2f', '#e5482f', '#d98e04'],
      ['#e5482f', '#d98e04', '#6b4a2f'],
      ['#d98e04', '#6b4a2f', '#e5482f'],
    ];
    resY.forEach((y, i) => {
      const mat = toon('#e8dcc8', { emissive: new THREE.Color(SCALE_COLORS[i]), emissiveIntensity: 0.02 });
      resMats.push(mat);
      const rbody = part(new THREE.CylinderGeometry(0.075, 0.075, 0.36, 20).rotateZ(Math.PI / 2), mat);
      rbody.position.set(resX, y, resZ); cut.add(rbody);
      [-0.11, -0.035, 0.04].forEach((dx, j) => {
        const band = part(new THREE.CylinderGeometry(0.081, 0.081, 0.03, 20).rotateZ(Math.PI / 2), toon(bandSets[i][j]), { edges: false, outline: false });
        band.position.set(resX + dx, y, resZ); cut.add(band);
      });
      const leadL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8).rotateZ(Math.PI / 2), toon('#c3ccd8'));
      leadL.position.set(resX - 0.26, y, resZ); cut.add(leadL);
      const leadR = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.10, 8).rotateZ(Math.PI / 2), toon('#c3ccd8'));
      leadR.position.set(resX + 0.23, y, resZ); cut.add(leadR);
      const pad = part(new THREE.SphereGeometry(0.03, 12, 10), toon('#c3ccd8'));
      pad.position.set(resX - 0.34, y, resZ); cut.add(pad);
      const lab = makeLabel(['998 kΩ', '3,398 MΩ', '5,998 MΩ'][i], 0.58, 0.19, { fg: '#161b26', bg: 'rgba(248,249,251,.94)', border: '#161b26' });
      lab.position.set(1.13, y, -0.355); cut.add(lab);
    });
    const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.90, 8), toon('#d39a63'));
    bus.position.set(0.30, -0.42, resZ); cut.add(bus);
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), toon('#d39a63'));
    riser.position.set(0.30, 0.10, resZ); cut.add(riser);

    setupQuizUi(state);

    /* ---------- animation ---------- */
    let lastPhase = -1;
    function pose(theta, dt, s) {
      const q = solve(theta, s);
      const step = dt > 0 ? dt : 0.016;
      const k = 1 - Math.exp(-step * 14);
      if (s.mech.needle == null) s.mech.needle = q.alpha;
      if (s.mech.knob == null) s.mech.knob = [60, 0, -60][q.phase];
      s.mech.needle += (q.alpha - s.mech.needle) * k;
      s.mech.knob += ([60, 0, -60][q.phase] - s.mech.knob) * k;

      if (q.phase !== lastPhase) {
        lastPhase = q.phase;
        drawDial(q.phase);
        selLabels.forEach((lbl, i) => lbl.material.color.set(i === q.phase ? SCALE_COLORS[i] : '#c3ccd8'));
      }

      const deg = 60 - 120 * s.mech.needle;           // +60° at 0 V, −60° at full scale
      needleGroup.rotation.z = deg * Math.PI / 180;
      coilGroup.rotation.z = deg * Math.PI / 180;
      spring.rotation.z = -deg * Math.PI / 360;
      selectorKnob.rotation.z = s.mech.knob * Math.PI / 180;
      overLbl.visible = q.over;

      resMats.forEach((m, i) => { m.emissiveIntensity = i === q.phase ? 0.55 : 0.02; });
      magnetMat.emissiveIntensity = 0.02 + 0.10 * (1 - smooth(0, 0.3, Math.abs(s.mech.needle - q.alpha)));

      cut.visible = flags.circuito;
      glass.visible = glassEdge.visible = flags.cristal;
    }

    return {
      root,
      pose,
      setLayer(key, on) { flags[key] = on; },
      callouts: [
        { n: 1, name: 'Escalas 50/170/300', short: 'Escalas', at: (v) => v.set(-0.25, 0.35, 0.12) },
        { n: 2, name: 'Aguja', short: 'Aguja', at: (v) => v.set(PIVOT_X, PIVOT_Y + 0.02, 0.22) },
        { n: 3, name: 'Espejo', at: (v) => v.set(-1.21, -0.37, 0.12) },
        { n: 4, name: 'Selector', short: 'Selector', at: (v) => v.set(KNOB_X, KNOB_Y + 0.02, 0.28) },
        { n: 5, name: 'Bornes +/−', at: (v) => v.set(-0.22, -1.16, 0.34) },
        { n: 6, name: 'Fuente 0–300 V', short: 'Fuente', at: (v) => v.set(SRC_X, SRC_Y + 0.15, 0.28) },
        { n: 7, name: 'Bobina móvil', at: (v) => v.set(MOVX + 0.31, MOVY, 0.05) },
        { n: 8, name: 'Resorte', at: (v) => v.set(MOVX, MOVY, 0.26) },
        { n: 9, name: 'Resistencias', at: (v) => v.set(1.42, -0.44, -0.20) },
        { n: 10, name: 'Cables', at: (v) => v.set(-1.15, -1.41, 0.50) },
      ],
      readouts: [
        {
          label: 'Tensión de fuente',
          value: ({ s }) => {
            const q = solve(s.theta, s);
            return { text: s.mech.quiz ? 'oculta' : `${q.V} V=`, cls: s.mech.quiz ? '' : 'on' };
          },
        },
        { label: 'Alcance', value: ({ s }) => { const q = solve(s.theta, s); return { text: `${q.scale} V`, cls: '' }; } },
        {
          label: 'Deflexión',
          value: ({ s }) => {
            const q = solve(s.theta, s);
            if (s.mech.quiz) return { text: '—', cls: '' };
            return { text: `${Math.round(q.ratio * 100)} %`, cls: q.over ? 'hot' : q.low ? '' : 'on' };
          },
        },
        {
          label: 'Lectura',
          value: ({ s }) => {
            const q = solve(s.theta, s);
            if (s.mech.quiz) return { text: '—', cls: '' };
            return { text: q.over ? `${q.scale} V (tope)` : `${fmt(q.reading)} V`, cls: q.over ? 'hot' : 'on' };
          },
        },
        { label: 'Resolución', value: ({ s }) => { const q = solve(s.theta, s); return { text: `${q.minor} V/div`, cls: '' }; } },
        {
          label: 'Estado',
          value: ({ s }) => {
            const q = solve(s.theta, s);
            if (s.mech.quiz) return { text: 'modo lectura', cls: 'on' };
            if (q.V === 0) return { text: 'sin tensión', cls: '' };
            if (q.over) return { text: 'SOBREESCALA', cls: 'hot' };
            if (q.low) return { text: 'alcance alto', cls: 'hot' };
            return { text: 'correcto', cls: 'on' };
          },
        },
      ],
    };
  },
};
