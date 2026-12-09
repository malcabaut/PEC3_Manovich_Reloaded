/**
 * GrabadoLáser Vector Studio V3 — Offline Printmaking Workshop Controller
 * Features: Manual Varnish Brush + Magic Wand (ZonePaint), 17 Pure-Vector Styles,
 * Bilateral/CLAHE Pre-processing, Crisp HD Zoom-Aware Rendering (up to 500%), Ctrl+V & RDP.
 */
(function () {
  "use strict";

  // Calibrated real usable parameter bounds per engraving style (min = true solid 100% black, max = artistic abstraction limit where subject is still recognizable)
  const STYLE_RANGES = {
    ink_intaglio: { min: 0.06, max: 0.65, step: 0.01, def: 0.22 },
    laser_dots: { min: 0.05, max: 1.35, step: 0.01, def: 0.36 },
    ink_ridges: { min: 0.08, max: 0.95, step: 0.01, def: 0.35 },
    bluenoise: { min: 0.08, max: 1.25, step: 0.01, def: 0.55 },
    variable_engraving: { min: 0.06, max: 1.45, step: 0.01, def: 0.60 },
    cross_adaptive: { min: 0.08, max: 1.35, step: 0.01, def: 0.52 },
    etching: { min: 0.06, max: 1.35, step: 0.01, def: 0.52 },
    aquatint: { min: 0.08, max: 1.30, step: 0.01, def: 0.58 },
    edges: { min: 0.08, max: 0.90, step: 0.01, def: 0.36 },
    lines: { min: 0.05, max: 1.50, step: 0.01, def: 0.55 },
    multiring: { min: 0.12, max: 1.65, step: 0.01, def: 0.85 },
    cellspiral: { min: 0.12, max: 1.65, step: 0.01, def: 0.85 },
    circles: { min: 0.08, max: 1.60, step: 0.01, def: 0.75 },
    spiral: { min: 0.08, max: 1.60, step: 0.01, def: 0.75 },
    flow: { min: 0.08, max: 1.40, step: 0.01, def: 0.70 },
    guilloche: { min: 0.10, max: 1.45, step: 0.01, def: 0.85 },
    mezzotint: { min: 0.08, max: 1.35, step: 0.01, def: 0.68 },
    waves: { min: 0.08, max: 1.45, step: 0.01, def: 0.75 },
    contours: { min: 0.08, max: 1.15, step: 0.01, def: 0.45 },
    hilorama: { min: 0.10, max: 1.00, step: 0.01, def: 0.50 },
    tsp_one_line: { min: 0.10, max: 1.45, step: 0.01, def: 0.72 },
    voronoi_net: { min: 0.08, max: 1.60, step: 0.01, def: 0.75 },
    scribble_walk: { min: 0.06, max: 0.95, step: 0.01, def: 0.35 },
    hilbert_peano: { min: 0.10, max: 1.00, step: 0.01, def: 0.50 },
  };

  function getStyleRange(pattern) {
    return STYLE_RANGES[pattern] || { min: 0.18, max: 1.40, step: 0.01, def: 0.55 };
  }

  function formatHilbertOrder(d) {
    const ord = Math.max(7, Math.min(10, parseInt(d, 10) || 9));
    const sz = 1 << ord;
    return `${ord} (${sz}×${sz})`;
  }

  const makeLayer = (overrides) => ({
    name: "Pasada",
    pattern: "lines",
    zone: "all",
    channel: "luma",
    minThresh: 30,
    maxThresh: 100,
    spacing: 0.70,
    angle: -42,
    cx: 50,
    cy: 42,
    amp: 1.2,
    freq: 0.45,
    maxRings: 4,
    flowLen: 12,
    dotMode: "floyd",
    dotTip: "dot",
    dotSize: 0.32,
    dotJitter: 0,
    dotNoBleed: true,
    dotRotJitter: 0,
    dotToneScale: false,
    genHiloMode: "superpuestas",
    genUnlimited: false,
    genFrame: "rect",
    genMaxLen: 38,
    genNails: 280,
    genLines: 12000,
    genFade: 0.08,
    genSubMode: "delaunay",
    genDepth: 9,
    genHilbBias: 65,
    passes: 1,
    color: "#000000",
    enabled: true,
    applyChaos: true,
    ...overrides,
  });

  const PRESETS = {
    calco_torculo: [
      makeLayer({ name: "01 Calco Fiel Tórculo (Trazos + Buril Interior)", pattern: "ink_intaglio", zone: "all", minThresh: 24, maxThresh: 100, spacing: 0.22, angle: -42, maxRings: 4, passes: 1, color: "#0b0b0b" }),
      makeLayer({ name: "02 Mordida Profunda Negros (opcional 2×)", pattern: "ink_intaglio", zone: "all", minThresh: 72, maxThresh: 100, spacing: 0.28, angle: 34, maxRings: 4, passes: 2, color: "#000000", enabled: false }),
    ],
    punteado_laser: [
      makeLayer({ name: "01 Punteado Láser (5–100%)", pattern: "laser_dots", zone: "all", minThresh: 5, maxThresh: 100, spacing: 0.34, passes: 1, color: "#141414" }),
      makeLayer({ name: "02 Refuerzo Sombras (70–100%)", pattern: "laser_dots", zone: "all", minThresh: 70, maxThresh: 100, spacing: 0.24, passes: 1, color: "#090909" }),
      makeLayer({ name: "03 Negro Absoluto Punteado (91–100%)", pattern: "laser_dots", zone: "all", minThresh: 91, maxThresh: 100, spacing: 0.14, passes: 2, color: "#000000" }),
    ],
    taller_zonas: [
      makeLayer({ name: "01 Zona A (Fondo): Puntillismo Blue-Noise", pattern: "bluenoise", zone: "bg", minThresh: 5, maxThresh: 92, spacing: 0.64, passes: 1, color: "#5c6470" }),
      makeLayer({ name: "02 Zona B (Reserva): Aguja fina", pattern: "edges", zone: "face", minThresh: 18, maxThresh: 100, spacing: 0.32, passes: 1, color: "#000000" }),
      makeLayer({ name: "03 Zona B (Reserva): Sombra sutil (-25°)", pattern: "etching", zone: "face", minThresh: 60, maxThresh: 100, spacing: 0.56, angle: -25, amp: 0.25, passes: 1, color: "#2c2824" }),
      makeLayer({ name: "04 Zona C (Principal): Aguafuerte (-28°)", pattern: "etching", zone: "garment", minThresh: 34, maxThresh: 100, spacing: 0.50, angle: -28, amp: 0.50, passes: 1, color: "#211d19" }),
      makeLayer({ name: "05 Zona C (Principal): Cruzado (+24°)", pattern: "etching", zone: "garment", minThresh: 56, maxThresh: 100, spacing: 0.40, angle: 24, amp: 0.40, passes: 1, color: "#11100e" }),
      makeLayer({ name: "06 Zona C: Negro Absoluto (-58°, 2×)", pattern: "etching", zone: "garment", minThresh: 74, maxThresh: 100, spacing: 0.30, angle: -58, amp: 0.30, passes: 2, color: "#000000" }),
      makeLayer({ name: "07 Zona C: Contornos pliegues", pattern: "edges", zone: "garment", minThresh: 30, maxThresh: 100, spacing: 0.42, passes: 1, color: "#000000" }),
    ],
    trazos_reales_estampa: [
      makeLayer({ name: "01 Base Puntillismo Blue-Noise (5%+)", pattern: "bluenoise", zone: "all", minThresh: 5, maxThresh: 100, spacing: 0.42, passes: 1, color: "#4e5560" }),
      makeLayer({ name: "02 Trazos Reales de Tinta (Centerline)", pattern: "ink_ridges", zone: "all", minThresh: 62, maxThresh: 100, spacing: 0.68, passes: 1, color: "#141414" }),
      makeLayer({ name: "03 Transición Aguafuerte (-35°, 62%+)", pattern: "etching", zone: "all", minThresh: 62, maxThresh: 100, spacing: 0.56, angle: -35, amp: 0.35, passes: 1, color: "#1c1a18" }),
      makeLayer({ name: "04 Sombra Profunda (+35°, 80%+)", pattern: "etching", zone: "all", minThresh: 80, maxThresh: 100, spacing: 0.28, angle: 35, amp: 0.28, passes: 1, color: "#090909" }),
      makeLayer({ name: "05 Negro Absoluto (0°, 94%+)", pattern: "etching", zone: "all", minThresh: 94, maxThresh: 100, spacing: 0.16, angle: 0, amp: 0.20, passes: 2, color: "#000000" }),
      makeLayer({ name: "06 Contorno fino (Aguja)", pattern: "edges", zone: "all", minThresh: 24, maxThresh: 100, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    talla_modulada: [
      makeLayer({ name: "01 Buril luces 10% (-35°, 6%+)", pattern: "variable_engraving", zone: "all", minThresh: 6, maxThresh: 100, spacing: 1.45, angle: -35, amp: 0.85, passes: 1, color: "#4c525e" }),
      makeLayer({ name: "02 Buril suave 20% (-35°, 16%+)", pattern: "variable_engraving", zone: "all", minThresh: 16, maxThresh: 100, spacing: 1.00, angle: -35, amp: 0.95, passes: 1, color: "#363b45" }),
      makeLayer({ name: "03 Buril medio 30% (-35°, 26%+)", pattern: "variable_engraving", zone: "all", minThresh: 26, maxThresh: 100, spacing: 0.72, angle: -35, amp: 1.02, passes: 1, color: "#252932" }),
      makeLayer({ name: "04 Buril firme 40% (-35°, 36%+)", pattern: "variable_engraving", zone: "all", minThresh: 36, maxThresh: 100, spacing: 0.52, angle: -35, amp: 1.05, passes: 1, color: "#1d2129" }),
      makeLayer({ name: "05 Cruzado suave (+55°, 46%+)", pattern: "variable_engraving", zone: "all", minThresh: 46, maxThresh: 100, spacing: 0.66, angle: 55, amp: 0.85, passes: 1, color: "#181b21" }),
      makeLayer({ name: "06 Cruzado medio (-5°, 60%+)", pattern: "variable_engraving", zone: "all", minThresh: 60, maxThresh: 100, spacing: 0.50, angle: -5, amp: 0.70, passes: 1, color: "#111317" }),
      makeLayer({ name: "07 Sombra profunda (+25°, 75%+)", pattern: "variable_engraving", zone: "all", minThresh: 75, maxThresh: 100, spacing: 0.34, angle: 25, amp: 0.50, passes: 1, color: "#0a0a0a" }),
      makeLayer({ name: "08 Sombra cerrada (-65°, 86%+)", pattern: "variable_engraving", zone: "all", minThresh: 86, maxThresh: 100, spacing: 0.24, angle: -65, amp: 0.35, passes: 1, color: "#050505" }),
      makeLayer({ name: "09 Negro Absoluto Buril (+85°, 95%+)", pattern: "variable_engraving", zone: "all", minThresh: 95, maxThresh: 100, spacing: 0.16, angle: 85, amp: 0.20, passes: 2, color: "#000000" }),
      makeLayer({ name: "10 Contornos y Aguja", pattern: "edges", zone: "all", minThresh: 24, maxThresh: 100, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    cruzado_adaptativo: [
      makeLayer({ name: "01 Zona A (Fondo): Aguatinta Blue-Noise", pattern: "bluenoise", zone: "bg", minThresh: 5, maxThresh: 92, spacing: 0.68, passes: 1, color: "#5e6570" }),
      makeLayer({ name: "02 Zona C: Cruzado Progresivo 3 ángulos", pattern: "cross_adaptive", zone: "garment", minThresh: 26, maxThresh: 100, spacing: 0.52, angle: -32, amp: 0.5, passes: 1, color: "#141414" }),
      makeLayer({ name: "03 Aguja fina detalles", pattern: "edges", zone: "all", minThresh: 20, maxThresh: 100, spacing: 0.35, passes: 1, color: "#000000" }),
    ],
    bluenoise_puro: [
      makeLayer({ name: "01 Blue-Noise Continuo (5–100%)", pattern: "bluenoise", zone: "all", minThresh: 5, maxThresh: 100, spacing: 0.34, passes: 1, color: "#141414" }),
      makeLayer({ name: "02 Grano Profundo (85%+)", pattern: "mezzotint", zone: "all", minThresh: 85, maxThresh: 100, spacing: 0.22, flowLen: 5, passes: 1, color: "#0b0b0b" }),
      makeLayer({ name: "03 Grano Negro Absoluto (95%+)", pattern: "mezzotint", zone: "all", minThresh: 95, maxThresh: 100, spacing: 0.11, flowLen: 4, passes: 2, color: "#000000" }),
      makeLayer({ name: "04 Dibujo de Aguja", pattern: "edges", zone: "all", minThresh: 24, maxThresh: 100, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    aguafuerte_clasico: [
      makeLayer({ name: "01 Aguatinta veladura (5–64%)", pattern: "aquatint", minThresh: 5, maxThresh: 64, spacing: 0.48, passes: 1, color: "#5e5850" }),
      makeLayer({ name: "02 Aguafuerte suave (-28°, 34%+)", pattern: "etching", minThresh: 34, maxThresh: 100, spacing: 0.76, angle: -28, amp: 0.50, passes: 1, color: "#2b2622" }),
      makeLayer({ name: "03 Aguafuerte cruzado (+24°, 52%+)", pattern: "etching", minThresh: 52, maxThresh: 100, spacing: 0.58, angle: 24, amp: 0.42, passes: 1, color: "#191613" }),
      makeLayer({ name: "04 Sombra profunda (-58°, 68%+)", pattern: "etching", minThresh: 68, maxThresh: 100, spacing: 0.46, angle: -58, amp: 0.35, passes: 1, color: "#0f0d0c" }),
      makeLayer({ name: "05 Sombra cerrada (+72°, 82%+)", pattern: "etching", minThresh: 82, maxThresh: 100, spacing: 0.34, angle: 72, amp: 0.28, passes: 1, color: "#070707" }),
      makeLayer({ name: "06 Negro Absoluto (0°, 95%+)", pattern: "etching", minThresh: 95, maxThresh: 100, spacing: 0.16, angle: 0, amp: 0.18, passes: 2, color: "#000000" }),
      makeLayer({ name: "07 Dibujo de Aguja / Punta seca", pattern: "edges", minThresh: 26, maxThresh: 100, spacing: 0.42, passes: 1, color: "#000000" }),
    ],
    negro_absoluto_hd: [
      makeLayer({ name: "01 Luces 10% (-42°)", pattern: "lines", minThresh: 5, spacing: 1.25, angle: -42, passes: 1, color: "#5e6573" }),
      makeLayer({ name: "02 Tono 20% (-42°)", pattern: "lines", minThresh: 16, spacing: 0.88, angle: -42, passes: 1, color: "#4a505c" }),
      makeLayer({ name: "03 Tono 30% (+42°)", pattern: "lines", minThresh: 26, spacing: 0.86, angle: 42, passes: 1, color: "#3b404a" }),
      makeLayer({ name: "04 Tono 40% (0°)", pattern: "lines", minThresh: 36, spacing: 0.78, angle: 0, passes: 1, color: "#2c3038" }),
      makeLayer({ name: "05 Tono 50% (90°)", pattern: "lines", minThresh: 47, spacing: 0.66, angle: 90, passes: 1, color: "#212529" }),
      makeLayer({ name: "06 Tono 60% (-20°)", pattern: "lines", minThresh: 58, spacing: 0.52, angle: -20, passes: 1, color: "#181818" }),
      makeLayer({ name: "07 Tono 70% (+70°)", pattern: "lines", minThresh: 68, spacing: 0.42, angle: 70, passes: 1, color: "#111111" }),
      makeLayer({ name: "08 Tono 80% (-65°)", pattern: "lines", minThresh: 78, spacing: 0.30, angle: -65, passes: 1, color: "#0a0a0a" }),
      makeLayer({ name: "09 Tono 90% (+25°)", pattern: "lines", minThresh: 87, spacing: 0.22, angle: 25, passes: 1, color: "#050505" }),
      makeLayer({ name: "10 Negro Absoluto 100% (-10°)", pattern: "lines", minThresh: 95, spacing: 0.15, angle: -10, passes: 2, color: "#000000" }),
      makeLayer({ name: "11 Contornos y Aguja (24%+)", pattern: "edges", minThresh: 24, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    circulos_multianillo: [
      makeLayer({ name: "01 Círculos Multi-Anillo Continuo (6%+)", pattern: "multiring", minThresh: 6, spacing: 0.92, maxRings: 6, passes: 1, color: "#1c2028" }),
      makeLayer({ name: "02 Círculos Negro Absoluto (88%+)", pattern: "multiring", minThresh: 88, spacing: 0.44, maxRings: 6, passes: 2, color: "#000000" }),
      makeLayer({ name: "03 Contornos y Aguja (24%+)", pattern: "edges", minThresh: 24, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    microespiral_circulos: [
      makeLayer({ name: "01 Micro-Espirales Luces (6%+)", pattern: "cellspiral", minThresh: 6, spacing: 1.05, maxRings: 5, passes: 1, color: "#282828" }),
      makeLayer({ name: "02 Micro-Espirales Medios (46%+)", pattern: "cellspiral", minThresh: 46, spacing: 0.78, maxRings: 5, passes: 1, color: "#141414" }),
      makeLayer({ name: "03 Micro-Espirales Sombras (76%+)", pattern: "cellspiral", minThresh: 76, spacing: 0.52, maxRings: 6, passes: 1, color: "#080808" }),
      makeLayer({ name: "04 Micro-Espirales Negro Absoluto (94%+)", pattern: "cellspiral", minThresh: 94, spacing: 0.34, maxRings: 6, passes: 2, color: "#000000" }),
      makeLayer({ name: "05 Contornos y Aguja (24%+)", pattern: "edges", minThresh: 24, spacing: 0.38, passes: 1, color: "#8f1d21" }),
    ],
    flow_xilografia: [
      makeLayer({ name: "01 Flujo luces (6%+)", pattern: "flow", minThresh: 6, spacing: 1.35, angle: 0, flowLen: 15, passes: 1, color: "#525252" }),
      makeLayer({ name: "02 Flujo suave (18%+)", pattern: "flow", minThresh: 18, spacing: 0.96, angle: 0, flowLen: 14, passes: 1, color: "#363636" }),
      makeLayer({ name: "03 Flujo medio (30%+)", pattern: "flow", minThresh: 30, spacing: 0.68, angle: 0, flowLen: 13, passes: 1, color: "#222222" }),
      makeLayer({ name: "04 Flujo cruzado (90°, 48%+)", pattern: "flow", minThresh: 48, spacing: 0.56, angle: 90, flowLen: 11, passes: 1, color: "#141414" }),
      makeLayer({ name: "05 Sombra media (45°, 62%+)", pattern: "flow", minThresh: 62, spacing: 0.46, angle: 45, flowLen: 9, passes: 1, color: "#0e0e0e" }),
      makeLayer({ name: "06 Sombra profunda (-45°, 76%+)", pattern: "flow", minThresh: 76, spacing: 0.30, angle: -45, flowLen: 8, passes: 1, color: "#070707" }),
      makeLayer({ name: "07 Negro Absoluto (0°, 95%+)", pattern: "flow", minThresh: 95, spacing: 0.15, angle: 0, flowLen: 6, passes: 2, color: "#000000" }),
      makeLayer({ name: "08 Contornos y Aguja (24%+)", pattern: "edges", minThresh: 24, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    guilloche_billete: [
      makeLayer({ name: "01 Guilloché luces (0°, 6%+)", pattern: "guilloche", minThresh: 6, spacing: 1.35, angle: 0, amp: 1.10, freq: 0.50, passes: 1, color: "#2b4a73" }),
      makeLayer({ name: "02 Guilloché medio (0°, 24%+)", pattern: "guilloche", minThresh: 24, spacing: 0.88, angle: 0, amp: 1.30, freq: 0.58, passes: 1, color: "#1d3557" }),
      makeLayer({ name: "03 Guilloché cruzado (-30°, 48%+)", pattern: "guilloche", minThresh: 48, spacing: 0.68, angle: -30, amp: 1.15, freq: 0.65, passes: 1, color: "#141414" }),
      makeLayer({ name: "04 Sombra media (+30°, 64%+)", pattern: "lines", minThresh: 64, spacing: 0.50, angle: 30, passes: 1, color: "#0e0e0e" }),
      makeLayer({ name: "05 Sombra profunda (+60°, 78%+)", pattern: "lines", minThresh: 78, spacing: 0.30, angle: 60, passes: 1, color: "#070707" }),
      makeLayer({ name: "06 Negro Absoluto (-60°, 95%+)", pattern: "lines", minThresh: 95, spacing: 0.16, angle: -60, passes: 2, color: "#000000" }),
      makeLayer({ name: "07 Contornos y Aguja (24%+)", pattern: "edges", minThresh: 24, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    mezzotinta_negra: [
      makeLayer({ name: "01 Grano aguatinta suave (7%+)", pattern: "mezzotint", minThresh: 7, spacing: 0.88, flowLen: 8, passes: 1, color: "#3d3d3d" }),
      makeLayer({ name: "02 Grano mezzotinta medio (44%+)", pattern: "mezzotint", minThresh: 44, spacing: 0.58, flowLen: 7, passes: 1, color: "#181818" }),
      makeLayer({ name: "03 Sombra profunda (72%+)", pattern: "mezzotint", minThresh: 72, spacing: 0.34, flowLen: 6, passes: 1, color: "#080808" }),
      makeLayer({ name: "04 Negro Absoluto (91%+)", pattern: "mezzotint", minThresh: 91, spacing: 0.18, flowLen: 5, passes: 2, color: "#000000" }),
      makeLayer({ name: "05 Contornos definición", pattern: "contours", minThresh: 50, spacing: 0.45, passes: 1, color: "#000000" }),
    ],
    circulos_halo: [
      makeLayer({ name: "01 Halo luces (6%+)", pattern: "circles", minThresh: 6, spacing: 1.50, cx: 50, cy: 40, passes: 1, color: "#c27a38" }),
      makeLayer({ name: "02 Halo suave (17%+)", pattern: "circles", minThresh: 17, spacing: 1.00, cx: 50, cy: 40, passes: 1, color: "#a65e1e" }),
      makeLayer({ name: "03 Halo medio (27%+)", pattern: "circles", minThresh: 27, spacing: 0.68, cx: 50, cy: 40, passes: 1, color: "#7a4414" }),
      makeLayer({ name: "04 Buril sombra (-42°, 46%+)", pattern: "lines", minThresh: 46, spacing: 0.62, angle: -42, passes: 1, color: "#2e2e2e" }),
      makeLayer({ name: "05 Buril cruzado (+42°, 58%+)", pattern: "lines", minThresh: 58, spacing: 0.50, angle: 42, passes: 1, color: "#1c1c1c" }),
      makeLayer({ name: "06 Sombra profunda (0°, 74%+)", pattern: "lines", minThresh: 74, spacing: 0.34, angle: 0, passes: 1, color: "#0f0f0f" }),
      makeLayer({ name: "07 Sombra cerrada (-20°, 86%+)", pattern: "lines", minThresh: 86, spacing: 0.23, angle: -20, passes: 1, color: "#060606" }),
      makeLayer({ name: "08 Negro Absoluto (+70°, 95%+)", pattern: "lines", minThresh: 95, spacing: 0.16, angle: 70, passes: 2, color: "#000000" }),
      makeLayer({ name: "09 Contornos y Aguja (24%+)", pattern: "edges", minThresh: 24, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    policromia_3colores: [
      makeLayer({ name: "Plancha 1A — Tinta 1 Luces (15°, 8%+)", pattern: "variable_engraving", channel: "ink1", minThresh: 8, maxThresh: 100, spacing: 0.94, angle: 15, amp: 0.85, passes: 1, color: "#009fd4" }),
      makeLayer({ name: "Plancha 1B — Tinta 1 Sombras (15°, 46%+)", pattern: "variable_engraving", channel: "ink1", minThresh: 46, maxThresh: 100, spacing: 0.44, angle: 15, amp: 0.65, passes: 1, color: "#009fd4" }),
      makeLayer({ name: "Plancha 1C — Tinta 1 Profundo (15°, 82%+)", pattern: "variable_engraving", channel: "ink1", minThresh: 82, maxThresh: 100, spacing: 0.22, angle: 15, amp: 0.30, passes: 1, color: "#009fd4" }),
      makeLayer({ name: "Plancha 2A — Tinta 2 Luces (75°, 8%+)", pattern: "variable_engraving", channel: "ink2", minThresh: 8, maxThresh: 100, spacing: 0.94, angle: 75, amp: 0.85, passes: 1, color: "#d61f69" }),
      makeLayer({ name: "Plancha 2B — Tinta 2 Sombras (75°, 46%+)", pattern: "variable_engraving", channel: "ink2", minThresh: 46, maxThresh: 100, spacing: 0.44, angle: 75, amp: 0.65, passes: 1, color: "#d61f69" }),
      makeLayer({ name: "Plancha 2C — Tinta 2 Profundo (75°, 82%+)", pattern: "variable_engraving", channel: "ink2", minThresh: 82, maxThresh: 100, spacing: 0.22, angle: 75, amp: 0.30, passes: 1, color: "#d61f69" }),
      makeLayer({ name: "Plancha 3A — Tinta 3 Luces (45°, 8%+)", pattern: "variable_engraving", channel: "ink3", minThresh: 8, maxThresh: 100, spacing: 0.94, angle: 45, amp: 0.85, passes: 1, color: "#e8b900" }),
      makeLayer({ name: "Plancha 3B — Tinta 3 Sombras (45°, 46%+)", pattern: "variable_engraving", channel: "ink3", minThresh: 46, maxThresh: 100, spacing: 0.44, angle: 45, amp: 0.65, passes: 1, color: "#e8b900" }),
      makeLayer({ name: "Plancha 3C — Tinta 3 Profundo (45°, 82%+)", pattern: "variable_engraving", channel: "ink3", minThresh: 82, maxThresh: 100, spacing: 0.22, angle: 45, amp: 0.30, passes: 1, color: "#e8b900" }),
    ],
    hilorama_clasico: [
      makeLayer({ name: "01 Rectas Luces y Medios (6%+)", pattern: "hilorama", zone: "all", minThresh: 6, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 26, genLines: 6500, genFade: 0.16, passes: 1, color: "#1c1c1c" }),
      makeLayer({ name: "02 Rectas Sombras Medias (64%+)", pattern: "hilorama", zone: "all", minThresh: 64, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 20, genLines: 4500, genFade: 0.12, passes: 1, color: "#0e0e0e" }),
      makeLayer({ name: "03 Rectas Negras Profundas (84%+)", pattern: "hilorama", zone: "all", minThresh: 84, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 15, genLines: 4500, genFade: 0.08, passes: 1, color: "#000000" }),
    ],
    hilorama_tricolor: [
      makeLayer({ name: "Plancha 1A — Rectas Tinta 1 (6%+)", pattern: "hilorama", channel: "ink1", minThresh: 6, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 24, genLines: 4200, genFade: 0.16, passes: 1, color: "#009fd4" }),
      makeLayer({ name: "Plancha 1B — Tinta 1 Sombras (72%+)", pattern: "hilorama", channel: "ink1", minThresh: 72, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 16, genLines: 3000, genFade: 0.10, passes: 1, color: "#009fd4" }),
      makeLayer({ name: "Plancha 2A — Rectas Tinta 2 (6%+)", pattern: "hilorama", channel: "ink2", minThresh: 6, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 24, genLines: 4200, genFade: 0.16, passes: 1, color: "#d61f69" }),
      makeLayer({ name: "Plancha 2B — Tinta 2 Sombras (72%+)", pattern: "hilorama", channel: "ink2", minThresh: 72, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 16, genLines: 3000, genFade: 0.10, passes: 1, color: "#d61f69" }),
      makeLayer({ name: "Plancha 3A — Rectas Tinta 3 (6%+)", pattern: "hilorama", channel: "ink3", minThresh: 6, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 24, genLines: 4200, genFade: 0.16, passes: 1, color: "#e8b900" }),
      makeLayer({ name: "Plancha 3B — Tinta 3 Sombras (72%+)", pattern: "hilorama", channel: "ink3", minThresh: 72, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 16, genLines: 3000, genFade: 0.10, passes: 1, color: "#e8b900" }),
    ],
    tsp_trazo_unico: [
      makeLayer({ name: "01 Línea Continua Única (TSP · 1 Trazo)", pattern: "tsp_one_line", zone: "all", minThresh: 8, maxThresh: 100, spacing: 0.42, passes: 1, color: "#080808" }),
    ],
    malla_voronoi: [
      makeLayer({ name: "01 Malla Delaunay / Voronoi (Grises a Negro)", pattern: "voronoi_net", zone: "all", minThresh: 6, maxThresh: 100, spacing: 0.72, genSubMode: "delaunay", passes: 1, color: "#20232a" }),
      makeLayer({ name: "02 Malla Densa Negros Profundos", pattern: "voronoi_net", zone: "all", minThresh: 72, maxThresh: 100, spacing: 0.42, genSubMode: "delaunay", passes: 1, color: "#000000" }),
      makeLayer({ name: "03 Contornos y Marco fino (Aguja)", pattern: "edges", zone: "all", minThresh: 22, maxThresh: 100, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
    garabato_continuo: [
      makeLayer({ name: "01 Garabato Continuo (Punta Seca 8%+)", pattern: "scribble_walk", zone: "all", minThresh: 8, maxThresh: 100, spacing: 0.58, passes: 1, color: "#1c1c1c" }),
      makeLayer({ name: "02 Garabato Profundo Negros (78%+)", pattern: "scribble_walk", zone: "all", minThresh: 78, maxThresh: 100, spacing: 0.28, passes: 1, color: "#000000" }),
    ],
    curva_hilbert: [
      makeLayer({ name: "01 Curva de Hilbert Adaptativa HD (8%+)", pattern: "hilbert_peano", zone: "all", minThresh: 8, maxThresh: 100, genDepth: 10, genHilbBias: 85, passes: 1, color: "#141414" }),
      makeLayer({ name: "02 Hilbert Negro Absoluto (92%+)", pattern: "hilbert_peano", zone: "all", minThresh: 92, maxThresh: 100, genDepth: 10, genHilbBias: 100, passes: 2, color: "#000000" }),
      makeLayer({ name: "03 Contornos y Aguja (24%+)", pattern: "edges", zone: "all", minThresh: 24, maxThresh: 100, spacing: 0.38, passes: 1, color: "#000000" }),
    ],
  };

  let state = {
    image: null,
    fileName: "grabado",
    imageFields: null,
    zonePaintBuffer: null,
    zoneToneAdjustments: {
      1: { light: 0, contrast: 0 },
      2: { light: 0, contrast: 0 },
      3: { light: 0, contrast: 0 },
    },
    zoneVersion: 0,
    fieldVersion: 0,
    viewMode: "vector",   // vector | print | split | overlay | original | zones
    activeTool: "pan",    // pan | wand_bg | brush_bg | brush_face | brush_garment | brush_lighten | brush_darken | erase
    viewMirrored: false,
    zoom: 1.0,
    panX: 0,
    panY: 0,
    layers: [],
    chaos: {
      enabled: false,
      drift: 0,
      tremor: 0,
      overshoot: 0,
      angleDrift: 0,
      fatigue: 0,
      seed: 42,
    },
    soloLayerId: null,
    pickingCenterLayerId: null,
    nextId: 1,
    cache: new Map(),
    renderTimer: null,
    zoomRedrawTimer: null,
  };

  const $ = (id) => document.getElementById(id);

  const dropZone = $("dropZone");
  const fileInput = $("fileInput");
  const fileMeta = $("fileMeta");
  const emptyDemoGrid = $("emptyDemoGrid");
  const panelDemoGrid = $("panelDemoGrid");
  const btnMirrorQuick = $("btnMirrorQuick");
  const autoMirrorExportEl = $("autoMirrorExport");
  const mirrorBanner = $("mirrorBanner");
  const pickCenterBanner = $("pickCenterBanner");
  const zonePaintBanner = $("zonePaintBanner");
  const btnSaveJson = $("btnSaveJson");
  const btnLoadJson = $("btnLoadJson");
  const jsonInput = $("jsonInput");

  // Pre-processing & format refs
  const widthMmEl = $("widthMm");
  const heightMmEl = $("heightMm");
  const keepAspectEl = $("keepAspect");
  const bilateralEl = $("bilateral");
  const claheEl = $("clahe");
  const whitePointEl = $("whitePoint");
  const blackPointEl = $("blackPoint");
  const contrastEl = $("contrast");
  const gammaEl = $("gamma");
  const sharpenEl = $("sharpen");
  const blurEl = $("blur");
  const cropMarginEl = $("cropMargin");
  const invertEl = $("invertImg");
  const rdpToleranceEl = $("rdpTolerance");
  const regBorderEl = $("includeRegBorder");
  const optimizeEl = $("optimizePaths");
  const turboModeEl = $("turboMode");
  const paperBgEl = $("paperBg");
  const splitControl = $("splitControl");
  const splitPosEl = $("splitPos");

  // Varnish, Magic Wand & Zone Workshop refs
  const brushSizeEl = $("brushSize");
  const wandTolEl = $("wandTol");
  const wholeStrokeModeEl = $("wholeStrokeMode");
  const showZoneTintEl = $("showZoneTint");
  const btnAutoBg = $("btnAutoBg");
  const btnInvertBg = $("btnInvertBg");
  const btnUndoMask = $("btnUndoMask");
  const btnClearMask = $("btnClearMask");
  const activeZoneTargetEl = $("activeZoneTarget");
  const zoneLightAdjEl = $("zoneLightAdj");
  const zoneContrastAdjEl = $("zoneContrastAdj");
  const zoneStylePresetEl = $("zoneStylePreset");
  const btnApplyStyleToZone = $("btnApplyStyleToZone");

  const histCanvas = $("histCanvas");
  const canvasStage = $("canvasStage");
  const emptyState = $("emptyState");
  const previewWrapper = $("svgPreviewWrapper");
  const previewCanvas = $("previewCanvas");
  const overlayMaskCanvas = $("overlayMaskCanvas");
  const busyOverlay = $("busyOverlay");
  const busyText = $("busyText");
  const layersList = $("layersList");
  const layerTpl = $("layerCardTemplate");
  const presetSelect = $("presetSelect");
  const tallaPassesBox = $("tallaPassesBox");
  const tallaPassesCountEl = $("tallaPassesCount");
  const tricolorBox = $("tricolorBox");
  const inkMultiplyModeEl = $("inkMultiplyMode");
  const inkColor1El = $("inkColor1");
  const inkColor2El = $("inkColor2");
  const inkColor3El = $("inkColor3");
  const btnAddLayer = $("btnAddLayer");
  const btnExportMaster = $("btnExportMaster");
  const btnExportZip = $("btnExportZip");
  const rpiDot = $("rpiDot");
  const rpiStatusText = $("rpiStatusText");

  // Chaos / Human Gesture refs
  const chaosEnabledEl = $("chaosEnabled");
  const chaosDriftEl = $("chaosDrift");
  const chaosTremorEl = $("chaosTremor");
  const chaosOvershootEl = $("chaosOvershoot");
  const chaosAngleEl = $("chaosAngle");
  const chaosFatigueEl = $("chaosFatigue");
  const chaosSeedEl = $("chaosSeed");
  const btnChaosReseed = $("btnChaosReseed");
  const btnChaosReset = $("btnChaosReset");

  function updateSplitCursorClass() {
    canvasStage.classList.toggle("split-cursor", state.viewMode === "split" && state.activeTool === "pan");
  }

  function setActiveTool(tool) {
    state.activeTool = tool;
    document.querySelectorAll(".rail-btn[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === tool));
    canvasStage.classList.toggle("tool-pan", tool === "pan");
    canvasStage.classList.toggle("tool-paint", tool !== "pan");
    updateSplitCursorClass();

    const hints = {
      pan: "",
      wand_bg: "🪄 Varita Zona: 1 clic sobre cualquier fondo o mancha conectada la selecciona entera",
      brush_bg: "🖌️ Pintar Zona A · Fondo (Cian) · trazos tocados cambian enteros",
      brush_face: "🖌️ Pintar Zona B · Reserva / Detalle (Ámbar) · trazos tocados cambian enteros",
      brush_garment: "🖌️ Pintar Zona C · Principal / Densa (Violeta) · trazos tocados cambian enteros",
      brush_lighten: "☀️ Pincel Aclarar: aclara suavemente la imagen donde pintas (Ctrl+Z deshace)",
      brush_darken: "🌑 Pincel Oscurecer: refuerza negros/sombras donde pintas (Ctrl+Z deshace)",
      erase: "🩹 Borrador: limpia zonas y retoques tonales donde pintas",
    };
    const msg = hints[tool] || "";
    zonePaintBanner.textContent = msg;
    zonePaintBanner.hidden = !msg || !state.image;
  }

  function updateVarnishButtons() {
    const hasImg = !!state.image;
    const stats = ZonePaint.getStats(state.zonePaintBuffer);
    const hasAny = stats.hasAnyPaint || stats.hasTone;
    btnAutoBg.disabled = !hasImg;
    btnInvertBg.disabled = !hasImg || !stats.hasAnyPaint;
    btnClearMask.disabled = !hasImg || !hasAny;
    btnUndoMask.disabled = !hasImg || !(state.zonePaintBuffer && state.zonePaintBuffer.history.length > 0);
  }

  function redrawZoneOverlay() {
    if (!state.zonePaintBuffer) return;
    const stats = ZonePaint.getStats(state.zonePaintBuffer);
    const hasAny = stats.hasAnyPaint || stats.hasTone;
    const shouldShow = (showZoneTintEl.checked && (hasAny || state.activeTool !== "pan")) || state.viewMode === "zones";
    overlayMaskCanvas.hidden = !shouldShow;
    if (shouldShow) {
      ZonePaint.renderOverlayToCanvas(state.zonePaintBuffer, overlayMaskCanvas, state.viewMirrored, true, true);
    }
    updateVarnishButtons();
  }

  function collectActivePolylines() {
    const all = [];
    for (const layer of state.layers) {
      if (!isLayerVisible(layer)) continue;
      const entry = state.cache.get(layer.id);
      if (entry && entry.result && entry.result.polylines) {
        for (const pl of entry.result.polylines) all.push(pl);
      }
    }
    return all;
  }

  // --- LAYER ENGINE & UI ---
  function computeLayerHash(layer) {
    return [
      state.fieldVersion,
      state.zoneVersion,
      turboModeEl.checked ? "D" : "HD",
      wholeStrokeModeEl.checked ? "W" : "C",
      parseFloat(rdpToleranceEl.value).toFixed(3),
      layer.pattern,
      layer.zone || "all",
      Array.isArray(layer.excludeZones) ? layer.excludeZones.join(",") : "",
      layer.channel,
      layer.minThresh,
      layer.maxThresh,
      layer.spacing,
      layer.angle,
      layer.cx,
      layer.cy,
      layer.amp,
      layer.freq,
      layer.maxRings,
      layer.flowLen,
      layer.dotMode || "floyd",
      layer.dotTip || "dot",
      typeof layer.dotSize === "number" ? layer.dotSize.toFixed(2) : "0.32",
      typeof layer.dotJitter === "number" ? layer.dotJitter.toFixed(3) : "0.000",
      layer.dotNoBleed === false ? 0 : 1,
      layer.dotRotJitter || 0,
      layer.dotToneScale ? 1 : 0,
      layer.genHiloMode || "superpuestas",
      layer.genUnlimited ? 1 : 0,
      layer.genFrame || "rect",
      layer.genMaxLen || 38,
      layer.genNails || 280,
      layer.genLines || 12000,
      typeof layer.genFade === "number" ? layer.genFade.toFixed(2) : "0.08",
      layer.genSubMode || "delaunay",
      layer.genDepth || 9,
      layer.genHilbBias || 65,
      layer.passes,
    ].join("|");
  }

  function updateLayerChaosBtnVisual(btn, layer) {
    if (!btn) return;
    const globalOn = !!(globalThis.ChaosEngine && ChaosEngine.isChaosActive(state.chaos));
    const excluded = layer.applyChaos === false;
    btn.classList.toggle("chaos-live", globalOn && !excluded);
    btn.classList.toggle("chaos-excluded", excluded);
    btn.title = excluded
      ? "Capa excluida del Caos (clic para volver a incluirla)"
      : globalOn
        ? "Caos humano ACTIVO en esta capa (clic para excluirla)"
        : "Caos global apagado (activa 🖐️ Caos para aplicarlo; clic para excluir esta capa)";
  }

  function syncLayerChaosIcons() {
    for (const layer of state.layers) {
      const card = layersList.querySelector(`.layer-card[data-id="${layer.id}"]`);
      if (!card) continue;
      updateLayerChaosBtnVisual(card.querySelector(".btn-chaos-layer"), layer);
    }
  }

  function computeChaosHash(layer) {
    if (layer.applyChaos === false || !state.chaos.enabled) return "OFF";
    const c = state.chaos;
    return [
      "ON",
      Number(c.drift).toFixed(2),
      Number(c.tremor).toFixed(2),
      Number(c.overshoot).toFixed(2),
      Number(c.angleDrift).toFixed(1),
      Math.round(c.fatigue),
      parseInt(c.seed, 10) || 42,
      layer.id,
    ].join("|");
  }

  function applyChaosToResult(rawResult, layer, opts) {
    if (!rawResult || layer.applyChaos === false || !globalThis.ChaosEngine || !ChaosEngine.isChaosActive(state.chaos)) {
      return rawResult;
    }
    const perLayerCfg = { ...state.chaos, seed: (parseInt(state.chaos.seed, 10) || 42) + (layer.id || 1) * 7 };
    const chaosed = ChaosEngine.applyHumanChaos(rawResult.polylines, opts.widthMm, opts.heightMm, perLayerCfg, layer.pattern);
    const stats = ChaosEngine.computePolylineStats(chaosed);
    return {
      ...rawResult,
      polylines: chaosed,
      pathCount: stats.pathCount,
      nodes: stats.nodes,
      lengthMm: stats.lengthMm,
      estBytes: stats.estBytes,
    };
  }

  function isLayerVisible(layer) {
    if (state.soloLayerId !== null) return layer.id === state.soloLayerId;
    return layer.enabled;
  }

  function syncTricolorBoxVisibility() {
    const usesInks = state.layers.some((l) => l.channel === "ink1" || l.channel === "ink2" || l.channel === "ink3");
    tricolorBox.hidden = !usesInks;
  }

  function applyTricolorInkColors(recompute) {
    const c1 = inkColor1El.value;
    const c2 = inkColor2El.value;
    const c3 = inkColor3El.value;
    for (const layer of state.layers) {
      if (layer.channel === "ink1") layer.color = c1;
      else if (layer.channel === "ink2") layer.color = c2;
      else if (layer.channel === "ink3") layer.color = c3;
    }
    rebuildLayerUI();
    if (recompute) scheduleProcess(true);
    else renderPreviewCanvas();
  }

  function buildTallaDulceLayers(totalCount) {
    const count = Math.max(3, Math.min(12, parseInt(totalCount, 10) || 8));
    if (count === 8) return PRESETS.negro_absoluto_hd.map((l) => ({ ...l }));

    // Generate (count - 1) progressive burin/hatching passes + 1 final contour pass
    const hatchCount = count - 1;
    const angles = [-42, 42, 0, 90, -20, 70, -65, 25, -10, 80, -52];
    const grays = ["#525866", "#3d434d", "#2c3138", "#1f2328", "#141414", "#0c0c0c", "#070707", "#040404", "#020202", "#000000", "#000000"];
    const out = [];
    for (let i = 0; i < hatchCount; i++) {
      const t = hatchCount === 1 ? 0 : i / (hatchCount - 1);
      const minThresh = Math.round(7 + t * 87);
      const spacing = Math.round((0.96 - t * 0.80) * 100) / 100;
      const angle = angles[i % angles.length];
      const passes = t >= 0.80 ? 2 : 1;
      const label =
        t < 0.25 ? "Tono suave" :
          t < 0.50 ? "Sombra media" :
            t < 0.72 ? "Sombra profunda" :
              t < 0.88 ? "Negro Absoluto" : "Núcleo Extremo";
      out.push(makeLayer({
        name: `${String(i + 1).padStart(2, "0")} ${label} (${angle >= 0 ? "+" : ""}${angle}°)`,
        pattern: "lines",
        minThresh,
        spacing,
        angle,
        passes,
        color: grays[Math.min(grays.length - 1, Math.round(t * (grays.length - 1)))],
      }));
    }
    out.push(makeLayer({
      name: `${String(count).padStart(2, "0")} Contornos y Tipografía`,
      pattern: "contours",
      minThresh: 48,
      spacing: 0.42,
      passes: 1,
      color: "#000000",
    }));
    return out;
  }

  function loadPreset(key, skipProcess) {
    const isTalla = key === "negro_absoluto_hd";
    tallaPassesBox.hidden = !isTalla;
    const items = isTalla
      ? buildTallaDulceLayers(tallaPassesCountEl.value)
      : (PRESETS[key] || PRESETS.negro_absoluto_hd);
    state.soloLayerId = null;
    state.pickingCenterLayerId = null;
    canvasStage.classList.remove("picking-center");
    pickCenterBanner.hidden = true;
    state.layers = items.map((item) => ({ ...item, _baseSpacing: item.spacing, id: state.nextId++ }));
    if (key === "policromia_3colores") {
      // Sync newly created 3-plate layers with current chosen tricolor inks
      for (const l of state.layers) {
        if (l.channel === "ink1") l.color = inkColor1El.value;
        else if (l.channel === "ink2") l.color = inkColor2El.value;
        else if (l.channel === "ink3") l.color = inkColor3El.value;
      }
    }
    state.cache.clear();
    syncTricolorBoxVisibility();
    rebuildLayerUI();
    window.dispatchEvent(new CustomEvent("burilaser:preset-loaded", { detail: { key } }));
    if (!skipProcess) scheduleProcess(key === "policromia_3colores");
  }

  function addLayer(template) {
    const idx = state.layers.length + 1;
    const base = template
      ? { ...template, name: `${template.name} (copia)` }
      : makeLayer({
        name: `${String(idx).padStart(2, "0")} Nueva pasada`,
        minThresh: Math.min(90, 28 + idx * 10),
        spacing: 0.75,
        angle: ((idx * 37) % 180) - 90,
      });
    state.layers.push({ ...base, id: state.nextId++ });
    rebuildLayerUI();
    scheduleProcess(false);
  }

  function updateVisibilityOfPatternParams(card, pattern) {
    card.querySelector(".param-angle-row").hidden = !(
      pattern === "lines" ||
      pattern === "etching" ||
      pattern === "variable_engraving" ||
      pattern === "cross_adaptive" ||
      pattern === "waves" ||
      pattern === "guilloche" ||
      pattern === "flow" ||
      pattern === "ink_intaglio" ||
      (pattern === "laser_dots" && (card.querySelector(".layer-dottip")?.value || "dot") !== "dot")
    );
    card.querySelector(".param-rings-row").hidden = !(pattern === "multiring" || pattern === "cellspiral" || pattern === "ink_intaglio");
    card.querySelector(".param-center-row").hidden = !(pattern === "circles" || pattern === "spiral");
    card.querySelector(".param-wave-row").hidden = !(
      pattern === "waves" ||
      pattern === "guilloche" ||
      pattern === "etching" ||
      pattern === "variable_engraving" ||
      pattern === "cross_adaptive"
    );
    card.querySelector(".param-flow-row").hidden = !(pattern === "flow" || pattern === "mezzotint");
    const dotsRow = card.querySelector(".param-dots-row");
    if (dotsRow) {
      dotsRow.hidden = pattern !== "laser_dots";
      const extra = dotsRow.querySelector(".param-dottip-extra");
      const tipVal = card.querySelector(".layer-dottip")?.value || "dot";
      if (extra) extra.hidden = tipVal === "dot";
    }
    const spacingRow = card.querySelector(".param-spacing-row");
    if (spacingRow) spacingRow.hidden = pattern === "hilorama" || pattern === "hilbert_peano";
    const hiloRow = card.querySelector(".param-hilorama-row");
    if (hiloRow) {
      hiloRow.hidden = pattern !== "hilorama";
      const hm = card.querySelector(".layer-genhilomode")?.value || "superpuestas";
      const isUnl = !!card.querySelector(".layer-genunlimited")?.checked;
      const frameRow = hiloRow.querySelector(".param-hilo-frame-row");
      const maxLenRow = hiloRow.querySelector(".param-hilo-maxlen-row");
      const linesRow = hiloRow.querySelector(".param-hilo-lines-row");
      if (frameRow) frameRow.hidden = hm !== "perimeter";
      if (maxLenRow) maxLenRow.hidden = hm === "perimeter";
      if (linesRow) linesRow.hidden = isUnl;
    }
    const vorRow = card.querySelector(".param-voronoi-row");
    if (vorRow) vorRow.hidden = pattern !== "voronoi_net";
    const hilbRow = card.querySelector(".param-hilbert-row");
    if (hilbRow) hilbRow.hidden = pattern !== "hilbert_peano";
    const spacingEl = card.querySelector(".layer-spacing");
    if (spacingEl) {
      const r = getStyleRange(pattern);
      spacingEl.min = String(r.min);
      spacingEl.max = String(r.max);
      spacingEl.step = String(r.step);
    }
  }

  function rebuildLayerUI() {
    layersList.innerHTML = "";
    for (const layer of state.layers) {
      const frag = layerTpl.content.cloneNode(true);
      const card = frag.querySelector(".layer-card");
      card.dataset.id = String(layer.id);
      if (!isLayerVisible(layer)) card.classList.add("disabled");
      if (layer.folded) card.classList.add("folded");
      if (state.soloLayerId === layer.id) card.classList.add("solo-active");

      const btnFold = card.querySelector(".btn-fold");
      const btnEye = card.querySelector(".btn-eye");
      const btnSolo = card.querySelector(".btn-solo");
      const btnChaosLayer = card.querySelector(".btn-chaos-layer");
      const colorEl = card.querySelector(".layer-color");
      const nameEl = card.querySelector(".layer-name");
      const zoneEl = card.querySelector(".layer-zone");
      const patternEl = card.querySelector(".layer-pattern");
      const channelEl = card.querySelector(".layer-channel");
      const passesEl = card.querySelector(".layer-passes");
      const minEl = card.querySelector(".layer-min");
      const maxEl = card.querySelector(".layer-max");
      const spacingEl = card.querySelector(".layer-spacing");
      const angleEl = card.querySelector(".layer-angle");
      const ringsEl = card.querySelector(".layer-rings");
      const cxEl = card.querySelector(".layer-cx");
      const cyEl = card.querySelector(".layer-cy");
      const ampEl = card.querySelector(".layer-amp");
      const freqEl = card.querySelector(".layer-freq");
      const flowLenEl = card.querySelector(".layer-flowlen");
      const dotModeEl = card.querySelector(".layer-dotmode");
      const dotNoBleedEl = card.querySelector(".layer-dotnobleed");
      const dotTipEl = card.querySelector(".layer-dottip");
      const dotSizeEl = card.querySelector(".layer-dotsize");
      const dotJitterEl = card.querySelector(".layer-dotjitter");
      const dotRotJitterEl = card.querySelector(".layer-dotrotjitter");
      const dotToneScaleEl = card.querySelector(".layer-dottonescale");
      const genHiloModeEl = card.querySelector(".layer-genhilomode");
      const genUnlimitedEl = card.querySelector(".layer-genunlimited");
      const genFrameEl = card.querySelector(".layer-genframe");
      const genMaxLenEl = card.querySelector(".layer-genmaxlen");
      const genNailsEl = card.querySelector(".layer-gennails");
      const genLinesEl = card.querySelector(".layer-genlines");
      const genFadeEl = card.querySelector(".layer-genfade");
      const genSubModeEl = card.querySelector(".layer-gensubmode");
      const genDepthEl = card.querySelector(".layer-gendepth");
      const genHilbBiasEl = card.querySelector(".layer-genhilbbias");
      const btnPickCenter = card.querySelector(".btn-pick-center");

      const outMin = card.querySelector(".out-min");
      const outMax = card.querySelector(".out-max");
      const outSpacing = card.querySelector(".out-spacing");
      const outAngle = card.querySelector(".out-angle");
      const outRings = card.querySelector(".out-rings");
      const outCx = card.querySelector(".out-cx");
      const outCy = card.querySelector(".out-cy");
      const outAmp = card.querySelector(".out-amp");
      const outFreq = card.querySelector(".out-freq");
      const outFlowLen = card.querySelector(".out-flowlen");
      const outDotJitter = card.querySelector(".out-dotjitter");
      const outDotSize = card.querySelector(".out-dotsize");
      const outDotRotJitter = card.querySelector(".out-dotrotjitter");
      const outGenMaxLen = card.querySelector(".out-genmaxlen");
      const outGenNails = card.querySelector(".out-gennails");
      const outGenLines = card.querySelector(".out-genlines");
      const outGenFade = card.querySelector(".out-genfade");
      const outGenDepth = card.querySelector(".out-gendepth");
      const outGenHilbBias = card.querySelector(".out-genhilbbias");

      if (state.soloLayerId === layer.id) btnSolo.classList.add("active");
      updateLayerChaosBtnVisual(btnChaosLayer, layer);
      if (state.pickingCenterLayerId === layer.id) btnPickCenter.classList.add("active");

      colorEl.value = layer.color;
      nameEl.value = layer.name;
      zoneEl.value = layer.zone || "all";
      patternEl.value = layer.pattern;
      channelEl.value = layer.channel || "luma";
      passesEl.value = String(layer.passes);
      minEl.value = layer.minThresh;
      maxEl.value = layer.maxThresh;
      spacingEl.value = layer.spacing;
      angleEl.value = layer.angle;
      ringsEl.value = layer.maxRings || 4;
      cxEl.value = layer.cx;
      cyEl.value = layer.cy;
      ampEl.value = layer.amp;
      freqEl.value = layer.freq;
      flowLenEl.value = layer.flowLen || 12;
      if (dotModeEl) dotModeEl.value = layer.dotMode || "floyd";
      if (dotNoBleedEl) dotNoBleedEl.checked = layer.dotNoBleed !== false;
      if (dotTipEl) dotTipEl.value = layer.dotTip || "dot";
      const curDotSize = typeof layer.dotSize === "number" ? layer.dotSize : 0.32;
      if (dotSizeEl) dotSizeEl.value = curDotSize;
      const curJitter = typeof layer.dotJitter === "number" ? layer.dotJitter : 0;
      if (dotJitterEl) dotJitterEl.value = curJitter;
      const curRotJitter = typeof layer.dotRotJitter === "number" ? layer.dotRotJitter : 0;
      if (dotRotJitterEl) dotRotJitterEl.value = curRotJitter;
      if (dotToneScaleEl) dotToneScaleEl.checked = !!layer.dotToneScale;
      if (genHiloModeEl) genHiloModeEl.value = layer.genHiloMode === "perimeter" ? "perimeter" : "superpuestas";
      if (genUnlimitedEl) genUnlimitedEl.checked = !!layer.genUnlimited;
      if (genFrameEl) genFrameEl.value = layer.genFrame || "rect";
      const curGenMaxLen = parseInt(layer.genMaxLen, 10) || 38;
      if (genMaxLenEl) genMaxLenEl.value = curGenMaxLen;
      const curGenNails = parseInt(layer.genNails, 10) || 280;
      if (genNailsEl) genNailsEl.value = curGenNails;
      const curGenLines = parseInt(layer.genLines, 10) || 12000;
      if (genLinesEl) genLinesEl.value = curGenLines;
      const curGenFade = typeof layer.genFade === "number" ? layer.genFade : 0.08;
      if (genFadeEl) genFadeEl.value = curGenFade;
      if (genSubModeEl) genSubModeEl.value = layer.genSubMode || "delaunay";
      const curGenDepth = Math.max(7, Math.min(10, parseInt(layer.genDepth, 10) || 9));
      if (genDepthEl) genDepthEl.value = curGenDepth;
      const curGenHilbBias = Math.max(25, Math.min(100, parseInt(layer.genHilbBias, 10) || 65));
      if (genHilbBiasEl) genHilbBiasEl.value = curGenHilbBias;

      outMin.textContent = `${layer.minThresh}%`;
      outMax.textContent = `${layer.maxThresh}%`;
      outSpacing.textContent = `${Number(layer.spacing).toFixed(2)} mm`;
      outAngle.textContent = `${layer.angle}°`;
      outRings.textContent = String(layer.maxRings || 4);
      outCx.textContent = `${layer.cx}%`;
      outCy.textContent = `${layer.cy}%`;
      outAmp.textContent = `${Number(layer.amp).toFixed(1)} mm`;
      outFreq.textContent = `${Number(layer.freq).toFixed(2)}`;
      outFlowLen.textContent = `${layer.flowLen || 12} mm`;
      if (outDotJitter) outDotJitter.textContent = `${curJitter.toFixed(3)} mm`;
      if (outDotSize) outDotSize.textContent = `${curDotSize.toFixed(2)} mm`;
      if (outDotRotJitter) outDotRotJitter.textContent = `${curRotJitter}°`;
      if (outGenMaxLen) outGenMaxLen.textContent = `${curGenMaxLen} mm`;
      if (outGenNails) outGenNails.textContent = String(curGenNails);
      if (outGenLines) outGenLines.textContent = String(curGenLines);
      if (outGenFade) outGenFade.textContent = curGenFade.toFixed(2);
      if (outGenDepth) outGenDepth.textContent = formatHilbertOrder(curGenDepth);
      if (outGenHilbBias) outGenHilbBias.textContent = `${curGenHilbBias}%`;

      updateVisibilityOfPatternParams(card, layer.pattern);
      const spRange = getStyleRange(layer.pattern);
      if (layer.spacing > spRange.max) {
        layer.spacing = spRange.max;
        spacingEl.value = String(spRange.max);
        outSpacing.textContent = `${spRange.max.toFixed(2)} mm`;
      } else if (layer.spacing < spRange.min) {
        layer.spacing = spRange.min;
        spacingEl.value = String(spRange.min);
        outSpacing.textContent = `${spRange.min.toFixed(2)} mm`;
      }

      if (btnFold) {
        btnFold.addEventListener("click", () => {
          layer.folded = !layer.folded;
          card.classList.toggle("folded", layer.folded);
        });
      }
      btnEye.addEventListener("click", () => {
        if (state.soloLayerId !== null) state.soloLayerId = null;
        layer.enabled = !layer.enabled;
        rebuildLayerUI();
        scheduleProcess(false);
      });
      btnSolo.addEventListener("click", () => {
        state.soloLayerId = state.soloLayerId === layer.id ? null : layer.id;
        rebuildLayerUI();
        scheduleProcess(false);
      });
      if (btnChaosLayer) {
        btnChaosLayer.addEventListener("click", () => {
          layer.applyChaos = layer.applyChaos === false ? true : false;
          updateLayerChaosBtnVisual(btnChaosLayer, layer);
          scheduleProcess(false);
        });
      }
      colorEl.addEventListener("input", () => {
        layer.color = colorEl.value;
        if (layer.channel === "ink1") { inkColor1El.value = layer.color; scheduleProcess(true); }
        else if (layer.channel === "ink2") { inkColor2El.value = layer.color; scheduleProcess(true); }
        else if (layer.channel === "ink3") { inkColor3El.value = layer.color; scheduleProcess(true); }
        else { drawHistogram(); renderPreviewCanvas(); }
      });
      nameEl.addEventListener("input", () => { layer.name = nameEl.value; });
      zoneEl.addEventListener("change", () => { layer.zone = zoneEl.value; delete layer.excludeZones; scheduleProcess(false); });
      patternEl.addEventListener("change", () => {
        layer.pattern = patternEl.value;
        updateVisibilityOfPatternParams(card, layer.pattern);
        const spR = getStyleRange(layer.pattern);
        if (layer.spacing > spR.max || layer.spacing < spR.min) {
          layer.spacing = Math.max(spR.min, Math.min(spR.max, layer.spacing));
          spacingEl.value = String(layer.spacing);
          outSpacing.textContent = `${layer.spacing.toFixed(2)} mm`;
        }
        scheduleProcess(false);
      });
      channelEl.addEventListener("change", () => {
        layer.channel = channelEl.value;
        if (layer.channel === "ink1") layer.color = inkColor1El.value;
        else if (layer.channel === "ink2") layer.color = inkColor2El.value;
        else if (layer.channel === "ink3") layer.color = inkColor3El.value;
        syncTricolorBoxVisibility();
        scheduleProcess(false);
      });
      passesEl.addEventListener("change", () => { layer.passes = parseInt(passesEl.value, 10) || 1; scheduleProcess(false); });
      minEl.addEventListener("input", () => {
        layer.minThresh = parseInt(minEl.value, 10);
        if (layer.minThresh >= layer.maxThresh) { layer.maxThresh = Math.min(100, layer.minThresh + 5); maxEl.value = layer.maxThresh; outMax.textContent = `${layer.maxThresh}%`; }
        outMin.textContent = `${layer.minThresh}%`;
        drawHistogram();
        scheduleProcess(false);
      });
      maxEl.addEventListener("input", () => {
        layer.maxThresh = parseInt(maxEl.value, 10);
        if (layer.maxThresh <= layer.minThresh) { layer.minThresh = Math.max(3, layer.maxThresh - 5); minEl.value = layer.minThresh; outMin.textContent = `${layer.minThresh}%`; }
        outMax.textContent = `${layer.maxThresh}%`;
        scheduleProcess(false);
      });
      spacingEl.addEventListener("input", () => { layer.spacing = parseFloat(spacingEl.value); outSpacing.textContent = `${layer.spacing.toFixed(2)} mm`; scheduleProcess(false); });
      angleEl.addEventListener("input", () => { layer.angle = parseInt(angleEl.value, 10); outAngle.textContent = `${layer.angle}°`; scheduleProcess(false); });
      ringsEl.addEventListener("input", () => { layer.maxRings = parseInt(ringsEl.value, 10); outRings.textContent = String(layer.maxRings); scheduleProcess(false); });
      cxEl.addEventListener("input", () => { layer.cx = parseInt(cxEl.value, 10); outCx.textContent = `${layer.cx}%`; scheduleProcess(false); });
      cyEl.addEventListener("input", () => { layer.cy = parseInt(cyEl.value, 10); outCy.textContent = `${layer.cy}%`; scheduleProcess(false); });
      btnPickCenter.addEventListener("click", () => {
        if (state.pickingCenterLayerId === layer.id) cancelPickCenter();
        else { state.pickingCenterLayerId = layer.id; canvasStage.classList.add("picking-center"); pickCenterBanner.hidden = false; rebuildLayerUI(); }
      });
      ampEl.addEventListener("input", () => { layer.amp = parseFloat(ampEl.value); outAmp.textContent = `${layer.amp.toFixed(1)} mm`; scheduleProcess(false); });
      freqEl.addEventListener("input", () => { layer.freq = parseFloat(freqEl.value); outFreq.textContent = `${layer.freq.toFixed(2)}`; scheduleProcess(false); });
      flowLenEl.addEventListener("input", () => { layer.flowLen = parseInt(flowLenEl.value, 10); outFlowLen.textContent = `${layer.flowLen} mm`; scheduleProcess(false); });
      if (dotModeEl) dotModeEl.addEventListener("change", () => { layer.dotMode = dotModeEl.value; scheduleProcess(false); });
      if (dotNoBleedEl) dotNoBleedEl.addEventListener("change", () => { layer.dotNoBleed = dotNoBleedEl.checked; scheduleProcess(false); });
      if (dotTipEl) dotTipEl.addEventListener("change", () => {
        layer.dotTip = dotTipEl.value;
        updateVisibilityOfPatternParams(card, layer.pattern);
        scheduleProcess(false);
      });
      if (dotSizeEl) dotSizeEl.addEventListener("input", () => {
        layer.dotSize = parseFloat(dotSizeEl.value) || 0.32;
        if (outDotSize) outDotSize.textContent = `${layer.dotSize.toFixed(2)} mm`;
        scheduleProcess(false);
      });
      if (dotJitterEl) dotJitterEl.addEventListener("input", () => {
        layer.dotJitter = parseFloat(dotJitterEl.value) || 0;
        if (outDotJitter) outDotJitter.textContent = `${layer.dotJitter.toFixed(3)} mm`;
        scheduleProcess(false);
      });
      if (dotRotJitterEl) dotRotJitterEl.addEventListener("input", () => {
        layer.dotRotJitter = parseInt(dotRotJitterEl.value, 10) || 0;
        if (outDotRotJitter) outDotRotJitter.textContent = `${layer.dotRotJitter}°`;
        scheduleProcess(false);
      });
      if (dotToneScaleEl) dotToneScaleEl.addEventListener("change", () => {
        layer.dotToneScale = dotToneScaleEl.checked;
        scheduleProcess(false);
      });
      if (genHiloModeEl) genHiloModeEl.addEventListener("change", () => {
        layer.genHiloMode = genHiloModeEl.value;
        updateVisibilityOfPatternParams(card, layer.pattern);
        scheduleProcess(false);
      });
      if (genUnlimitedEl) genUnlimitedEl.addEventListener("change", () => {
        layer.genUnlimited = genUnlimitedEl.checked;
        updateVisibilityOfPatternParams(card, layer.pattern);
        scheduleProcess(false);
      });
      if (genFrameEl) genFrameEl.addEventListener("change", () => { layer.genFrame = genFrameEl.value; scheduleProcess(false); });
      if (genMaxLenEl) genMaxLenEl.addEventListener("input", () => {
        layer.genMaxLen = parseInt(genMaxLenEl.value, 10) || 26;
        if (outGenMaxLen) outGenMaxLen.textContent = `${layer.genMaxLen} mm`;
        scheduleProcess(false);
      });
      if (genNailsEl) genNailsEl.addEventListener("input", () => {
        layer.genNails = parseInt(genNailsEl.value, 10) || 220;
        if (outGenNails) outGenNails.textContent = String(layer.genNails);
        scheduleProcess(false);
      });
      if (genLinesEl) genLinesEl.addEventListener("input", () => {
        layer.genLines = parseInt(genLinesEl.value, 10) || 1800;
        if (outGenLines) outGenLines.textContent = String(layer.genLines);
        scheduleProcess(false);
      });
      if (genFadeEl) genFadeEl.addEventListener("input", () => {
        layer.genFade = parseFloat(genFadeEl.value) || 0.16;
        if (outGenFade) outGenFade.textContent = layer.genFade.toFixed(2);
        scheduleProcess(false);
      });
      if (genSubModeEl) genSubModeEl.addEventListener("change", () => { layer.genSubMode = genSubModeEl.value; scheduleProcess(false); });
      if (genDepthEl) genDepthEl.addEventListener("input", () => {
        layer.genDepth = Math.max(7, Math.min(10, parseInt(genDepthEl.value, 10) || 9));
        if (outGenDepth) outGenDepth.textContent = formatHilbertOrder(layer.genDepth);
        scheduleProcess(false);
      });
      if (genHilbBiasEl) genHilbBiasEl.addEventListener("input", () => {
        layer.genHilbBias = Math.max(25, Math.min(100, parseInt(genHilbBiasEl.value, 10) || 65));
        if (outGenHilbBias) outGenHilbBias.textContent = `${layer.genHilbBias}%`;
        scheduleProcess(false);
      });

      card.querySelector(".btn-dl-single").addEventListener("click", () => exportSingleLayer(layer));
      card.querySelector(".btn-dup").addEventListener("click", () => addLayer(layer));
      card.querySelector(".btn-del").addEventListener("click", () => {
        if (state.layers.length <= 1) return;
        if (state.soloLayerId === layer.id) state.soloLayerId = null;
        state.layers = state.layers.filter((l) => l.id !== layer.id);
        state.cache.delete(layer.id);
        rebuildLayerUI();
        scheduleProcess(false);
      });

      layersList.appendChild(frag);
    }
    drawHistogram();
  }

  function cancelPickCenter() {
    state.pickingCenterLayerId = null;
    canvasStage.classList.remove("picking-center");
    pickCenterBanner.hidden = true;
    rebuildLayerUI();
  }

  function getGlobalOpts() {
    return {
      widthMm: Math.max(10, parseFloat(widthMmEl.value) || 150),
      heightMm: Math.max(10, parseFloat(heightMmEl.value) || 225),
      keepAspect: keepAspectEl.checked,
      bilateral: parseInt(bilateralEl.value, 10) || 0,
      clahe: parseInt(claheEl.value, 10) || 0,
      whitePoint: parseInt(whitePointEl.value, 10) || 95,
      blackPoint: parseInt(blackPointEl.value, 10) || 5,
      contrast: parseInt(contrastEl.value, 10) || 0,
      gamma: parseFloat(gammaEl.value) || 1.0,
      sharpen: parseInt(sharpenEl.value, 10) || 0,
      blur: parseInt(blurEl.value, 10) || 0,
      cropMargin: parseInt(cropMarginEl.value, 10) || 0,
      invert: invertEl.checked,
      mirrorX: state.viewMirrored,
      zonePaintBuffer: state.zonePaintBuffer,
      zoneToneAdjustments: state.zoneToneAdjustments,
      zoneLut: state.zoneLut || null,
      tricolorInks: [inkColor1El.value, inkColor2El.value, inkColor3El.value],
      wholeStroke: wholeStrokeModeEl.checked,
      rdpTolerance: parseFloat(rdpToleranceEl.value) || 0,
      includeRegBorder: regBorderEl.checked,
      optimize: optimizeEl.checked,
    };
  }

  let needsFieldRecompute = true;
  let currentJobId = 0;

  function scheduleZoneUpdate() {
    if (!state.image) return;
    if (state.imageFields && state.imageFields.updateWorkshopState) {
      state.imageFields.updateWorkshopState(state.zonePaintBuffer, state.zoneToneAdjustments, state.viewMirrored);
      state.zoneVersion++;
      drawHistogram();
      scheduleProcess(false);
    } else {
      scheduleProcess(true);
    }
  }

  function scheduleProcess(recomputeField) {
    if (recomputeField) needsFieldRecompute = true;
    if (!state.image) return;
    if (state.renderTimer) clearTimeout(state.renderTimer);
    state.renderTimer = setTimeout(runIncrementalPipeline, 130);
  }

  let turboHintDismissed = false;
  function syncTurboBanners() {
    const activeBanner = $("turboActiveBanner");
    const hintBanner = $("turboHintBanner");
    if (activeBanner) activeBanner.hidden = !turboModeEl.checked;
    if (turboModeEl.checked && hintBanner) hintBanner.hidden = true;
  }

  function runIncrementalPipeline() {
    if (!state.image) return;
    const jobId = ++currentJobId;
    const tStart = performance.now();
    const opts = getGlobalOpts();
    const isDraft = turboModeEl.checked;
    const dirtyBeforeField = needsFieldRecompute || !state.imageFields;
    const toCompute = [];

    if (dirtyBeforeField) {
      busyText.textContent = "Aplicando Bilateral, CLAHE y zonas…";
      busyOverlay.hidden = false;
    }

    setTimeout(() => {
      if (jobId !== currentJobId) return;
      if (needsFieldRecompute || !state.imageFields) {
        state.imageFields = VectorEngine.computeImageFields(state.image, opts);
        if (!state.zonePaintBuffer) {
          state.zonePaintBuffer = ZonePaint.createMaskBuffer(state.imageFields.w, state.imageFields.h);
        } else {
          state.zonePaintBuffer = ZonePaint.resizeMaskBuffer(state.zonePaintBuffer, state.imageFields.w, state.imageFields.h);
        }
        state.fieldVersion++;
        needsFieldRecompute = false;
        drawHistogram();
        redrawZoneOverlay();
      }
      for (const layer of state.layers) {
        if (!isLayerVisible(layer)) continue;
        const hash = computeLayerHash(layer);
        const chaosHash = computeChaosHash(layer);
        const cached = state.cache.get(layer.id);
        if (!cached || cached.hash !== hash || !cached.rawResult) {
          toCompute.push({ layer, hash, chaosHash, chaosOnly: false });
        } else if (cached.chaosHash !== chaosHash) {
          toCompute.push({ layer, hash, chaosHash, chaosOnly: true, rawResult: cached.rawResult });
        }
      }
      if (toCompute.length === 0) {
        busyOverlay.hidden = true;
        refreshStatsAndCanvas();
        return;
      }
      const anyHeavy = toCompute.some((t) => !t.chaosOnly);
      if (anyHeavy) busyOverlay.hidden = false;
      let idx = 0;
      function processNextLayer() {
        if (jobId !== currentJobId) return;
        if (idx >= toCompute.length) {
          busyOverlay.hidden = true;
          refreshStatsAndCanvas();
          const elapsedMs = performance.now() - tStart;
          if (anyHeavy && !isDraft && elapsedMs >= 2000 && !turboHintDismissed) {
            const secs = (elapsedMs / 1000).toFixed(1).replace(".", ",");
            if ($("turboHintText")) {
              $("turboHintText").textContent = `⚡ Tardó ${secs} s en calcular. Habilita el modo Turbo para ir más rápido y quítalo al final para ver la imagen real generada.`;
            }
            if ($("turboHintBanner")) $("turboHintBanner").hidden = false;
          }
          return;
        }
        const job = toCompute[idx];
        const { layer, hash, chaosHash } = job;
        let rawRes = job.rawResult;
        if (!job.chaosOnly) {
          busyText.textContent = `Calculando ${layer.name} (${idx + 1}/${toCompute.length})…`;
          rawRes = VectorEngine.generateLayerResult(state.imageFields, layer, false, {
            draft: isDraft,
            rdpTolerance: opts.rdpTolerance,
            wholeStroke: opts.wholeStroke,
          });
        }
        const finalRes = applyChaosToResult(rawRes, layer, opts);
        state.cache.set(layer.id, { hash, chaosHash, rawResult: rawRes, result: finalRes, bmp: null, bmpKey: null });
        idx++;
        if (job.chaosOnly) processNextLayer();
        else setTimeout(processNextLayer, 0);
      }
      processNextLayer();
    }, 0);
  }

  function refreshStatsAndCanvas() {
    let totalPaths = 0, totalNodes = 0, totalLen = 0, totalBytes = 0, activeCount = 0;
    for (const layer of state.layers) {
      const card = layersList.querySelector(`.layer-card[data-id="${layer.id}"]`);
      const metaStats = card ? card.querySelector(".meta-stats") : null;
      const metaRpi = card ? card.querySelector(".meta-rpi") : null;
      if (!isLayerVisible(layer)) {
        if (metaStats) metaStats.textContent = "Oculta";
        if (metaRpi) { metaRpi.textContent = "—"; metaRpi.className = "meta-rpi"; }
        continue;
      }
      const cached = state.cache.get(layer.id);
      if (!cached) continue;
      const res = cached.result;
      activeCount++;
      totalPaths += res.pathCount;
      totalNodes += res.nodes;
      totalLen += res.lengthMm;
      totalBytes += res.estBytes;

      const kb = res.estBytes / 1024;
      if (metaStats) metaStats.textContent = `${res.pathCount.toLocaleString("es-ES")} trazos · ${kb.toFixed(1)} KB`;
      if (metaRpi) {
        if (kb <= 120) { metaRpi.textContent = "RPi3 Óptimo"; metaRpi.className = "meta-rpi ok"; }
        else if (kb <= 260) { metaRpi.textContent = "RPi3 Medio"; metaRpi.className = "meta-rpi warn"; }
        else { metaRpi.textContent = "Pesada (exporta suelta)"; metaRpi.className = "meta-rpi danger"; }
      }
    }

    $("statPaths").textContent = totalPaths.toLocaleString("es-ES");
    $("statNodes").textContent = totalNodes.toLocaleString("es-ES");
    const totalKb = totalBytes / 1024;
    $("statSize").textContent = `${totalKb.toFixed(1)} KB`;
    updateHudCanvasAndPlate(activeCount);

    if (totalKb <= 160) { rpiDot.className = "dot dot-ok"; rpiStatusText.textContent = "RPi3 fluido"; }
    else if (totalKb <= 360) { rpiDot.className = "dot dot-warn"; rpiStatusText.textContent = "Mejor ZIP"; }
    else { rpiDot.className = "dot dot-danger"; rpiStatusText.textContent = "Usa ZIP sueltos"; }

    btnExportMaster.disabled = activeCount === 0;
    btnExportZip.disabled = activeCount === 0;
    drawHistogram();
    renderPreviewCanvas();
  }

  function drawHistogram() {
    const ctx = histCanvas.getContext("2d");
    const W = histCanvas.width, H = histCanvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#101115";
    ctx.fillRect(0, 0, W, H);

    if (state.imageFields && state.imageFields.histogram) {
      const hist = state.imageFields.histogram;
      let maxVal = 1;
      for (let i = 1; i < 64; i++) if (hist[i] > maxVal) maxVal = hist[i];
      const barW = W / 64;
      for (let i = 0; i < 64; i++) {
        const bh = Math.round(Math.min(1, hist[i] / maxVal) * (H - 6));
        const shade = Math.round(215 - (i / 63) * 145);
        ctx.fillStyle = `rgb(${shade},${shade},${shade + 6})`;
        ctx.fillRect(i * barW, H - bh, Math.max(1, barW - 0.6), bh);
      }
    }
    for (const layer of state.layers) {
      if (!isLayerVisible(layer)) continue;
      const x = (layer.minThresh / 100) * W;
      ctx.strokeStyle = isVeryDark(layer.color) ? "#ea8948" : layer.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
  }

  let panRafId = 0;
  function applyPanTransform() {
    if (panRafId) return;
    panRafId = requestAnimationFrame(() => {
      panRafId = 0;
      previewWrapper.style.transform = `translate3d(${state.panX}px, ${state.panY}px, 0) scale(${state.zoom})`;
    });
  }

  let lastRenderedLodTier = -1;
  function getZoomLodSpec() {
    if (turboModeEl.checked) return { tier: 0, scale: 1.25, maxPx: 1000 };
    if (state.zoom <= 1.8) return { tier: 1, scale: 1.85, maxPx: 1350 };
    if (state.zoom <= 4.0) return { tier: 2, scale: 2.8, maxPx: 2000 };
    return { tier: 3, scale: 4.2, maxPx: 2800 };
  }

  // Crisp Zoom-Aware Vector Layer Bitmap Cache (re-rasterizes razor-sharp lines up to 3200px when zooming!)
  function getLayerCanvas(entry, layer, W, H, bufW, bufH, isPrintSim, paperLight) {
    const strokeColor = !isPrintSim && !paperLight && isVeryDark(layer.color) ? "#e8eaef" : layer.color;
    const key = `${bufW}x${bufH}|${strokeColor}|${isPrintSim ? 1 : 0}|${layer.passes}`;
    if (entry.bmp && entry.bmpKey === key) return entry.bmp;

    const c = document.createElement("canvas");
    c.width = bufW;
    c.height = bufH;
    const ctx = c.getContext("2d");
    const sx = bufW / W, sy = bufH / H;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = strokeColor;
    const baseMm = isPrintSim ? 0.21 : (layer.pattern === "contours" || layer.pattern === "edges" || layer.pattern === "ink_ridges") ? 0.16 : 0.14;
    ctx.lineWidth = Math.max(0.7, baseMm * sx);
    ctx.globalAlpha = isPrintSim ? (layer.passes > 1 ? 0.94 : 0.88) : layer.passes > 1 ? 0.92 : 0.88;

    // Batch strokes in chunks of 15,000 so Chromium/Skia NEVER overflows its GPU path buffer (>900k strokes)!
    const pls = entry.result.polylines;
    const BATCH = 15000;
    for (let start = 0; start < pls.length; start += BATCH) {
      const end = Math.min(pls.length, start + BATCH);
      ctx.beginPath();
      for (let i = start; i < end; i++) {
        const pl = pls[i];
        ctx.moveTo(pl[0][0] * sx, pl[0][1] * sy);
        for (let j = 1; j < pl.length; j++) ctx.lineTo(pl[j][0] * sx, pl[j][1] * sy);
      }
      ctx.stroke();
    }
    entry.bmp = c;
    entry.bmpKey = key;
    return c;
  }

  function renderPreviewCanvas() {
    if (!state.imageFields) return;
    const opts = getGlobalOpts();
    const W = opts.widthMm, H = opts.heightMm;

    const stageW = canvasStage ? canvasStage.clientWidth : 0;
    const stageH = canvasStage ? canvasStage.clientHeight : 0;
    const maxCssW = stageW > 60 ? Math.min(540, stageW - 24) : 540;
    const maxCssH = stageH > 80 ? Math.min(640, stageH - 56) : 640;
    const basePxPerMm = Math.min(maxCssW / W, maxCssH / H);
    const cssW = Math.round(W * basePxPerMm);
    const cssH = Math.round(H * basePxPerMm);

    // V7 LOD DISCRETO: solo 3 niveles de resolución HD (+ 1 en Turbo) para que zoom y pan vayan a 60 FPS sin re-rasterizar en cada paso
    const lod = getZoomLodSpec();
    lastRenderedLodTier = lod.tier;
    const hiResScale = Math.min(lod.scale, lod.maxPx / Math.max(cssW, cssH, 1));
    const bufW = Math.max(1, Math.round(cssW * hiResScale));
    const bufH = Math.max(1, Math.round(cssH * hiResScale));

    if (previewCanvas.width !== bufW || previewCanvas.height !== bufH) {
      previewCanvas.width = bufW;
      previewCanvas.height = bufH;
    }
    previewCanvas.style.width = `${cssW}px`;
    previewCanvas.style.height = `${cssH}px`;

    const ctx = previewCanvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const isPrintSim = state.viewMode === "print";
    const paperLight = paperBgEl.checked;
    ctx.fillStyle = isPrintSim ? "#f2ede2" : paperLight ? "#f5f2ea" : "#15171c";
    ctx.fillRect(0, 0, bufW, bufH);

    if (isPrintSim) {
      const grad = ctx.createRadialGradient(bufW * 0.5, bufH * 0.48, bufW * 0.1, bufW * 0.5, bufH * 0.5, bufH * 0.72);
      grad.addColorStop(0, "rgba(255,253,248,0.45)");
      grad.addColorStop(1, "rgba(185,172,152,0.16)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, bufW, bufH);
    }

    const drawVectorLayers = () => {
      const useMultiply = inkMultiplyModeEl.checked && (isPrintSim || paperLight);
      ctx.save();
      if (useMultiply) ctx.globalCompositeOperation = "multiply";
      for (const layer of state.layers) {
        if (!isLayerVisible(layer)) continue;
        const entry = state.cache.get(layer.id);
        if (!entry || !entry.result.polylines.length) continue;
        ctx.drawImage(getLayerCanvas(entry, layer, W, H, bufW, bufH, isPrintSim, paperLight), 0, 0);
      }
      ctx.restore();
    };

    if (state.viewMode === "original") {
      ctx.drawImage(state.imageFields.colorPreviewCanvas || state.imageFields.previewCanvas, 0, 0, bufW, bufH);
    } else if (state.viewMode === "original_bw") {
      ctx.drawImage(state.imageFields.previewCanvas, 0, 0, bufW, bufH);
    } else if (state.viewMode === "zones") {
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.drawImage(state.imageFields.previewCanvas, 0, 0, bufW, bufH);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawVectorLayers();
      ctx.restore();
    } else if (state.viewMode === "overlay") {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.drawImage(state.imageFields.previewCanvas, 0, 0, bufW, bufH);
      ctx.restore();
      drawVectorLayers();
    } else if (state.viewMode === "split") {
      const splitX = (parseInt(splitPosEl.value, 10) / 100) * bufW;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, splitX, bufH); ctx.clip();
      ctx.drawImage(state.imageFields.previewCanvas, 0, 0, bufW, bufH);
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.rect(splitX, 0, bufW - splitX, bufH); ctx.clip();
      drawVectorLayers();
      ctx.restore();
      ctx.strokeStyle = "#d97736";
      ctx.lineWidth = Math.max(2, hiResScale * 1.5);
      ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, bufH); ctx.stroke();

      // Interactive split curtain handle (◀ ▶) centered on the divider
      const hr = Math.max(12, hiResScale * 10);
      const hy = bufH * 0.5;
      ctx.fillStyle = "#d97736";
      ctx.beginPath(); ctx.arc(splitX, hy, hr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1.5, hiResScale * 1.1);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(splitX - hr * 0.45, hy);
      ctx.lineTo(splitX - hr * 0.14, hy - hr * 0.28);
      ctx.lineTo(splitX - hr * 0.14, hy + hr * 0.28);
      ctx.closePath();
      ctx.moveTo(splitX + hr * 0.45, hy);
      ctx.lineTo(splitX + hr * 0.14, hy - hr * 0.28);
      ctx.lineTo(splitX + hr * 0.14, hy + hr * 0.28);
      ctx.closePath();
      ctx.fill();
    } else {
      drawVectorLayers();
    }

    if (state.pickingCenterLayerId !== null) {
      const target = state.layers.find((l) => l.id === state.pickingCenterLayerId);
      if (target) {
        const cx = (target.cx / 100) * bufW, cy = (target.cy / 100) * bufH;
        ctx.strokeStyle = "#d97736";
        ctx.lineWidth = 2 * hiResScale;
        ctx.beginPath();
        ctx.arc(cx, cy, 8 * hiResScale, 0, Math.PI * 2);
        ctx.moveTo(cx - 14 * hiResScale, cy); ctx.lineTo(cx + 14 * hiResScale, cy);
        ctx.moveTo(cx, cy - 14 * hiResScale); ctx.lineTo(cx, cy + 14 * hiResScale);
        ctx.stroke();
      }
    }

    if (opts.includeRegBorder) {
      ctx.strokeStyle = isPrintSim ? "rgba(130,122,110,0.45)" : "#ff00ff";
      ctx.lineWidth = Math.max(1.5, hiResScale);
      ctx.strokeRect(1, 1, bufW - 2, bufH - 2);
    }

    emptyState.hidden = true;
    previewWrapper.hidden = false;
    canvasStage.classList.add("has-image");
    redrawZoneOverlay();
    applyPanTransform();
  }

  function scheduleZoomHdRedraw() {
    if (!state.imageFields) return;
    if (getZoomLodSpec().tier === lastRenderedLodTier) return;
    if (state.zoomRedrawTimer) clearTimeout(state.zoomRedrawTimer);
    state.zoomRedrawTimer = setTimeout(() => renderPreviewCanvas(), 280);
  }

  function isVeryDark(hex) {
    const h = hex.replace("#", "");
    const r = parseInt(h.slice(0, 2), 16) || 0;
    const g = parseInt(h.slice(2, 4), 16) || 0;
    const b = parseInt(h.slice(4, 6), 16) || 0;
    return 0.299 * r + 0.587 * g + 0.114 * b < 75;
  }

  // --- EXPORT HELPERS ---
  function shouldFlipOnExport() { return autoMirrorExportEl.checked && !state.viewMirrored; }
  function exportIsMirroredFinal() { return autoMirrorExportEl.checked || state.viewMirrored; }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function getFullHdResultForExport(layer, opts) {
    const cached = state.cache.get(layer.id);
    const chaosHash = computeChaosHash(layer);
    if (cached && cached.chaosHash === chaosHash && !cached.result.draft && cached.result.optimized === !!opts.optimize) {
      return cached.result;
    }
    const rawRes = VectorEngine.generateLayerResult(state.imageFields, layer, !!opts.optimize, {
      draft: false,
      rdpTolerance: opts.rdpTolerance,
      wholeStroke: opts.wholeStroke,
    });
    return applyChaosToResult(rawRes, layer, opts);
  }

  function exportSingleLayer(layer) {
    if (!state.imageFields) return;
    const opts = getGlobalOpts();
    const res = getFullHdResultForExport(layer, opts);
    const flip = shouldFlipOnExport();
    const tag = exportIsMirroredFinal() ? "_ESPEJADO" : "";
    const svg = VectorEngine.buildSingleLayerSVG(layer, res, opts.widthMm, opts.heightMm, opts.includeRegBorder, flip);
    triggerDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${VectorEngine.sanitizeFilename(state.fileName)}_${VectorEngine.sanitizeFilename(layer.name)}${tag}.svg`);
  }

  function exportMasterSVG() {
    if (!state.imageFields) return;
    const opts = getGlobalOpts();
    const flip = shouldFlipOnExport();
    const tag = exportIsMirroredFinal() ? "_ESPEJADO_TORCULO" : "";
    const activeLayers = state.layers.filter((l) => isLayerVisible(l));
    if (!activeLayers.length) return;
    busyText.textContent = "Generando SVG Maestro HD + RDP optimizado…";
    busyOverlay.hidden = false;
    setTimeout(() => {
      try {
        const activePairs = activeLayers.map((l) => ({ layer: l, result: getFullHdResultForExport(l, opts) }));
        const svg = VectorEngine.buildMasterSVG(activePairs, opts.widthMm, opts.heightMm, opts.includeRegBorder, flip);
        triggerDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${VectorEngine.sanitizeFilename(state.fileName)}_V4_Maestro_${activePairs.length}capas_${opts.widthMm}x${opts.heightMm}mm${tag}.svg`);
      } finally { busyOverlay.hidden = true; }
    }, 20);
  }

  function exportAllZip() {
    if (!state.imageFields) return;
    const opts = getGlobalOpts();
    const flip = shouldFlipOnExport();
    const tag = exportIsMirroredFinal() ? "_ESPEJADO" : "";
    const activeLayers = state.layers.filter((l) => isLayerVisible(l));
    if (!activeLayers.length) return;
    busyText.textContent = "Empaquetando ZIP de SVGs individuales para RPi3…";
    busyOverlay.hidden = false;
    setTimeout(() => {
      try {
        const base = VectorEngine.sanitizeFilename(state.fileName);
        const files = activeLayers.map((layer, idx) => {
          const res = getFullHdResultForExport(layer, opts);
          const svg = VectorEngine.buildSingleLayerSVG(layer, res, opts.widthMm, opts.heightMm, opts.includeRegBorder, flip);
          return { name: `${base}_BuriLaser_P${String(idx + 1).padStart(2, "0")}_${VectorEngine.sanitizeFilename(layer.name)}${tag}.svg`, content: svg };
        });
        const zipBlob = VectorEngine.buildZipBlob(files);
        triggerDownload(zipBlob, `${base}_BuriLaser_${files.length}SVGs${tag}.zip`);
      } finally { busyOverlay.hidden = true; }
    }, 20);
  }

  // --- RECETAS .JSON ---
  function saveRecipeJson() {
    const recipe = {
      app: "BuriLáser",
      site: "https://grabadolaser.uma.es",
      savedAt: new Date().toISOString(),
      autoMirrorExport: autoMirrorExportEl.checked,
      chaos: { ...state.chaos },
      global: getGlobalOpts(),
      layers: state.layers.map(({ id, ...rest }) => rest),
    };
    delete recipe.global.zonePaintBuffer;
    const blob = new Blob([JSON.stringify(recipe, null, 2)], { type: "application/json" });
    triggerDownload(blob, `${VectorEngine.sanitizeFilename(state.fileName)}_BuriLaser_receta.json`);
  }

  function loadRecipeJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        if (data.global) {
          if (data.global.widthMm) widthMmEl.value = data.global.widthMm;
          if (data.global.heightMm) heightMmEl.value = data.global.heightMm;
          if (data.global.bilateral != null) { bilateralEl.value = data.global.bilateral; $("valBilateral").textContent = data.global.bilateral; }
          if (data.global.clahe != null) { claheEl.value = data.global.clahe; $("valClahe").textContent = data.global.clahe; }
          if (data.global.whitePoint != null) { whitePointEl.value = data.global.whitePoint; $("valWhitePt").textContent = `${data.global.whitePoint}%`; }
          if (data.global.blackPoint != null) { blackPointEl.value = data.global.blackPoint; $("valBlackPt").textContent = `${data.global.blackPoint}%`; }
          if (data.global.contrast != null) { contrastEl.value = data.global.contrast; $("valContrast").textContent = data.global.contrast; }
          if (data.global.gamma != null) { gammaEl.value = data.global.gamma; $("valGamma").textContent = Number(data.global.gamma).toFixed(2); }
          if (data.global.sharpen != null) { sharpenEl.value = data.global.sharpen; $("valSharpen").textContent = data.global.sharpen; }
          if (data.global.blur != null) { blurEl.value = data.global.blur; $("valBlur").textContent = data.global.blur; }
          if (data.global.cropMargin != null) { cropMarginEl.value = data.global.cropMargin; $("valCrop").textContent = `${data.global.cropMargin}%`; }
          if (data.global.invert != null) invertEl.checked = !!data.global.invert;
          if (data.global.rdpTolerance != null) { rdpToleranceEl.value = data.global.rdpTolerance; $("valRdp").textContent = `${Number(data.global.rdpTolerance).toFixed(3)} mm`; }
        }
        if (typeof data.autoMirrorExport === "boolean") autoMirrorExportEl.checked = data.autoMirrorExport;
        if (data.chaos && typeof data.chaos === "object") {
          Object.assign(state.chaos, data.chaos);
          syncChaosUI();
        }
        if (Array.isArray(data.layers) && data.layers.length > 0) {
          state.soloLayerId = null;
          state.layers = data.layers.map((l) => ({ ...makeLayer(l), id: state.nextId++ }));
          state.cache.clear();
          rebuildLayerUI();
          scheduleProcess(true);
        }
      } catch (e) { alert("No se pudo leer el archivo JSON de receta."); }
    };
    reader.readAsText(file);
  }

  // --- IMAGE LOADING (JPG / PNG / SVG / CTRL+V) ---
  function syncZoneWorkshopSliders() {
    const zId = parseInt(activeZoneTargetEl.value, 10) || 1;
    const adj = state.zoneToneAdjustments[zId] || { light: 0, contrast: 0 };
    zoneLightAdjEl.value = adj.light;
    $("valZoneLight").textContent = adj.light > 0 ? `+${adj.light}` : String(adj.light);
    zoneContrastAdjEl.value = adj.contrast;
    $("valZoneContrast").textContent = adj.contrast > 0 ? `+${adj.contrast}` : String(adj.contrast);
  }

  // --- CÁLCULO AUTOMÁTICO DE TAMAÑO FÍSICO (máx. A4 proporcional; editable en Avanzado) ---
  function extractImageDpi(buf) {
    try {
      const v = new DataView(buf);
      const len = v.byteLength;
      // PNG: firma 89 50 4E 47 -> buscar chunk pHYs
      if (len > 33 && v.getUint32(0) === 0x89504e47) {
        let off = 8;
        while (off + 12 <= len) {
          const cLen = v.getUint32(off);
          const cType = String.fromCharCode(v.getUint8(off + 4), v.getUint8(off + 5), v.getUint8(off + 6), v.getUint8(off + 7));
          if (cType === "pHYs" && cLen >= 9 && off + 8 + cLen <= len) {
            const ppuX = v.getUint32(off + 8);
            const ppuY = v.getUint32(off + 12);
            const unit = v.getUint8(off + 16);
            if (unit === 1 && ppuX > 0 && ppuY > 0) {
              const dpiX = ppuX * 0.0254;
              const dpiY = ppuY * 0.0254;
              if (dpiX >= 36 && dpiX <= 2400 && dpiY >= 36 && dpiY <= 2400) return { dpiX, dpiY };
            }
            break;
          }
          if (cType === "IDAT" || cType === "IEND") break;
          off += 12 + cLen;
        }
      }
      // JPEG: firma FF D8 -> buscar APP0 JFIF
      if (len > 20 && v.getUint16(0) === 0xffd8) {
        let off = 2;
        while (off + 4 <= len) {
          if (v.getUint8(off) !== 0xff) break;
          const marker = v.getUint8(off + 1);
          if (marker === 0xda || marker === 0xd9) break;
          const segLen = v.getUint16(off + 2);
          if (marker === 0xe0 && segLen >= 14 && off + 16 <= len) {
            const sig = String.fromCharCode(v.getUint8(off + 4), v.getUint8(off + 5), v.getUint8(off + 6), v.getUint8(off + 7));
            if (sig === "JFIF") {
              const units = v.getUint8(off + 11);
              const xDen = v.getUint16(off + 12);
              const yDen = v.getUint16(off + 14);
              const mul = units === 1 ? 1 : units === 2 ? 2.54 : 0;
              if (mul > 0 && xDen > 0 && yDen > 0) {
                const dpiX = xDen * mul;
                const dpiY = yDen * mul;
                if (dpiX >= 36 && dpiX <= 2400 && dpiY >= 36 && dpiY <= 2400) return { dpiX, dpiY };
              }
            }
          }
          if (segLen < 2) break;
          off += 2 + segLen;
        }
      }
    } catch (_e) { /* fallback 96 DPI */ }
    return { dpiX: 96, dpiY: 96 };
  }

  function fitWithinA4Mm(wMm, hMm) {
    const safeW = Math.max(1, Number.isFinite(wMm) ? wMm : 150);
    const safeH = Math.max(1, Number.isFinite(hMm) ? hMm : 225);
    const maxW = safeW > safeH ? 297 : 210;
    const maxH = safeW > safeH ? 210 : 297;
    const scale = (safeW > maxW || safeH > maxH) ? Math.min(maxW / safeW, maxH / safeH) : 1;
    return {
      widthMm: Math.max(10, Math.round(safeW * scale)),
      heightMm: Math.max(10, Math.round(safeH * scale)),
      clamped: scale < 1,
    };
  }

  function updateHudCanvasAndPlate(activeLayerCount) {
    const w = Math.max(10, Math.round(parseFloat(widthMmEl.value) || 150));
    const h = Math.max(10, Math.round(parseFloat(heightMmEl.value) || 225));
    if ($("statCanvasMm")) $("statCanvasMm").textContent = `${w}×${h} mm`;
    if ($("statPlateInfo")) {
      const count = typeof activeLayerCount === "number"
        ? activeLayerCount
        : state.layers.filter((l) => l.enabled && (!state.soloLayerId || l.id === state.soloLayerId)).length;
      const nPlanchas = Math.max(1, count);
      const planchaTxt = nPlanchas === 1 ? "1 plancha" : `${nPlanchas} planchas`;
      const mirrorTxt = exportIsMirroredFinal() ? "Tórculo ⇄" : "Directa";
      $("statPlateInfo").textContent = `${planchaTxt} · ${mirrorTxt}`;
    }
  }

  function syncCanvasSizeReadouts(clampedNote) {
    const w = Math.max(10, Math.round(parseFloat(widthMmEl.value) || 150));
    const h = Math.max(10, Math.round(parseFloat(heightMmEl.value) || 225));
    const suffix = clampedNote ? " (ajustado a A4)" : "";
    const txt = `${w} × ${h} mm${suffix}`;
    if ($("beginnerSizeReadout")) $("beginnerSizeReadout").textContent = txt;
    if ($("intermSizeReadout")) $("intermSizeReadout").textContent = txt;
    updateHudCanvasAndPlate();
  }

  function setNewImage(img, baseName, metaText, physMm) {
    state.image = img;
    state.fileName = baseName;

    // Tamaño del lienzo = tamaño real de la imagen, proporcional si supera un A4 (210×297 / 297×210 mm)
    let rawW, rawH;
    if (physMm && physMm.wMm > 0 && physMm.hMm > 0) {
      rawW = physMm.wMm;
      rawH = physMm.hMm;
    } else {
      const dpiX = (physMm && physMm.dpiX) || 96;
      const dpiY = (physMm && physMm.dpiY) || 96;
      const pxW = img.naturalWidth || img.width || 600;
      const pxH = img.naturalHeight || img.height || 800;
      rawW = (pxW * 25.4) / dpiX;
      rawH = (pxH * 25.4) / dpiY;
    }
    const fitted = fitWithinA4Mm(rawW, rawH);
    widthMmEl.value = fitted.widthMm;
    heightMmEl.value = fitted.heightMm;
    document.querySelectorAll(".chip").forEach((c) => {
      c.classList.toggle("active", Number(c.dataset.w) === fitted.widthMm && Number(c.dataset.h) === fitted.heightMm);
    });
    syncCanvasSizeReadouts(fitted.clamped);

    state.zonePaintBuffer = null;
    state.zoneToneAdjustments = {
      1: { light: 0, contrast: 0 },
      2: { light: 0, contrast: 0 },
      3: { light: 0, contrast: 0 },
    };
    syncZoneWorkshopSliders();
    state.zoneVersion++;
    fileMeta.textContent = `${metaText} · Lienzo ${fitted.widthMm}×${fitted.heightMm} mm${fitted.clamped ? " (máx. A4)" : ""}`;
    updateVarnishButtons();
    setActiveTool(state.activeTool);
    scheduleProcess(true);
  }

  function parseSvgLengthMm(val) {
    if (!val) return null;
    const m = String(val).trim().match(/^([0-9.]+)\s*(mm|cm|in|px)?$/i);
    if (!m) return null;
    const num = parseFloat(m[1]);
    const unit = (m[2] || "").toLowerCase();
    if (!isFinite(num) || num <= 0) return null;
    if (unit === "mm") return num;
    if (unit === "cm") return num * 10;
    if (unit === "in") return num * 25.4;
    if (unit === "px" || unit === "") return (num * 25.4) / 96;
    return null;
  }

  function loadSvgText(rawText, displayName) {
    try {
      const doc = new DOMParser().parseFromString(String(rawText || ""), "image/svg+xml");
      const svgEl = doc.documentElement;
      if (!svgEl || svgEl.nodeName.toLowerCase() !== "svg") { fileMeta.textContent = "Error: SVG no válido."; return; }
      const wMm = parseSvgLengthMm(svgEl.getAttribute("width"));
      const hMm = parseSvgLengthMm(svgEl.getAttribute("height"));
      let vbW = 0, vbH = 0;
      const vbAttr = svgEl.getAttribute("viewBox");
      if (vbAttr) {
        const parts = vbAttr.trim().split(/[\s,]+/).map(Number);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) { vbW = parts[2]; vbH = parts[3]; }
      }
      const effWMm = wMm || (vbW > 0 ? (vbW * 25.4) / 96 : 150);
      const effHMm = hMm || (vbH > 0 ? (vbH * 25.4) / 96 : 225);
      const ratio = effWMm / Math.max(1e-3, effHMm);
      const renderW = 1400;
      const renderH = Math.max(200, Math.min(2400, Math.round(renderW / Math.max(0.2, Math.min(5, ratio)))));
      svgEl.setAttribute("width", `${renderW}px`);
      svgEl.setAttribute("height", `${renderH}px`);
      if (!vbAttr && vbW === 0) svgEl.setAttribute("viewBox", `0 0 ${wMm || renderW} ${hMm || renderH}`);

      const xml = new XMLSerializer().serializeToString(svgEl);
      const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        setNewImage(img, displayName.replace(/\.[^.]+$/, ""), `${displayName} (SVG)`, { wMm: effWMm, hMm: effHMm });
      };
      img.onerror = () => { URL.revokeObjectURL(url); fileMeta.textContent = "Error al rasterizar SVG."; };
      img.src = url;
    } catch (e) { fileMeta.textContent = "Error al leer SVG."; }
  }

  function loadFile(file, fallbackName) {
    if (!file) return;
    const rawName = (file.name && file.name.trim()) ? file.name.trim() : (fallbackName || "captura_portapapeles.png");
    const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(rawName);
    if (isSvg) {
      const r = new FileReader();
      r.onload = (ev) => loadSvgText(ev.target.result, rawName);
      r.readAsText(file);
      return;
    }
    const bufReader = new FileReader();
    bufReader.onload = (ev) => {
      const dpi = extractImageDpi(ev.target.result);
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        setNewImage(img, rawName.replace(/\.[^.]+$/, "") || "captura_portapapeles", `${rawName} (${img.naturalWidth}×${img.naturalHeight} px)`, dpi);
      };
      img.onerror = () => { URL.revokeObjectURL(url); fileMeta.textContent = "Error al cargar imagen."; };
      img.src = url;
    };
    bufReader.readAsArrayBuffer(file);
  }

  function buildSphereDemoDataUrl() {
    const c = document.createElement("canvas");
    c.width = 600; c.height = 800;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ece9e1";
    ctx.fillRect(0, 0, 600, 800);
    const sky = ctx.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, "#d8d5ce"); sky.addColorStop(1, "#f2efe8");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 600, 520);
    const halo = ctx.createRadialGradient(300, 310, 60, 300, 310, 250);
    halo.addColorStop(0, "rgba(181,101,29,0.06)"); halo.addColorStop(0.68, "rgba(181,101,29,0.34)"); halo.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = halo; ctx.fillRect(0, 0, 600, 620);
    ctx.save(); ctx.beginPath(); ctx.arc(300, 310, 185, 0, Math.PI * 2); ctx.clip();
    const grad = ctx.createRadialGradient(230, 230, 16, 300, 310, 205);
    grad.addColorStop(0, "#ffffff"); grad.addColorStop(0.32, "#cccccc"); grad.addColorStop(0.62, "#525252"); grad.addColorStop(0.84, "#121212"); grad.addColorStop(1, "#000000");
    ctx.fillStyle = grad; ctx.fillRect(100, 110, 400, 400); ctx.restore();
    ctx.fillStyle = "#080808"; ctx.font = "bold 54px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("BURILÁSER", 300, 650);
    ctx.fillStyle = "#4f5563"; ctx.font = "25px Georgia, serif";
    ctx.fillText("grabadolaser.uma.es", 300, 705);
    return c.toDataURL("image/png");
  }

  function buildCalibrationChartDataUrl() {
    const c = document.createElement("canvas");
    c.width = 600; c.height = 800;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 600, 800);

    // Outer technical border
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 560, 760);

    // Header
    ctx.fillStyle = "#0a0a0a";
    ctx.font = "bold 26px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("BURILÁSER · CALIBRACIÓN", 300, 64);
    ctx.fillStyle = "#555555";
    ctx.font = "15px sans-serif";
    ctx.fillText("grabadolaser.uma.es  |  Test tonal, resolución, tricromía y tórculo", 300, 88);

    // 1. 10-Step Grayscale Wedge (10% .. 100%)
    ctx.fillStyle = "#111111";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("1. ESCALA TONAL (10% — 100% NEGRO ABSOLUTO)", 38, 124);
    const stepW = 52.4;
    for (let i = 0; i < 10; i++) {
      const pct = (i + 1) * 10;
      const g = Math.round(255 * (1 - pct / 100));
      const x = 38 + i * stepW;
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, 134, stepW - 2, 74);
      ctx.strokeStyle = "#999999";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, 134, stepW - 2, 74);
      ctx.fillStyle = "#222222";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${pct}%`, x + (stepW - 2) * 0.5, 224);
    }

    // 2. Continuous Linear Gradient (0% -> 100%)
    ctx.fillStyle = "#111111";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("2. DEGRADADO CONTINUO (TRANSICIÓN DE BURIL / AGUATINTA)", 38, 256);
    const lGrad = ctx.createLinearGradient(38, 0, 562, 0);
    lGrad.addColorStop(0, "#ffffff");
    lGrad.addColorStop(0.5, "#7f7f7f");
    lGrad.addColorStop(1, "#000000");
    ctx.fillStyle = lGrad;
    ctx.fillRect(38, 266, 524, 58);
    ctx.strokeStyle = "#333333";
    ctx.strokeRect(38, 266, 524, 58);

    // 3. CMY + RGB Color Separation Patches
    ctx.fillStyle = "#111111";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("3. PARCHES DE TRICROMÍA (3 PLANCHAS CMY + MEZCLAS)", 38, 358);
    const swatches = [
      ["CIAN", "#009fd4"],
      ["MAGENTA", "#d61f69"],
      ["AMARILLO", "#e8b900"],
      ["VERDE", "#188f48"],
      ["NARANJA", "#e05a14"],
      ["VIOLETA", "#5c2a8c"],
    ];
    const swW = 87.3;
    swatches.forEach(([lbl, hex], idx) => {
      const x = 38 + idx * swW;
      ctx.fillStyle = hex;
      ctx.fillRect(x, 368, swW - 5, 62);
      ctx.strokeStyle = "#333333";
      ctx.strokeRect(x, 368, swW - 5, 62);
      ctx.fillStyle = "#222222";
      ctx.font = "10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(lbl, x + (swW - 5) * 0.5, 444);
    });

    // 4. Radial Star (Moire test) + Parallel Resolution Bars
    ctx.fillStyle = "#111111";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("4. RESOLUCIÓN DE LÍNEAS Y TEST DE MOIRÉ", 38, 480);

    // Left: parallel lines of increasing thickness
    const widths = [1, 2, 3.5, 5.5, 8, 11];
    widths.forEach((lw, idx) => {
      const y = 502 + idx * 24;
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(38, y);
      ctx.lineTo(295, y);
      ctx.stroke();
    });

    // Right: radial Siemens star
    const scx = 445, scy = 568, sr = 78;
    const spokes = 24;
    for (let k = 0; k < spokes; k++) {
      if (k % 2 !== 0) continue;
      const a0 = (k / spokes) * Math.PI * 2;
      const a1 = ((k + 1) / spokes) * Math.PI * 2;
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.moveTo(scx, scy);
      ctx.arc(scx, scy, sr, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(scx, scy, 12, 0, Math.PI * 2); ctx.fill();

    // 5. Typography & Mirror Check
    ctx.fillStyle = "#000000";
    ctx.font = "bold 30px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("TEXTO AL DERECHO", 300, 704);
    ctx.fillStyle = "#444444";
    ctx.font = "16px Georgia, serif";
    ctx.fillText("Activa «Auto-espejar al exportar» para estampar en tórculo", 300, 738);

    return c.toDataURL("image/png");
  }

  const DEMO_PRESET_MAP = {
    esfera: "negro_absoluto_hd",
    paisaje: "taller_zonas",
    retrato: "talla_modulada",
    bodegon: "policromia_3colores",
    dibujo_tinta: "trazos_reales_estampa",
    arquitectura: "circulos_halo",
    macro_organico: "policromia_3colores",
    escultura: "punteado_laser",
  };

  function loadDemoEntry(entry) {
    const presetKey = entry.preset || DEMO_PRESET_MAP[entry.id] || null;
    const img = new Image();
    img.onload = () => {
      if (presetKey) {
        if (presetSelect) presetSelect.value = presetKey;
        loadPreset(presetKey, true);
        if (entry.id === "macro_organico") {
          for (const l of state.layers) l.pattern = "flow";
          rebuildLayerUI();
        }
      }
      setNewImage(img, entry.fileName, `${entry.title} (${img.naturalWidth}×${img.naturalHeight} px)`);
    };
    img.src = entry.dataUrl;
  }

  function initDemoGalleries() {
    const sphereEntry = {
      id: "esfera",
      title: "Esfera + Texto",
      subtitle: "GRABADO LÁSER",
      tag: "Talla Dulce HD",
      fileName: "prueba_esfera_grabado_laser",
      dataUrl: buildSphereDemoDataUrl(),
    };
    const calibEntry = {
      id: "calibracion",
      title: "Carta Calibración",
      subtitle: "10 tonos, CMY y moiré",
      tag: "Test Técnico",
      fileName: "carta_calibracion_grabado_laser",
      dataUrl: buildCalibrationChartDataUrl(),
    };
    const allDemos = [sphereEntry, calibEntry, ...(Array.isArray(window.DEMO_GALLERY) ? window.DEMO_GALLERY : [])];

    [emptyDemoGrid, panelDemoGrid].forEach((container) => {
      if (!container) return;
      container.innerHTML = "";
      for (const item of allDemos) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "demo-card";
        const thumb = document.createElement("img");
        thumb.src = item.dataUrl;
        thumb.alt = item.title;
        const t = document.createElement("span");
        t.className = "demo-card-title";
        t.textContent = item.title;
        const s = document.createElement("span");
        s.className = "demo-card-sub";
        s.textContent = item.subtitle;
        btn.appendChild(thumb);
        btn.appendChild(t);
        btn.appendChild(s);
        if (item.tag) {
          const tag = document.createElement("span");
          tag.className = "demo-card-tag";
          tag.textContent = item.tag;
          btn.appendChild(tag);
        }
        btn.addEventListener("click", () => loadDemoEntry(item));
        container.appendChild(btn);
      }
    });
  }

  // --- EVENTS ---
  dropZone.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") fileInput.click(); });
  fileInput.addEventListener("change", () => { if (fileInput.files && fileInput.files[0]) loadFile(fileInput.files[0]); });
  dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => { e.preventDefault(); dropZone.classList.remove("dragover"); if (e.dataTransfer.files && e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]); });

  // Global Ctrl+V paste & Ctrl+Z undo for varnish masks
  window.addEventListener("paste", (e) => {
    const cd = e.clipboardData;
    if (!cd) return;
    if (cd.items && cd.items.length) {
      for (const item of cd.items) {
        if (item.type && item.type.startsWith("image/")) {
          const f = item.getAsFile();
          if (f) { e.preventDefault(); loadFile(f, "captura_portapapeles.png"); return; }
        }
      }
    }
    if (cd.files && cd.files.length) {
      const f = cd.files[0];
      if (f && (f.type.startsWith("image/") || /\.svg$/i.test(f.name || ""))) { e.preventDefault(); loadFile(f, "captura_portapapeles.png"); return; }
    }
    const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
    if (activeTag !== "input" && activeTag !== "textarea") {
      const txt = cd.getData("text/plain");
      if (txt && /<svg[\s>]/i.test(txt)) { e.preventDefault(); loadSvgText(txt, "svg_portapapeles.svg"); }
    }
  });

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      if (state.zonePaintBuffer && state.zonePaintBuffer.history.length > 0) {
        e.preventDefault();
        ZonePaint.undo(state.zonePaintBuffer);
        state.zoneVersion++;
        redrawZoneOverlay();
        scheduleZoneUpdate();
      }
    }
    if (e.key === "Escape" && state.pickingCenterLayerId !== null) cancelPickCenter();
  });

  btnMirrorQuick.addEventListener("click", () => {
    state.viewMirrored = !state.viewMirrored;
    btnMirrorQuick.classList.toggle("active", state.viewMirrored);
    mirrorBanner.hidden = !state.viewMirrored;
    updateHudCanvasAndPlate();
    scheduleProcess(true);
  });
  autoMirrorExportEl.addEventListener("change", () => updateHudCanvasAndPlate());

  btnSaveJson.addEventListener("click", saveRecipeJson);
  btnLoadJson.addEventListener("click", () => jsonInput.click());
  jsonInput.addEventListener("change", () => { if (jsonInput.files && jsonInput.files[0]) loadRecipeJson(jsonInput.files[0]); jsonInput.value = ""; });

  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      widthMmEl.value = chip.dataset.w;
      heightMmEl.value = chip.dataset.h;
      syncCanvasSizeReadouts(false);
      scheduleProcess(true);
    });
  });

  [widthMmEl, heightMmEl, keepAspectEl, invertEl].forEach((el) => el.addEventListener("change", () => {
    syncCanvasSizeReadouts(false);
    scheduleProcess(true);
  }));
  bilateralEl.addEventListener("input", () => { $("valBilateral").textContent = bilateralEl.value; scheduleProcess(true); });
  claheEl.addEventListener("input", () => { $("valClahe").textContent = claheEl.value; scheduleProcess(true); });
  whitePointEl.addEventListener("input", () => { $("valWhitePt").textContent = `${whitePointEl.value}%`; scheduleProcess(true); });
  blackPointEl.addEventListener("input", () => { $("valBlackPt").textContent = `${blackPointEl.value}%`; scheduleProcess(true); });
  contrastEl.addEventListener("input", () => { $("valContrast").textContent = contrastEl.value; scheduleProcess(true); });
  gammaEl.addEventListener("input", () => { $("valGamma").textContent = Number(gammaEl.value).toFixed(2); scheduleProcess(true); });
  sharpenEl.addEventListener("input", () => { $("valSharpen").textContent = sharpenEl.value; scheduleProcess(true); });
  blurEl.addEventListener("input", () => { $("valBlur").textContent = blurEl.value; scheduleProcess(true); });
  cropMarginEl.addEventListener("input", () => { $("valCrop").textContent = `${cropMarginEl.value}%`; scheduleProcess(true); });
  rdpToleranceEl.addEventListener("input", () => { $("valRdp").textContent = `${Number(rdpToleranceEl.value).toFixed(3)} mm`; scheduleProcess(false); });

  // --- CHAOS / HUMAN GESTURE CONTROLS ---
  function syncChaosUI(activePresetKey) {
    const c = state.chaos;
    chaosEnabledEl.checked = !!c.enabled;
    chaosDriftEl.value = String(c.drift);
    chaosTremorEl.value = String(c.tremor);
    chaosOvershootEl.value = String(c.overshoot);
    chaosAngleEl.value = String(c.angleDrift);
    chaosFatigueEl.value = String(c.fatigue);
    chaosSeedEl.value = String(c.seed);

    $("valChaosDrift").textContent = `${Number(c.drift).toFixed(2)} mm`;
    $("valChaosTremor").textContent = `${Number(c.tremor).toFixed(2)} mm`;
    $("valChaosOvershoot").textContent = `${Number(c.overshoot).toFixed(2)} mm`;
    $("valChaosAngle").textContent = `${Number(c.angleDrift).toFixed(1)}°`;
    $("valChaosFatigue").textContent = `${Math.round(c.fatigue)}%`;
    $("valChaosSeed").textContent = String(c.seed);

    document.querySelectorAll(".chaos-preset-btn").forEach((b) => {
      b.classList.toggle("active", activePresetKey ? b.dataset.chaos === activePresetKey : false);
    });
    syncLayerChaosIcons();
  }

  function applyChaosPreset(key) {
    const p = globalThis.ChaosEngine && ChaosEngine.CHAOS_PRESETS[key];
    if (!p) return;
    state.chaos = { ...state.chaos, ...p };
    syncChaosUI(key);
    scheduleProcess(false);
  }

  document.querySelectorAll(".chaos-preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyChaosPreset(btn.dataset.chaos));
  });

  chaosEnabledEl.addEventListener("change", () => {
    state.chaos.enabled = chaosEnabledEl.checked;
    if (state.chaos.enabled && !ChaosEngine.isChaosActive(state.chaos)) {
      applyChaosPreset("subtle");
      return;
    }
    syncChaosUI(state.chaos.enabled ? null : "machine");
    scheduleProcess(false);
  });

  function bindChaosSlider(el, prop, parser) {
    el.addEventListener("input", () => {
      const val = parser(el.value);
      state.chaos[prop] = val;
      if (val > 0 && !state.chaos.enabled) state.chaos.enabled = true;
      syncChaosUI(null);
      scheduleProcess(false);
    });
  }
  bindChaosSlider(chaosDriftEl, "drift", (v) => parseFloat(v) || 0);
  bindChaosSlider(chaosTremorEl, "tremor", (v) => parseFloat(v) || 0);
  bindChaosSlider(chaosOvershootEl, "overshoot", (v) => parseFloat(v) || 0);
  bindChaosSlider(chaosAngleEl, "angleDrift", (v) => parseFloat(v) || 0);
  bindChaosSlider(chaosFatigueEl, "fatigue", (v) => parseInt(v, 10) || 0);

  chaosSeedEl.addEventListener("input", () => {
    state.chaos.seed = parseInt(chaosSeedEl.value, 10) || 42;
    $("valChaosSeed").textContent = String(state.chaos.seed);
    scheduleProcess(false);
  });
  btnChaosReseed.addEventListener("click", () => {
    state.chaos.seed = 1 + ((Math.random() * 999) | 0);
    if (!state.chaos.enabled) applyChaosPreset("subtle");
    else { syncChaosUI(null); scheduleProcess(false); }
  });
  btnChaosReset.addEventListener("click", () => applyChaosPreset("machine"));
  syncChaosUI("machine");

  regBorderEl.addEventListener("change", () => renderPreviewCanvas());
  turboModeEl.addEventListener("change", () => {
    syncTurboBanners();
    scheduleProcess(false);
  });
  $("btnEnableTurboHint")?.addEventListener("click", () => {
    turboModeEl.checked = true;
    syncTurboBanners();
    scheduleProcess(false);
  });
  $("btnDismissTurboHint")?.addEventListener("click", () => {
    turboHintDismissed = true;
    if ($("turboHintBanner")) $("turboHintBanner").hidden = true;
  });
  $("btnDisableTurboBanner")?.addEventListener("click", () => {
    turboModeEl.checked = false;
    syncTurboBanners();
    scheduleProcess(false);
  });
  paperBgEl.addEventListener("change", () => { canvasStage.classList.toggle("paper-mode", paperBgEl.checked); renderPreviewCanvas(); });

  // Varnish & Zone Workshop Toolbar Events
  document.querySelectorAll(".rail-btn[data-tool]").forEach((btn) => {
    btn.addEventListener("click", () => setActiveTool(btn.dataset.tool));
  });
  brushSizeEl.addEventListener("input", () => { $("valBrushSize").textContent = `${brushSizeEl.value} px`; });
  wandTolEl.addEventListener("input", () => { $("valWandTol").textContent = `${wandTolEl.value}%`; });
  wholeStrokeModeEl.addEventListener("change", () => scheduleProcess(false));
  showZoneTintEl.addEventListener("change", redrawZoneOverlay);

  activeZoneTargetEl.addEventListener("change", syncZoneWorkshopSliders);
  zoneLightAdjEl.addEventListener("input", () => {
    const zId = parseInt(activeZoneTargetEl.value, 10) || 1;
    state.zoneToneAdjustments[zId].light = parseInt(zoneLightAdjEl.value, 10) || 0;
    syncZoneWorkshopSliders();
    scheduleZoneUpdate();
  });
  zoneContrastAdjEl.addEventListener("input", () => {
    const zId = parseInt(activeZoneTargetEl.value, 10) || 1;
    state.zoneToneAdjustments[zId].contrast = parseInt(zoneContrastAdjEl.value, 10) || 0;
    syncZoneWorkshopSliders();
    scheduleZoneUpdate();
  });

  btnApplyStyleToZone.addEventListener("click", () => {
    const zId = parseInt(activeZoneTargetEl.value, 10) || 1;
    const zoneKey = zId === 1 ? "bg" : zId === 2 ? "face" : "garment";
    const zoneLabel = zId === 1 ? "Zona A (Fondo)" : zId === 2 ? "Zona B (Reserva)" : "Zona C (Principal)";
    const chosenPattern = zoneStylePresetEl.value;

    // Exclude this zone from any global "all" layers so the chosen style cleanly replaces this zone!
    for (const l of state.layers) {
      if ((l.zone || "all") === "all") {
        if (!Array.isArray(l.excludeZones)) l.excludeZones = [];
        if (!l.excludeZones.includes(zoneKey)) l.excludeZones.push(zoneKey);
      }
    }

    const matching = state.layers.filter((l) => (l.zone || "all") === zoneKey);
    if (chosenPattern === "none") {
      if (matching.length) {
        matching.forEach((l) => { l.enabled = false; });
      }
      rebuildLayerUI();
      scheduleProcess(false);
      return;
    }

    const patternDefaults = {
      ink_intaglio: { name: `${zoneLabel}: Calco Fiel Tórculo`, minThresh: 24, maxThresh: 100, spacing: 0.22, angle: -42, maxRings: 4, passes: 1, color: "#0b0b0b" },
      laser_dots: { name: `${zoneLabel}: Punteado Láser`, minThresh: 5, maxThresh: 100, spacing: 0.36, angle: 0, passes: 1, color: "#0b0b0b" },
      ink_ridges: { name: `${zoneLabel}: Trazos Reales`, minThresh: 20, maxThresh: 100, spacing: 0.35, angle: 0, amp: 0.4, passes: 1, color: "#121212" },
      bluenoise: { name: `${zoneLabel}: Puntillismo Blue-Noise`, minThresh: 6, maxThresh: 92, spacing: 0.62, angle: 0, amp: 0.4, passes: 1, color: "#5c6470" },
      variable_engraving: { name: `${zoneLabel}: Talla Modulada`, minThresh: 18, maxThresh: 100, spacing: 0.62, angle: -35, amp: 1.1, passes: 1, color: "#1c1f26" },
      cross_adaptive: { name: `${zoneLabel}: Cruzado 3 ángulos`, minThresh: 26, maxThresh: 100, spacing: 0.50, angle: -30, amp: 0.5, passes: 1, color: "#141414" },
      etching: { name: `${zoneLabel}: Aguafuerte orgánico`, minThresh: 34, maxThresh: 100, spacing: 0.48, angle: -28, amp: 0.5, passes: 1, color: "#1f1c18" },
      aquatint: { name: `${zoneLabel}: Aguatinta veladura`, minThresh: 14, maxThresh: 72, spacing: 0.58, angle: 0, passes: 1, color: "#524c44" },
      edges: { name: `${zoneLabel}: Dibujo de Aguja`, minThresh: 18, maxThresh: 100, spacing: 0.34, angle: 0, amp: 0.4, passes: 1, color: "#000000" },
      lines: { name: `${zoneLabel}: Buril paralelo`, minThresh: 30, maxThresh: 100, spacing: 0.60, angle: -42, amp: 0.4, passes: 1, color: "#111111" },
      multiring: { name: `${zoneLabel}: Círculos Multi-Anillo`, minThresh: 18, maxThresh: 100, spacing: 1.0, angle: 0, maxRings: 4, passes: 1, color: "#1f242d" },
      cellspiral: { name: `${zoneLabel}: Micro-Espiral`, minThresh: 18, maxThresh: 100, spacing: 1.0, angle: 0, maxRings: 4, passes: 1, color: "#181818" },
      circles: { name: `${zoneLabel}: Halo Concéntrico`, minThresh: 18, maxThresh: 100, spacing: 0.85, cx: 50, cy: 42, passes: 1, color: "#1c1f26" },
      spiral: { name: `${zoneLabel}: Espiral Continua`, minThresh: 18, maxThresh: 100, spacing: 0.85, cx: 50, cy: 42, passes: 1, color: "#1c1f26" },
      flow: { name: `${zoneLabel}: Líneas de Flujo`, minThresh: 22, maxThresh: 100, spacing: 0.72, angle: 0, flowLen: 14, passes: 1, color: "#222222" },
      guilloche: { name: `${zoneLabel}: Guilloché`, minThresh: 16, maxThresh: 100, spacing: 0.95, angle: 0, amp: 1.3, freq: 0.55, passes: 1, color: "#1d3557" },
      mezzotint: { name: `${zoneLabel}: Manera Negra`, minThresh: 18, maxThresh: 100, spacing: 0.75, flowLen: 7, passes: 1, color: "#181818" },
      waves: { name: `${zoneLabel}: Ondas Sinusoidales`, minThresh: 18, maxThresh: 100, spacing: 0.85, angle: 0, amp: 1.2, freq: 0.45, passes: 1, color: "#1f242d" },
      contours: { name: `${zoneLabel}: Contornos / Topografía`, minThresh: 42, maxThresh: 100, spacing: 0.45, passes: 1, color: "#000000" },
      hilorama: { name: `${zoneLabel}: Rectas Superpuestas HD`, minThresh: 6, maxThresh: 100, genHiloMode: "superpuestas", genUnlimited: false, genMaxLen: 34, genLines: 10000, genFade: 0.08, passes: 1, color: "#0b0b0b" },
      tsp_one_line: { name: `${zoneLabel}: Línea Única TSP`, minThresh: 10, maxThresh: 100, spacing: 0.78, passes: 1, color: "#0e0e0e" },
      voronoi_net: { name: `${zoneLabel}: Malla Delaunay / Voronoi`, minThresh: 10, maxThresh: 100, spacing: 1.15, genSubMode: "delaunay", passes: 1, color: "#121212" },
      scribble_walk: { name: `${zoneLabel}: Garabato Continuo`, minThresh: 12, maxThresh: 100, spacing: 0.55, passes: 1, color: "#111111" },
      hilbert_peano: { name: `${zoneLabel}: Curva de Hilbert`, minThresh: 10, maxThresh: 100, genDepth: 7, passes: 1, color: "#101010" },
    };
    const cfg = patternDefaults[chosenPattern] || patternDefaults.etching;

    if (matching.length > 0) {
      // Update first layer for this zone and disable extra stacked layers so the zone cleanly adopts the new style
      matching.forEach((l, idx) => {
        if (idx === 0) {
          l.enabled = true;
          l.pattern = chosenPattern;
          Object.assign(l, cfg);
        } else {
          l.enabled = false;
        }
      });
    } else {
      state.layers.unshift({
        ...makeLayer({ pattern: chosenPattern, ...cfg }),
        zone: zoneKey,
        id: state.nextId++,
      });
    }
    rebuildLayerUI();
    scheduleProcess(false);
  });

  btnAutoBg.addEventListener("click", () => {
    if (!state.zonePaintBuffer || !state.imageFields) return;
    ZonePaint.autoBackgroundFromBorders(
      state.zonePaintBuffer,
      state.imageFields.luma,
      state.imageFields.w,
      state.imageFields.h,
      parseInt(wandTolEl.value, 10),
      state.viewMirrored
    );
    state.zoneVersion++;
    redrawZoneOverlay();
    scheduleZoneUpdate();
  });

  btnInvertBg.addEventListener("click", () => {
    if (!state.zonePaintBuffer) return;
    ZonePaint.invertBgMask(state.zonePaintBuffer);
    state.zoneVersion++;
    redrawZoneOverlay();
    scheduleZoneUpdate();
  });

  btnUndoMask.addEventListener("click", () => {
    if (!state.zonePaintBuffer) return;
    if (ZonePaint.undo(state.zonePaintBuffer)) {
      state.zoneVersion++;
      redrawZoneOverlay();
      scheduleZoneUpdate();
    }
  });

  btnClearMask.addEventListener("click", () => {
    if (!state.zonePaintBuffer) return;
    ZonePaint.clearMask(state.zonePaintBuffer);
    for (const l of state.layers) delete l.excludeZones;
    state.zoneVersion++;
    redrawZoneOverlay();
    scheduleZoneUpdate();
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.viewMode = btn.dataset.view;
      splitControl.hidden = state.viewMode !== "split";
      updateSplitCursorClass();
      renderPreviewCanvas();
      redrawZoneOverlay();
    });
  });
  splitPosEl.addEventListener("input", () => renderPreviewCanvas());

  // V4 Tabbed Inspector & Bulletproof Flexbox Collapsers
  const toolRailEl = $("toolRail");
  const inspectorPanelEl = $("inspectorPanel");
  const btnToggleInspector = $("btnToggleInspector");
  const btnToggleFocus = $("btnToggleFocus");
  const btnEmptyPick = $("btnEmptyPick");

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (!state.imageFields) return;
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderPreviewCanvas(), 120);
  });
  if (btnEmptyPick) btnEmptyPick.addEventListener("click", () => fileInput.click());
  initDemoGalleries();

  // Drag & drop directly onto the whole canvas stage as well
  canvasStage.addEventListener("dragover", (e) => { e.preventDefault(); });
  canvasStage.addEventListener("drop", (e) => {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      loadFile(e.dataTransfer.files[0]);
    }
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetTab = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${targetTab}`));
      if (targetTab === "tono") drawHistogram();
    });
  });

  function syncCollapseButtons() {
    const panelHidden = inspectorPanelEl.hidden;
    const railHidden = toolRailEl.hidden;
    btnToggleInspector.classList.toggle("active", panelHidden);
    btnToggleFocus.classList.toggle("active", panelHidden && railHidden);
  }

  btnToggleInspector.addEventListener("click", () => {
    inspectorPanelEl.hidden = !inspectorPanelEl.hidden;
    syncCollapseButtons();
  });

  btnToggleFocus.addEventListener("click", () => {
    const isMax = inspectorPanelEl.hidden && toolRailEl.hidden;
    inspectorPanelEl.hidden = !isMax;
    toolRailEl.hidden = !isMax;
    syncCollapseButtons();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !/input|textarea|select/i.test(document.activeElement?.tagName || "")) {
      e.preventDefault();
      inspectorPanelEl.hidden = !inspectorPanelEl.hidden;
      syncCollapseButtons();
    }
  });

  // Crisp Zoom progresivo por nivel (Básico 1000% · Medio 10000% · Avanzado sin límite) & Pan
  function getMaxZoomForLevel() {
    const lvl = document.body.getAttribute("data-level") || "beginner";
    if (lvl === "advanced") return Infinity;
    if (lvl === "intermediate") return 100.0;
    return 10.0;
  }
  function setZoom(z, resetPan) {
    const prevZoom = state.zoom;
    const maxZoom = getMaxZoomForLevel();
    const clamped = Math.max(0.4, Math.min(maxZoom, Number.isFinite(z) ? z : prevZoom));
    const nextZoom = Math.round(clamped * 100) / 100;
    if (resetPan) { state.panX = 0; state.panY = 0; }
    else if (prevZoom > 0) { const ratio = nextZoom / prevZoom; state.panX *= ratio; state.panY *= ratio; }
    state.zoom = nextZoom;
    $("zoomLabel").textContent = `${Math.round(state.zoom * 100)}%`;
    applyPanTransform();
    scheduleZoomHdRedraw();
  }
  $("btnZoomIn").addEventListener("click", () => {
    const next = state.zoom >= 10.0 ? state.zoom * 1.25 : state.zoom + (state.zoom >= 5.0 ? 1.0 : state.zoom >= 2.0 ? 0.5 : 0.25);
    setZoom(next, false);
  });
  $("btnZoomOut").addEventListener("click", () => {
    const next = state.zoom > 10.0 ? state.zoom / 1.25 : state.zoom - (state.zoom > 5.0 ? 1.0 : state.zoom > 2.0 ? 0.5 : 0.25);
    setZoom(next, false);
  });
  $("btnZoom500").addEventListener("click", () => setZoom(5.0, false));
  $("btnZoom1000").addEventListener("click", () => setZoom(10.0, false));
  $("btnZoomReset").addEventListener("click", () => setZoom(1.0, true));
  window.addEventListener("burilaser:level-changed", () => {
    const maxZoom = getMaxZoomForLevel();
    if (state.zoom > maxZoom) setZoom(maxZoom, false);
  });

  // Mouse wheel precision adjustment over ANY range slider (Shift = 5x step)
  document.addEventListener("wheel", (e) => {
    const el = e.target;
    if (!el || el.tagName !== "INPUT" || el.type !== "range" || el.disabled) return;
    e.preventDefault();
    const step = parseFloat(el.step) || 1;
    const min = el.min !== "" ? parseFloat(el.min) : 0;
    const max = el.max !== "" ? parseFloat(el.max) : 100;
    const cur = parseFloat(el.value) || 0;
    const mult = e.shiftKey ? 5 : 1;
    const dir = e.deltaY < 0 ? 1 : -1;
    const decimals = (String(el.step || "1").split(".")[1] || "").length;
    const next = Math.max(min, Math.min(max, Number((cur + dir * step * mult).toFixed(decimals))));
    if (next !== cur) {
      el.value = String(next);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, { passive: false });

  canvasStage.addEventListener("wheel", (e) => {
    if (!state.imageFields) return;
    e.preventDefault();
    setZoom(state.zoom * (e.deltaY < 0 ? 1.18 : 1 / 1.18), false);
  }, { passive: false });

  // Pointer interaction: Pan (when tool=pan OR right/middle click OR Space key) vs Brush/Magic Wand!
  let spaceDown = false;
  window.addEventListener("keydown", (e) => { if (e.code === "Space" && !/input|textarea|select/i.test(document.activeElement?.tagName || "")) spaceDown = true; });
  window.addEventListener("keyup", (e) => { if (e.code === "Space") spaceDown = false; });

  canvasStage.addEventListener("contextmenu", (e) => {
    if (state.imageFields) e.preventDefault();
  });

  function getCanvasNormCoords(clientX, clientY) {
    const rect = previewCanvas.getBoundingClientRect();
    let nx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    if (state.viewMirrored) nx = 1 - nx;
    return [nx, ny, rect.width];
  }

  let isDragging = false, dragStartX = 0, dragStartY = 0, panStartX = 0, panStartY = 0;
  let isDraggingSplit = false;
  let isPainting = false, lastPaintX = 0, lastPaintY = 0;

  function updateSplitFromClientX(clientX) {
    const rect = previewCanvas.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * 100)));
    splitPosEl.value = String(pct);
    renderPreviewCanvas();
  }

  function applyWorkshopBrushAt(nx0, ny0, nx1, ny1, dispW) {
    const radiusNorm = (parseInt(brushSizeEl.value, 10) || 26) / Math.max(120, dispW);
    const tool = state.activeTool;

    if (tool === "brush_lighten") {
      ZonePaint.paintToneStroke(state.zonePaintBuffer, nx0, ny0, nx1, ny1, radiusNorm, 22, false);
      return;
    }
    if (tool === "brush_darken") {
      ZonePaint.paintToneStroke(state.zonePaintBuffer, nx0, ny0, nx1, ny1, radiusNorm, -22, false);
      return;
    }
    if (tool === "erase") {
      ZonePaint.paintBrushStroke(state.zonePaintBuffer, nx0, ny0, nx1, ny1, radiusNorm, ZonePaint.ZONE_NONE);
      ZonePaint.paintToneStroke(state.zonePaintBuffer, nx0, ny0, nx1, ny1, radiusNorm, 0, true);
      return;
    }

    const zoneMap = {
      brush_bg: ZonePaint.ZONE_A,
      brush_face: ZonePaint.ZONE_B,
      brush_garment: ZonePaint.ZONE_C,
    };
    const zoneCode = zoneMap[tool] ?? ZonePaint.ZONE_NONE;
    ZonePaint.paintBrushStroke(state.zonePaintBuffer, nx0, ny0, nx1, ny1, radiusNorm, zoneCode);

    // Whole-stroke selection: if touching an existing vector stroke, snap the mask to the ENTIRE stroke!
    if (wholeStrokeModeEl.checked && state.imageFields && zoneCode !== ZonePaint.ZONE_NONE) {
      const polylines = collectActivePolylines();
      if (polylines.length > 0) {
        const opts = getGlobalOpts();
        ZonePaint.snapZoneToTouchedStrokes(
          state.zonePaintBuffer,
          polylines,
          opts.widthMm,
          opts.heightMm,
          nx1,
          ny1,
          radiusNorm,
          zoneCode,
          state.viewMirrored
        );
      }
    }
  }

  const activePointers = new Map();
  let isPinching = false;
  let pinchStartDist = 1;
  let pinchStartZoom = 1;
  let pinchStartMidX = 0;
  let pinchStartMidY = 0;
  let pinchStartPanX = 0;
  let pinchStartPanY = 0;

  function getTwoPointers() {
    const it = activePointers.values();
    return [it.next().value, it.next().value];
  }

  canvasStage.addEventListener("pointerdown", (e) => {
    // Never intercept clicks on floating HUD controls or empty-state gallery
    if (e.target && e.target.closest && e.target.closest(".hud-zoom, .hud-stats, .empty-state, .turbo-toast")) return;
    if (!state.imageFields) return;

    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      isDragging = false;
      isDraggingSplit = false;
      isPainting = false;
      canvasStage.classList.remove("dragging");
      isPinching = true;
      const [p1, p2] = getTwoPointers();
      pinchStartDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      pinchStartZoom = state.zoom;
      pinchStartMidX = (p1.x + p2.x) * 0.5;
      pinchStartMidY = (p1.y + p2.y) * 0.5;
      pinchStartPanX = state.panX;
      pinchStartPanY = state.panY;
      return;
    }
    if (activePointers.size > 2) return;

    if (e.button === 0 && state.pickingCenterLayerId !== null) {
      const rect = previewCanvas.getBoundingClientRect();
      const px = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
      const py = Math.max(0, Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
      const layer = state.layers.find((l) => l.id === state.pickingCenterLayerId);
      if (layer) { layer.cx = px; layer.cy = py; }
      cancelPickCenter();
      scheduleProcess(false);
      return;
    }

    // In Cortina (split) mode, left-dragging directly slides the curtain instead of panning the canvas!
    // (Right-click or Space + drag still pans the canvas freely even in split mode.)
    if (e.button === 0 && !spaceDown && state.viewMode === "split" && state.activeTool === "pan") {
      isDraggingSplit = true;
      updateSplitFromClientX(e.clientX);
      canvasStage.setPointerCapture(e.pointerId);
      return;
    }

    const usePan = e.button === 1 || e.button === 2 || spaceDown || state.activeTool === "pan";
    if (usePan) {
      isDragging = true;
      dragStartX = e.clientX; dragStartY = e.clientY;
      panStartX = state.panX; panStartY = state.panY;
      canvasStage.classList.add("dragging");
      canvasStage.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button !== 0 || !state.zonePaintBuffer) return;

    const [nx, ny, dispW] = getCanvasNormCoords(e.clientX, e.clientY);

    if (state.activeTool === "wand_bg") {
      const targetZoneId = parseInt(activeZoneTargetEl.value, 10) || ZonePaint.ZONE_A;
      const sampleX = state.viewMirrored ? (1 - nx) : nx;
      ZonePaint.magicWandFill(
        state.zonePaintBuffer,
        state.imageFields.luma,
        state.imageFields.w,
        state.imageFields.h,
        sampleX,
        ny,
        parseInt(wandTolEl.value, 10),
        targetZoneId,
        state.viewMirrored
      );
      if (wholeStrokeModeEl.checked) {
        const polylines = collectActivePolylines();
        if (polylines.length > 0) {
          const opts = getGlobalOpts();
          ZonePaint.snapZoneToTouchedStrokes(
            state.zonePaintBuffer,
            polylines,
            opts.widthMm,
            opts.heightMm,
            nx,
            ny,
            (parseInt(brushSizeEl.value, 10) || 26) / Math.max(120, dispW),
            targetZoneId,
            state.viewMirrored
          );
        }
      }
      redrawZoneOverlay();
      scheduleZoneUpdate();
      return;
    }

    // Brush or tone or eraser stroke
    ZonePaint.pushHistory(state.zonePaintBuffer);
    isPainting = true;
    lastPaintX = nx;
    lastPaintY = ny;
    applyWorkshopBrushAt(nx, ny, nx, ny, dispW);
    redrawZoneOverlay();
    canvasStage.setPointerCapture(e.pointerId);
  });

  canvasStage.addEventListener("pointermove", (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (isPinching && activePointers.size >= 2) {
      const [p1, p2] = getTwoPointers();
      const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const midX = (p1.x + p2.x) * 0.5;
      const midY = (p1.y + p2.y) * 0.5;
      const nextZoom = Math.max(0.4, Math.min(getMaxZoomForLevel(), pinchStartZoom * (dist / pinchStartDist)));
      const ratio = pinchStartZoom > 0 ? nextZoom / pinchStartZoom : 1;
      state.zoom = Math.round(nextZoom * 100) / 100;
      state.panX = pinchStartPanX * ratio + (midX - pinchStartMidX);
      state.panY = pinchStartPanY * ratio + (midY - pinchStartMidY);
      $("zoomLabel").textContent = `${Math.round(state.zoom * 100)}%`;
      applyPanTransform();
      scheduleZoomHdRedraw();
      return;
    }
    if (isDraggingSplit) {
      updateSplitFromClientX(e.clientX);
      return;
    }
    if (isDragging) {
      state.panX = panStartX + (e.clientX - dragStartX);
      state.panY = panStartY + (e.clientY - dragStartY);
      applyPanTransform();
      return;
    }
    if (isPainting && state.zonePaintBuffer) {
      const [nx, ny, dispW] = getCanvasNormCoords(e.clientX, e.clientY);
      applyWorkshopBrushAt(lastPaintX, lastPaintY, nx, ny, dispW);
      lastPaintX = nx;
      lastPaintY = ny;
      redrawZoneOverlay();
    }
  });

  function stopPointer(e) {
    if (e && activePointers.has(e.pointerId)) {
      activePointers.delete(e.pointerId);
    }
    if (activePointers.size < 2) {
      isPinching = false;
    }
    if (isDraggingSplit) {
      isDraggingSplit = false;
      if (e && canvasStage.hasPointerCapture(e.pointerId)) canvasStage.releasePointerCapture(e.pointerId);
    }
    if (isDragging) {
      isDragging = false;
      canvasStage.classList.remove("dragging");
      if (e && canvasStage.hasPointerCapture(e.pointerId)) canvasStage.releasePointerCapture(e.pointerId);
    }
    if (isPainting) {
      isPainting = false;
      if (e && canvasStage.hasPointerCapture(e.pointerId)) canvasStage.releasePointerCapture(e.pointerId);
      state.zoneVersion++;
      scheduleZoneUpdate();
    }
  }
  canvasStage.addEventListener("pointerup", stopPointer);
  canvasStage.addEventListener("pointercancel", stopPointer);

  presetSelect.addEventListener("change", () => loadPreset(presetSelect.value, false));
  tallaPassesCountEl.addEventListener("input", () => {
    const n = parseInt(tallaPassesCountEl.value, 10) || 8;
    $("valTallaPasses").textContent = `${n} pasadas`;
    const opt = presetSelect.querySelector('option[value="negro_absoluto_hd"]');
    if (opt) opt.textContent = `Talla dulce HD + Negro Absoluto (${n} pasadas)`;
    if (presetSelect.value === "negro_absoluto_hd") {
      loadPreset("negro_absoluto_hd", false);
    }
  });
  inkMultiplyModeEl.addEventListener("change", () => renderPreviewCanvas());
  [inkColor1El, inkColor2El, inkColor3El].forEach((el) => {
    el.addEventListener("input", () => applyTricolorInkColors(true));
  });
  document.querySelectorAll(".tc-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      inkColor1El.value = btn.dataset.c1;
      inkColor2El.value = btn.dataset.c2;
      inkColor3El.value = btn.dataset.c3;
      applyTricolorInkColors(true);
    });
  });
  btnAddLayer.addEventListener("click", () => addLayer(null));
  btnExportMaster.addEventListener("click", exportMasterSVG);
  btnExportZip.addEventListener("click", exportAllZip);

  // V7: Doble toque táctil en el tapiz (en modo pan alterna zoom 100% <-> 250%)
  let lastTapTime = 0;
  canvasStage.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "touch" || activePointers.size > 0 || state.tool !== "pan") return;
    const now = performance.now();
    if (now - lastTapTime < 280) {
      lastTapTime = 0;
      const targetZoom = state.zoom > 1.5 ? 1.0 : 2.5;
      state.zoom = targetZoom;
      if (targetZoom === 1.0) {
        state.panX = 0;
        state.panY = 0;
      }
      $("zoomLabel").textContent = `${Math.round(state.zoom * 100)}%`;
      applyPanTransform();
      scheduleZoomHdRedraw();
    } else {
      lastTapTime = now;
    }
  });

  // V7: Puente ligero para levels.js (3 niveles progresivos y macro-controles seguros)
  window.BuriLaserAPI = {
    getState: () => state,
    getStyleRange,
    loadPreset: (key, skipProcess) => loadPreset(key, !!skipProcess),
    scaleAllLayersSpacing: (factor) => {
      if (!state.layers || !state.layers.length) return;
      for (const layer of state.layers) {
        if (typeof layer._baseSpacing !== "number") layer._baseSpacing = layer.spacing;
        const r = getStyleRange(layer.pattern);
        const scaled = Math.max(r.min, Math.min(r.max, layer._baseSpacing * factor));
        layer.spacing = Math.round(scaled * 100) / 100;
      }
      state.cache.clear();
      rebuildLayerUI();
      scheduleProcess(false);
    },
    setZoneLut: (lut) => {
      state.zoneLut = lut || null;
      scheduleProcess(true);
    },
    setMacroTone: (val) => {
      const c = Math.max(-40, Math.min(80, Math.round(6 + val * 1.15)));
      const bp = Math.max(0, Math.min(25, Math.round(2 + Math.max(0, val * 0.35))));
      const wp = Math.max(75, Math.min(100, Math.round(98 - Math.max(0, -val * 0.25))));
      if ($("contrast")) {
        $("contrast").value = String(c);
        if ($("valContrast")) $("valContrast").textContent = String(c);
      }
      if ($("blackPoint")) {
        $("blackPoint").value = String(bp);
        if ($("valBlackPt")) $("valBlackPt").textContent = `${bp}%`;
      }
      if ($("whitePoint")) {
        $("whitePoint").value = String(wp);
        if ($("valWhitePt")) $("valWhitePt").textContent = `${wp}%`;
      }
      scheduleProcess(true);
    },
  };

  loadPreset("talla_modulada", true);
})();
