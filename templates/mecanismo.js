/* =========================================================================
   Plantilla de mecanismo Inkworks.
   Copiar dentro de models/<nombre>/js/mechanisms/<nombre>.js y editar.
   Regla principal: todo sale de theta (grados del ciclo). Nada de reloj real.
   Referencia completa: .agents/skills/inkworks/references/mechanism-api.md
   ========================================================================= */
import { HUES, mod, clamp01, smooth, D2R } from '../kit.js';

// ---------- 1. constantes y cinemática cerrada ----------
// Ejemplo: una pieza gira con theta. Reemplazar por la máquina real.
const R = 1.0;

export default {
  id: 'mi-modelo',
  // ---------- 2. textos ----------
  meta: {
    pageTitle: 'Cómo funciona mi modelo',
    fig: 'Fig. 04',
    caption: 'Mi modelo · descripción corta',
    title: 'Cómo <em>funciona</em> mi modelo',
    lede: 'Una o dos frases que resuman qué se mueve y por qué.',
    titleBlock: { title: 'Mi modelo', dwg: 'MOD-00-000' },
    alt: 'Modelo 3D interactivo de mi modelo',
    layout: 'sheet',                       // 'sheet' o 'figure'
  },
  // ---------- 3. ciclo y fases ----------
  cycle: 360,                              // grados del ciclo completo
  start: 0,
  phases: [                                // rebanadas iguales salvo que uses bounds(state)
    {
      name: 'Primera mitad', nick: 'ida', list: 'Ida', short: 'IDA', key: 'Ida',
      color: HUES.blue,
      text: 'Qué ocurre en esta parte del ciclo. Dos o tres frases claras.',
    },
    {
      name: 'Segunda mitad', nick: 'vuelta', list: 'Vuelta', short: 'VUELTA', key: 'Vuelta',
      color: HUES.red,
      text: 'Qué cambia y por qué. Explicar la causa física o mecánica.',
    },
  ],
  // bounds: (s) => [0, 180],              // opcional: límites de fase según el estado
  instances: { count: 1, label: 'Pieza', short: 'Pieza', offset: [0] },
  // ---------- 4. entrada del lector ----------
  driver: {
    inputLabel: 'Velocidad',
    inputHint: 'Qué controla el deslizador.',
    input: 0.3,
    target: (x) => 10 + 110 * x,           // magnitud que pide el deslizador
    inputFormat: (x) => `${Math.round(10 + 110 * x)} rpm`,
    inertia: 2,
    degPerSec: (rpm) => (rpm / 60) * 360,  // magnitud -> grados de theta por segundo
  },
  speeds: [8, 4, 1],                       // divisores de cámara lenta
  speed: 4,
  // ---------- 5. instrumentos ----------
  gauge: {
    max: 120, red: 100, minor: 5, major: 20, label: 'RPM', unit: 'rpm',
    value: (s) => s.rate, readout: (v) => Math.round(v),
  },
  plot: {
    label: 'Variable frente a ángulo', x: (phi) => phi / 360,
    y: (phi) => Math.sin(phi * D2R), yUnit: 'u',
    xTicks: ['0°', 'ángulo', '360°'], yMin: 1,
  },
  chart: { label: 'Ciclo completo', note: 'Arrastra para recorrer el ciclo.', markers: [] },
  // ---------- 6. capas conmutables ----------
  layers: [{ key: 'carcasa', label: 'Carcasa', on: true }],
  // ---------- 7. cámara ----------
  view: {
    target: [0, 0, 0], dir: [4, 3, 8],
    radius: 3, radiusFigure: 3, radiusCompact: 3.8,
    minDist: 4, maxDist: 30,
    box: [[-2, -2, -1], [2, 2, 1]],
  },
  compactCallouts: [1, 2],
  // ---------- 8. construir el modelo ----------
  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);

    // Pieza de ejemplo: reemplazar por la geometría real.
    const piece = part(new THREE.BoxGeometry(1.6, 0.5, 0.6), M.steel);
    root.add(piece);
    const casing = ghost(new THREE.BoxGeometry(2.4, 1.2, 1.2));
    root.add(casing);

    function pose(theta) {
      piece.rotation.z = theta * D2R;
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'carcasa') casing.visible = on;
      },
      callouts: [
        { n: 1, name: 'Pieza móvil', at: (v) => v.set(0.8, 0, 0.3) },
        { n: 2, name: 'Carcasa', at: (v) => v.set(-1.2, 0.6, 0) },
      ],
      readouts: [
        { label: 'Ángulo', value: ({ phi }) => `${Math.round(phi)}°` },
        { label: 'Estado', value: ({ phi }) => (phi < 180 ? 'ida' : { text: 'vuelta', cls: 'on' }) },
      ],
    };
  },
};
