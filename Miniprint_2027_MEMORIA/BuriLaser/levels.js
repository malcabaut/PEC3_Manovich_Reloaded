/**
 * BuriLáser v7 — Controlador de 3 Niveles Progresivos (Principiante · Intermedio · Avanzado)
 * + Galería Visual SVG + Macro-Controles Inteligentes + Bottom-Sheet Móvil
 * 100 % offline, opera sobre el mismo estado y motor vectorial puro (fill="none") de app.js.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "burilaser_v7_level";
  const VALID_LEVELS = ["beginner", "intermediate", "advanced"];

  // Vistas permitidas por nivel (para evitar quedarse atrapado en vistas ocultas al bajar de nivel)
  const ALLOWED_VIEWS = {
    beginner: ["vector", "print", "split"],
    intermediate: ["vector", "print", "split", "overlay", "original_bw"],
    advanced: ["vector", "print", "split", "overlay", "original", "original_bw", "zones"],
  };

  // Pestañas permitidas en el panel clásico por nivel (beginner usa su propio flujo #beginnerPane)
  const ALLOWED_TABS = {
    intermediate: ["capas", "tono", "imagen"],
    advanced: ["capas", "zonas", "caos", "tono", "imagen"],
  };

  // 12 estilos estrella con mini-icono SVG vectorial (trazos puros stroke, cero rellenos)
  const FEATURED_STYLES = [
    {
      key: "talla_modulada",
      name: "Buril Clásico",
      tag: "Talla continua",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M4 6 Q20 3 36 8 T60 6"/><path d="M4 12 Q20 8 36 14 T60 12" stroke-width="1.8"/><path d="M4 18 Q20 14 36 21 T60 18" stroke-width="2.2"/><path d="M4 24 Q20 21 36 27 T60 24" stroke-width="1.5"/><path d="M4 30 Q20 28 36 32 T60 30" stroke-width="1.0"/></svg>`,
    },
    {
      key: "calco_torculo",
      name: "Dibujo a Tinta",
      tag: "Pluma / Tinta B/N",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 28 C14 10, 26 6, 32 16 C38 6, 50 10, 52 28"/><path d="M17 26 C19 14, 27 12, 32 19 C37 12, 45 14, 47 26" stroke-width="1.0"/><path d="M22 25 L42 25" stroke-width="1.1"/></svg>`,
    },
    {
      key: "aguafuerte_clasico",
      name: "Aguafuerte",
      tag: "Trama clásica",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.1"><path d="M6 30 L26 6 M14 30 L34 6 M22 30 L42 6 M30 30 L50 6 M38 30 L58 6"/><path d="M10 10 L36 30 M20 6 L48 30 M32 6 L58 26" stroke-opacity="0.7"/></svg>`,
    },
    {
      key: "negro_absoluto_hd",
      name: "Talla Dulce HD",
      tag: "Negros profundos",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.1"><path d="M6 6 L58 6 M6 11 L58 11 M6 16 L58 16 M6 21 L58 21 M6 26 L58 26 M6 31 L58 31"/><path d="M12 4 L38 32 M22 4 L48 32 M32 4 L58 32 M4 10 L26 32"/></svg>`,
    },
    {
      key: "punteado_laser",
      name: "Punteado Láser",
      tag: "Puntos finos",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 8h.1M16 8h.1M24 8h.1M32 8h.1M40 8h.1M48 8h.1M56 8h.1M12 14h.1M20 14h.1M28 14h.1M36 14h.1M44 14h.1M52 14h.1M8 20h.1M16 20h.1M24 20h.1M32 20h.1M40 20h.1M48 20h.1M56 20h.1M12 26h.1M20 26h.1M28 26h.1M36 26h.1M44 26h.1M52 26h.1M16 31h.1M32 31h.1M48 31h.1"/></svg>`,
    },
    {
      key: "bluenoise_puro",
      name: "Aguatinta",
      tag: "Grano orgánico",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 10h.1M15 7h.1M22 12h.1M29 8h.1M37 11h.1M46 7h.1M54 11h.1M11 19h.1M18 17h.1M25 21h.1M33 16h.1M41 20h.1M49 17h.1M56 22h.1M14 28h.1M23 27h.1M31 29h.1M39 26h.1M47 30h.1M55 28h.1M28 14h.1M36 23h.1"/></svg>`,
    },
    {
      key: "flow_xilografia",
      name: "Xilografía",
      tag: "Líneas de flujo",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 10 C18 4, 28 16, 44 10 C52 7, 56 8, 60 10"/><path d="M4 17 C18 11, 28 23, 44 17 C52 14, 56 15, 60 17"/><path d="M4 24 C18 18, 28 30, 44 24 C52 21, 56 22, 60 24"/><path d="M4 31 C18 25, 28 35, 44 30 C52 27, 56 28, 60 30"/></svg>`,
    },
    {
      key: "circulos_halo",
      name: "Halo Mellan",
      tag: "Círculos foco",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="32" cy="18" r="4"/><circle cx="32" cy="18" r="8"/><circle cx="32" cy="18" r="12"/><circle cx="32" cy="18" r="16"/><circle cx="32" cy="18" r="21" stroke-opacity="0.6"/></svg>`,
    },
    {
      key: "guilloche_billete",
      name: "Guilloché",
      tag: "Estilo billete",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 10 Q10 4 16 10 T28 10 T40 10 T52 10 T60 10"/><path d="M4 18 Q10 12 16 18 T28 18 T40 18 T52 18 T60 18"/><path d="M4 26 Q10 20 16 26 T28 26 T40 26 T52 26 T60 26"/></svg>`,
    },
    {
      key: "hilorama_clasico",
      name: "Rectas HD",
      tag: "Trama de hilos",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.0"><path d="M6 30 L56 6 M6 18 L58 26 M12 6 L54 32 M22 4 L38 34 M4 10 L46 34 M18 32 L58 12 M8 24 L42 4"/></svg>`,
    },
    {
      key: "tsp_trazo_unico",
      name: "Línea Única",
      tag: "1 solo trazo",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M8 28 L12 10 L20 26 L26 8 L32 28 L38 10 L46 24 L52 8 L58 26 L44 30 L28 18 L14 30 Z"/></svg>`,
    },
    {
      key: "malla_voronoi",
      name: "Malla Voronoi",
      tag: "Red geométrica",
      svg: `<svg viewBox="0 0 64 36" fill="none" stroke="currentColor" stroke-width="1.15"><polygon points="8,8 24,5 20,20 6,22"/><polygon points="24,5 42,8 36,22 20,20"/><polygon points="42,8 58,6 56,22 36,22"/><polygon points="6,22 20,20 28,32 10,33"/><polygon points="20,20 36,22 46,33 28,32"/><polygon points="36,22 56,22 58,33 46,33"/></svg>`,
    },
  ];

  // Los otros 10 estilos especializados (accesibles en desplegable "Ver todos")
  const EXTRA_STYLES = [
    { key: "policromia_3colores", name: "Tricromía (3 Planchas)" },
    { key: "cruzado_adaptativo", name: "Cruzado Adaptativo + Aguja" },
    { key: "mezzotinta_negra", name: "Manera Negra / Mezzotinta" },
    { key: "taller_zonas", name: "Taller por Zonas (A/B/C)" },
    { key: "trazos_reales_estampa", name: "Trazos Reales (Centerline)" },
    { key: "circulos_multianillo", name: "Círculos Multi-Anillo" },
    { key: "microespiral_circulos", name: "Círculos Micro-Espiral" },
    { key: "hilorama_tricolor", name: "Rectas Tricromía (3 Planchas)" },
    { key: "garabato_continuo", name: "Garabato Continuo (Punta Seca)" },
    { key: "curva_hilbert", name: "Curva de Hilbert Adaptativa" },
  ];

  const LEVEL_META = {
    beginner: {
      label: "Principiante",
      hint: "Elige foto, estilo visual y descarga tu SVG en segundos.",
    },
    intermediate: {
      label: "Intermedio",
      hint: "Control creativo de capas, tono, pincel de luces/sombras y tricromía.",
    },
    advanced: {
      label: "Avanzado",
      hint: "Laboratorio completo: zonas A/B/C, 24 algoritmos, caos 5D, histograma y RDP.",
    },
  };

  // Configuración del Sistema de Zonas por nivel:
  // Básico: 1 selector (±2 Z) · Medio: 2 selectores (±4 Z) · Avanzado: 3 selectores (±8 Z)
  const ZONE_BAND_PRESETS = {
    beginner: {
      max: 2,
      bands: [
        {
          label: "Zonas",
          tip: "Desplazamiento global de todas las zonas (−2 Z a +2 Z)",
          anchor: 0.5,
          grad: "linear-gradient(90deg, #f5f1e8 0%, #9b968d 50%, #0a0a0a 100%)",
        },
      ],
    },
    intermediate: {
      max: 4,
      bands: [
        {
          label: "Luces",
          tip: "Desplazar Luces y medios claros (Zonas I–V · −4 Z a +4 Z)",
          anchor: 0.25,
          grad: "linear-gradient(90deg, #f5f1e8 0%, #c8c3b8 55%, #7e7a72 100%)",
        },
        {
          label: "Negros",
          tip: "Desplazar Sombras y negro 100 % (Zonas VI–X · −4 Z a +4 Z)",
          anchor: 0.78,
          grad: "linear-gradient(90deg, #7e7a72 0%, #3a3835 55%, #070707 100%)",
        },
      ],
    },
    advanced: {
      max: 8,
      bands: [
        {
          label: "Luces",
          tip: "Zonas I–III · Altas luces (10–35 %) · −8 Z a +8 Z",
          anchor: 0.20,
          grad: "linear-gradient(90deg, #f5f1e8 0%, #d2cdc2 100%)",
        },
        {
          label: "Medios",
          tip: "Zonas IV–VII · Tonos medios (35–75 %) · −8 Z a +8 Z",
          anchor: 0.55,
          grad: "linear-gradient(90deg, #c2bdb2 0%, #5e5b55 100%)",
        },
        {
          label: "Negros",
          tip: "Zonas VIII–X · Sombras y negro 100 % (75–100 %) · −8 Z a +8 Z",
          anchor: 0.90,
          grad: "linear-gradient(90deg, #4b4945 0%, #050505 100%)",
        },
      ],
    },
  };

  let currentLevel = "beginner";
  let sheetState = "normal"; // compact | normal | expanded
  let zoneBands = ZONE_BAND_PRESETS.beginner.bands;
  let zoneShifts = [0]; // En zonas de 10 % por banda (ej. -2 => el 100 % pasa a 80 %)
  let zoneTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function getInitialLevel() {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = (params.get("level") || "").toLowerCase();
      if (VALID_LEVELS.includes(q)) return q;
      const saved = localStorage.getItem(STORAGE_KEY);
      if (VALID_LEVELS.includes(saved)) return saved;
    } catch (_e) {
      /* ignore storage errors */
    }
    return "beginner";
  }

  function buildBeginnerGallery() {
    const grid = $("beginnerStyleGrid");
    const extraGrid = $("beginnerExtraGrid");
    if (!grid) return;

    grid.innerHTML = "";
    FEATURED_STYLES.forEach((st) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "style-card";
      card.dataset.preset = st.key;
      card.innerHTML = `
        <div class="style-card-art" aria-hidden="true">${st.svg}</div>
        <div class="style-card-text">
          <strong>${st.name}</strong>
          <span>${st.tag}</span>
        </div>
      `;
      card.addEventListener("click", () => selectPresetFromBeginner(st.key));
      grid.appendChild(card);
    });

    if (extraGrid) {
      extraGrid.innerHTML = "";
      EXTRA_STYLES.forEach((st) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "extra-style-pill";
        btn.dataset.preset = st.key;
        btn.textContent = st.name;
        btn.addEventListener("click", () => selectPresetFromBeginner(st.key));
        extraGrid.appendChild(btn);
      });
    }
  }

  function syncActiveStyleCards(presetKey) {
    document.querySelectorAll(".style-card, .extra-style-pill").forEach((el) => {
      el.classList.toggle("active", el.dataset.preset === presetKey);
    });
  }

  function selectPresetFromBeginner(presetKey) {
    const api = window.BuriLaserAPI;
    const presetSelect = $("presetSelect");
    if (presetSelect) presetSelect.value = presetKey;
    if (api && typeof api.loadPreset === "function") {
      api.loadPreset(presetKey, false);
    } else if (presetSelect) {
      presetSelect.dispatchEvent(new Event("change"));
    }
    // Reset macro density to neutral on new preset
    const densityEl = $("macroDensity");
    if (densityEl) {
      densityEl.value = "0";
      updateMacroDensityLabel(0);
    }
    syncActiveStyleCards(presetKey);
  }

  function updateMacroDensityLabel(v) {
    const out = $("valMacroDensity");
    if (!out) return;
    if (v === 0) out.textContent = "Equilibrado";
    else if (v > 0) out.textContent = `+${v}% más fino`;
    else out.textContent = `${v}% más abierto`;
  }

  function updateMacroToneLabel(v) {
    const out = $("valMacroTone");
    if (!out) return;
    if (v === 0) out.textContent = "Natural";
    else if (v > 0) out.textContent = `+${v} más fuerza`;
    else out.textContent = `${v} más suave`;
  }

  function syncBeginnerDemos() {
    const target = $("beginnerDemoStrip");
    const source = $("panelDemoGrid");
    if (!target || !source) return;
    // Clonar miniaturas de demos cuando app.js las haya montado
    if (source.children.length === 0) return;
    target.innerHTML = "";
    Array.from(source.children).forEach((origBtn) => {
      const clone = origBtn.cloneNode(true);
      clone.addEventListener("click", () => origBtn.click());
      target.appendChild(clone);
    });
  }

  function syncBeginnerExportState() {
    const master = $("btnExportMaster");
    const bExp = $("btnBeginnerExport");
    if (master && bExp) {
      bExp.disabled = master.disabled;
    }
    const mirrorBtn = $("btnMirrorQuick");
    const bMirror = $("beginnerMirrorToggle");
    if (mirrorBtn && bMirror) {
      bMirror.checked = mirrorBtn.classList.contains("active");
    }
  }

  function syncBeginnerSizeChips() {
    const w = parseInt($("widthMm")?.value || "150", 10);
    const h = parseInt($("heightMm")?.value || "225", 10);
    document.querySelectorAll(".b-size-chip").forEach((chip) => {
      const cw = parseInt(chip.dataset.w, 10);
      const ch = parseInt(chip.dataset.h, 10);
      chip.classList.toggle("active", cw === w && ch === h);
    });
  }

  function syncBeginnerChaosBtns(activeKey) {
    document.querySelectorAll(".b-chaos-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.chaos === activeKey);
    });
  }

  function enforceLevelConstraints(level) {
    // 1. Vista activa permitida
    const allowedViews = ALLOWED_VIEWS[level] || ALLOWED_VIEWS.advanced;
    const activeSeg = document.querySelector(".seg-btn.active");
    if (activeSeg && !allowedViews.includes(activeSeg.dataset.view)) {
      const vecBtn = document.querySelector('.seg-btn[data-view="vector"]');
      if (vecBtn) vecBtn.click();
    }

    // 2. Herramienta activa en tool-rail: en Principiante volver a pan (✋)
    if (level === "beginner") {
      const panBtn = document.querySelector('.rail-btn[data-tool="pan"]');
      if (panBtn && !panBtn.classList.contains("active")) {
        panBtn.click();
      }
    } else if (level === "intermediate") {
      // Si estaba en varita o zonas A/B/C, volver a pan
      const activeTool = document.querySelector(".rail-btn.active");
      const forbiddenInterm = ["wand_bg", "brush_bg", "brush_face", "brush_garment"];
      if (activeTool && forbiddenInterm.includes(activeTool.dataset.tool)) {
        const panBtn = document.querySelector('.rail-btn[data-tool="pan"]');
        if (panBtn) panBtn.click();
      }
    }

    // 3. Pestaña activa permitida en Intermedio
    if (level === "intermediate") {
      const activeTab = document.querySelector(".inspector-tabs .tab-btn.active");
      if (activeTab && !ALLOWED_TABS.intermediate.includes(activeTab.dataset.tab)) {
        const capasBtn = document.querySelector('.inspector-tabs .tab-btn[data-tab="capas"]');
        if (capasBtn) capasBtn.click();
      }
    }
  }

  function setLevel(level, persist = true) {
    if (!VALID_LEVELS.includes(level)) level = "beginner";
    currentLevel = level;
    document.body.setAttribute("data-level", level);

    // Actualizar botones del conmutador
    document.querySelectorAll(".level-btn").forEach((btn) => {
      const isAct = btn.dataset.level === level;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
    });

    // Asegurar panel visible si se cambia de nivel
    document.body.classList.remove("focus-mode");
    const insp = $("inspectorPanel");
    if (insp && insp.classList.contains("collapsed")) {
      insp.classList.remove("collapsed");
    }

    // Actualizar estado visual del panel Principiante
    const presetSelect = $("presetSelect");
    if (presetSelect) syncActiveStyleCards(presetSelect.value);
    syncBeginnerSizeChips();
    syncBeginnerExportState();
    enforceLevelConstraints(level);

    // Notificar subtítulo si existe
    const badgeHint = $("levelHintText");
    if (badgeHint && LEVEL_META[level]) {
      badgeHint.textContent = LEVEL_META[level].hint;
    }

    // Reconfigurar barra del Sistema de Zonas (2 / 4 / 8 puntos) conservando la curva activa
    rebuildZoneBarForLevel(level);

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, level);
      } catch (_e) {
        /* ignore */
      }
    }

    window.dispatchEvent(new CustomEvent("burilaser:level-changed", { detail: { level } }));
  }

  // --- Barra de desplazamiento del Sistema de Zonas (1 / 2 / 4 selectores) ---
  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function evalZoneShiftAt(d, bands, shifts) {
    const n = bands.length;
    if (n === 1) return shifts[0] || 0;
    if (d <= bands[0].anchor) return shifts[0] || 0;
    if (d >= bands[n - 1].anchor) return shifts[n - 1] || 0;
    for (let k = 0; k < n - 1; k++) {
      const a0 = bands[k].anchor;
      const a1 = bands[k + 1].anchor;
      if (d <= a1) {
        const t = smoothstep(a0, a1, d);
        return (shifts[k] || 0) + ((shifts[k + 1] || 0) - (shifts[k] || 0)) * t;
      }
    }
    return shifts[n - 1] || 0;
  }

  function buildZoneLut() {
    const isModified = zoneShifts.some((v) => Math.abs(v) >= 0.01);
    if (!isModified) return null;
    const lut = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const d = i / 255;
      const delta = evalZoneShiftAt(d, zoneBands, zoneShifts) * 0.10; // 1 zona = 10 %
      if (delta < 0) {
        // Aclarar: desplaza las zonas hacia abajo (ej. Negros -2 Z => 100 % se graba como 80 %)
        lut[i] = Math.max(0, d + delta);
      } else {
        // Oscurecer: preserva el blanco puro del papel (0..2 %) y sube el resto de zonas
        const mask = smoothstep(0.015, 0.06, d);
        lut[i] = Math.min(1, d + delta * mask);
      }
    }
    return lut;
  }

  function formatZoneShift(v, compact) {
    if (Math.abs(v) < 0.01) return compact ? "0" : "0 Z";
    const sign = v > 0 ? "+" : "−";
    const abs = Math.abs(v);
    const str = Number.isInteger(abs) ? String(abs) : abs.toFixed(1);
    return compact ? `${sign}${str}` : `${sign}${str} Z`;
  }

  function pushZoneLut(immediate) {
    const isModified = zoneShifts.some((v) => Math.abs(v) >= 0.01);
    const wrap = $("zoneBarWrap");
    if (wrap) wrap.classList.toggle("is-modified", isModified);

    const apply = () => {
      if (window.BuriLaserAPI && typeof window.BuriLaserAPI.setZoneLut === "function") {
        window.BuriLaserAPI.setZoneLut(buildZoneLut());
      }
    };
    if (zoneTimer) clearTimeout(zoneTimer);
    if (immediate) apply();
    else zoneTimer = setTimeout(apply, 60);
  }

  function rebuildZoneBarForLevel(level) {
    const cfg = ZONE_BAND_PRESETS[level] || ZONE_BAND_PRESETS.beginner;
    const prevBands = zoneBands;
    const prevShifts = zoneShifts;

    // Remuestrear la curva actual en los nuevos anclajes para conservar el ajuste al cambiar de nivel
    const nextShifts = cfg.bands.map((b) => {
      const raw = evalZoneShiftAt(b.anchor, prevBands, prevShifts);
      const clamped = Math.max(-cfg.max, Math.min(cfg.max, raw));
      return Math.round(clamped * 4) / 4; // cuantizar a pasos de 0.25 Z
    });

    zoneBands = cfg.bands;
    zoneShifts = nextShifts;

    const host = $("zoneBarControls");
    if (!host) {
      pushZoneLut(true);
      return;
    }

    host.innerHTML = "";
    const isSingle = cfg.bands.length === 1;

    cfg.bands.forEach((band, idx) => {
      const slider = document.createElement("input");
      slider.type = "range";
      slider.className = "zone-shift-slider";
      slider.min = String(-cfg.max);
      slider.max = String(cfg.max);
      slider.step = "0.25";
      slider.value = String(zoneShifts[idx]);
      slider.style.background = band.grad;
      slider.title = `${band.tip} · Doble clic = 0 Z`;
      slider.setAttribute("aria-label", band.tip);

      const out = document.createElement("output");
      out.className = "zone-shift-out";
      out.textContent = formatZoneShift(zoneShifts[idx], !isSingle);

      const updateVal = (immediate) => {
        const v = parseFloat(slider.value) || 0;
        zoneShifts[idx] = v;
        out.textContent = formatZoneShift(v, !isSingle);
        pushZoneLut(immediate);
      };

      slider.addEventListener("input", () => updateVal(false));
      slider.addEventListener("change", () => updateVal(true));
      slider.addEventListener("dblclick", () => {
        slider.value = "0";
        updateVal(true);
      });

      if (isSingle) {
        const row = document.createElement("div");
        row.className = "zone-band-single";
        const minLbl = document.createElement("span");
        minLbl.className = "zone-bar-end";
        minLbl.textContent = `−${cfg.max}`;
        const maxLbl = document.createElement("span");
        maxLbl.className = "zone-bar-end";
        maxLbl.textContent = `+${cfg.max}`;
        row.appendChild(minLbl);
        row.appendChild(slider);
        row.appendChild(maxLbl);
        row.appendChild(out);
        host.appendChild(row);
      } else {
        const cell = document.createElement("div");
        cell.className = "zone-band";
        cell.title = band.tip;
        const head = document.createElement("div");
        head.className = "zone-band-head";
        const name = document.createElement("span");
        name.className = "zone-band-name";
        name.textContent = band.label;
        head.appendChild(name);
        head.appendChild(out);
        cell.appendChild(head);
        cell.appendChild(slider);
        host.appendChild(cell);
      }
    });

    pushZoneLut(true);
  }

  function resetZoneBar() {
    zoneShifts = zoneBands.map(() => 0);
    const host = $("zoneBarControls");
    if (host) {
      const isSingle = zoneBands.length === 1;
      host.querySelectorAll(".zone-shift-slider").forEach((el) => {
        el.value = "0";
      });
      host.querySelectorAll(".zone-shift-out").forEach((el) => {
        el.textContent = formatZoneShift(0, !isSingle);
      });
    }
    pushZoneLut(true);
  }

  // --- Bottom-Sheet táctil móvil (3 alturas: compact | normal | expanded) ---
  function setSheetState(next) {
    sheetState = next;
    document.body.setAttribute("data-sheet", next);
    const label = $("sheetStateLabel");
    if (label) {
      if (next === "compact") label.textContent = "▲ Subir controles";
      else if (next === "expanded") label.textContent = "▼ Ver tapiz";
      else label.textContent = "⇅ Ajustar altura";
    }
  }

  function bindSheetHandle() {
    const handle = $("sheetHandle");
    if (!handle) return;
    let startY = 0;
    let moved = false;

    handle.addEventListener("pointerdown", (e) => {
      startY = e.clientY;
      moved = false;
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener("pointermove", (e) => {
      if (!handle.hasPointerCapture(e.pointerId)) return;
      const dy = e.clientY - startY;
      if (Math.abs(dy) > 28) {
        moved = true;
        if (dy < -28) {
          setSheetState(sheetState === "compact" ? "normal" : "expanded");
        } else if (dy > 28) {
          setSheetState(sheetState === "expanded" ? "normal" : "compact");
        }
        startY = e.clientY;
      }
    });

    handle.addEventListener("pointerup", (e) => {
      if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId);
      if (!moved) {
        // Ciclo con un toque: normal -> expanded -> compact -> normal
        const next = sheetState === "normal" ? "expanded" : sheetState === "expanded" ? "compact" : "normal";
        setSheetState(next);
      }
    });
  }

  function bindEvents() {
    // 1. Conmutador de 3 niveles
    document.querySelectorAll(".level-btn").forEach((btn) => {
      btn.addEventListener("click", () => setLevel(btn.dataset.level, true));
    });

    // 2. Subir foto desde Principiante
    const bPick = $("btnBeginnerPick");
    if (bPick) {
      bPick.addEventListener("click", () => {
        const fi = $("fileInput");
        if (fi) fi.click();
      });
    }

    // 3. Desplegable "Ver todos los estilos (22)"
    const btnMore = $("btnBeginnerMoreStyles");
    const extraWrap = $("beginnerExtraWrap");
    if (btnMore && extraWrap) {
      btnMore.addEventListener("click", () => {
        const open = extraWrap.hidden;
        extraWrap.hidden = !open;
        btnMore.textContent = open
          ? "▲ Ocultar estilos especializados"
          : "▾ Ver los otros 10 estilos especializados (22 en total)";
      });
    }

    // 4. Slider maestro Detalle / Densidad
    const densityEl = $("macroDensity");
    if (densityEl) {
      densityEl.addEventListener("input", () => {
        const v = parseInt(densityEl.value, 10) || 0;
        updateMacroDensityLabel(v);
        const factor = Math.pow(2, -v / 65);
        if (window.BuriLaserAPI && typeof window.BuriLaserAPI.scaleAllLayersSpacing === "function") {
          window.BuriLaserAPI.scaleAllLayersSpacing(factor);
        }
      });
    }

    // 5. Slider maestro Contraste / Fuerza
    const toneEl = $("macroTone");
    if (toneEl) {
      toneEl.addEventListener("input", () => {
        const v = parseInt(toneEl.value, 10) || 0;
        updateMacroToneLabel(v);
        if (window.BuriLaserAPI && typeof window.BuriLaserAPI.setMacroTone === "function") {
          window.BuriLaserAPI.setMacroTone(v);
        }
      });
    }

    // 6. Gesto humano rápido en Principiante -> delega en los botones nativos de chaos
    document.querySelectorAll(".b-chaos-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.chaos;
        const nativeBtn = document.querySelector(`.chaos-preset-btn[data-chaos="${key}"]`);
        if (nativeBtn) nativeBtn.click();
        syncBeginnerChaosBtns(key);
      });
    });

    // Mantener sincronizados los botones rápidos si se pulsa en pestaña Caos
    document.querySelectorAll(".chaos-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => syncBeginnerChaosBtns(btn.dataset.chaos));
    });

    // 7. Chips de tamaño físico en Principiante
    document.querySelectorAll(".b-size-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const w = chip.dataset.w;
        const h = chip.dataset.h;
        const nativeChip = document.querySelector(`.preset-row .chip[data-w="${w}"][data-h="${h}"]`);
        if (nativeChip) {
          nativeChip.click();
        } else {
          if ($("widthMm")) $("widthMm").value = w;
          if ($("heightMm")) $("heightMm").value = h;
          $("widthMm")?.dispatchEvent(new Event("change"));
        }
        syncBeginnerSizeChips();
      });
    });

    // 8. Toggle espejo en Principiante
    const bMirror = $("beginnerMirrorToggle");
    if (bMirror) {
      bMirror.addEventListener("change", () => {
        const btn = $("btnMirrorQuick");
        const isCurrentlyMirrored = btn?.classList.contains("active");
        if (btn && isCurrentlyMirrored !== bMirror.checked) btn.click();
      });
    }
    $("btnMirrorQuick")?.addEventListener("click", () => {
      setTimeout(syncBeginnerExportState, 20);
    });

    // 9. Botón grande Exportar SVG en Principiante
    $("btnBeginnerExport")?.addEventListener("click", () => {
      $("btnExportMaster")?.click();
    });

    // 10. Botón rápido Auto-Fondo en tool-rail Intermedio
    $("railAutoBg")?.addEventListener("click", () => {
      $("btnAutoBg")?.click();
    });

    // 10b. Reset global de la barra del Sistema de Zonas (1 / 2 / 4 selectores)
    $("btnZoneBarReset")?.addEventListener("click", resetZoneBar);

    // 11. Escuchar cambios de preset o imagen cargada desde app.js
    $("presetSelect")?.addEventListener("change", () => {
      syncActiveStyleCards($("presetSelect").value);
    });

    window.addEventListener("burilaser:preset-loaded", (e) => {
      if (e.detail && e.detail.key) syncActiveStyleCards(e.detail.key);
    });

    window.addEventListener("burilaser:state-updated", () => {
      syncBeginnerExportState();
      syncBeginnerSizeChips();
    });

    // Observar cuando el botón exportar maestro se habilite tras cargar una imagen
    const masterBtn = $("btnExportMaster");
    if (masterBtn && typeof MutationObserver !== "undefined") {
      new MutationObserver(syncBeginnerExportState).observe(masterBtn, {
        attributes: true,
        attributeFilter: ["disabled"],
      });
    }

    bindSheetHandle();
  }

  function init() {
    buildBeginnerGallery();
    syncBeginnerDemos();
    bindEvents();
    setSheetState("normal");
    setLevel(getInitialLevel(), false);
  }

  // Exponer utilidad global por si se quiere depurar o cambiar de nivel por script
  window.BuriLaserLevels = {
    setLevel,
    getLevel: () => currentLevel,
    FEATURED_STYLES,
    EXTRA_STYLES,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
