(() => {
  "use strict";

  const VAR_FONTS = {
    fraunces: {
      label: "Fraunces Variable",
      className: "font-fraunces",
      combos: "12.000.000+",
      axes: [
        { tag: "wght", name: "Peso (wght)", min: 100, max: 900, value: 450, step: 1 },
        { tag: "SOFT", name: "Suavidad (SOFT)", min: 0, max: 100, value: 50, step: 1 },
        { tag: "opsz", name: "Óptico (opsz)", min: 9, max: 144, value: 72, step: 1 },
        { tag: "WONK", name: "Excentricidad minúsc. (WONK)", min: 0, max: 1, value: 1, step: 1 },
      ],
    },
    roboto: {
      label: "Roboto Flex Variable",
      className: "font-roboto",
      combos: "1.100.000+",
      axes: [
        { tag: "wght", name: "Peso (wght)", min: 100, max: 1000, value: 450, step: 1 },
        { tag: "wdth", name: "Anchura (wdth)", min: 25, max: 151, value: 100, step: 1 },
        { tag: "slnt", name: "Inclinación (slnt)", min: -10, max: 0, value: 0, step: 0.5 },
      ],
    },
    "manovich-var": {
      label: "ManovichVar.ttf (Propia fvar+gvar)",
      className: "font-manovich-var",
      combos: "60.000+",
      axes: [
        { tag: "wght", name: "Peso (wght)", min: 100, max: 900, value: 400, step: 1 },
        { tag: "wdth", name: "Anchura (wdth)", min: 75, max: 150, value: 100, step: 1 },
      ],
    },
  };

  const STATIC_FONTS = {
    garamond: {
      className: "font-garamond",
      hasBold: true,
      hasItalic: true,
      note:
        "Cada variante exige un archivo independiente (<code>Regular.ttf</code>, <code>Bold.ttf</code>, <code>Italic.ttf</code>). Entre 400 y 700 no existe ningún estado real: el software solo <em>remedia</em> los cajetines de plomo.",
    },
    imfell: {
      className: "font-imfell",
      hasBold: false,
      hasItalic: true,
      note:
        "<em>IM Fell English</em> remedia tipos históricos del siglo XVII: ni siquiera dispone de negrita real (solo <code>Regular</code> e <code>Italic</code>), evidenciando la rigidez del molde fijo.",
    },
    "manovich-static": {
      className: "font-manovich-static",
      hasBold: false,
      hasItalic: false,
      note:
        "<code>ManovichFija-Regular.ttf</code> (7,6 KB, 94 glifos en español con mayúsculas y minúsculas, compilada sin tablas <code>fvar</code>/<code>gvar</code>): contiene una única geometría rígida. Para añadir negrita o condensada habría que compilar archivos nuevos.",
    },
  };

  // DOM
  const sampleTextInput = document.getElementById("sampleText");
  const presetChips = document.querySelectorAll(".chip");
  const staticFontSelect = document.getElementById("staticFontSelect");
  const staticPreview = document.getElementById("staticPreview");
  const staticNotice = document.getElementById("staticNotice");
  const slotButtons = document.querySelectorAll(".slot-btn");

  const varFontSelect = document.getElementById("varFontSelect");
  const varPreview = document.getElementById("varPreview");
  const liveHud = document.getElementById("liveHud");
  const modeButtons = document.querySelectorAll(".mode-btn");
  const modeHint = document.getElementById("modeHint");
  const pad2d = document.getElementById("pad2d");
  const padDot = document.getElementById("padDot");
  const padLabelX = document.getElementById("padLabelX");
  const padLabelY = document.getElementById("padLabelY");
  const slidersContainer = document.getElementById("slidersContainer");
  const comboCount = document.getElementById("comboCount");
  const liveCode = document.getElementById("liveCode");
  const showDeltasCheck = document.getElementById("showDeltas");
  const gvarCanvas = document.getElementById("gvarCanvas");
  const ctx = gvarCanvas.getContext("2d");

  // Estado
  let currentVarKey = "fraunces";
  let currentMode = "manual";
  let axisValues = {};
  let isDraggingPad = false;
  let rafId = null;
  let micStream = null;
  let micAnalyser = null;
  let micData = null;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // --- Texto sincronizado ---
  function syncText(text) {
    const clean = text.trim() === "" ? "MEMORIA" : text;
    staticPreview.textContent = clean;
    varPreview.textContent = clean;
  }

  sampleTextInput.addEventListener("input", () => syncText(sampleTextInput.value));
  presetChips.forEach((btn) => {
    btn.addEventListener("click", () => {
      sampleTextInput.value = btn.dataset.word;
      syncText(btn.dataset.word);
    });
  });

  // --- Panel izquierdo (Fuente fija) ---
  function applyStaticStyle(styleName) {
    slotButtons.forEach((b) => b.classList.toggle("active", b.dataset.style === styleName));
    if (styleName === "regular") {
      staticPreview.style.fontWeight = "400";
      staticPreview.style.fontStyle = "normal";
    } else if (styleName === "bold") {
      staticPreview.style.fontWeight = "700";
      staticPreview.style.fontStyle = "normal";
    } else if (styleName === "italic") {
      staticPreview.style.fontWeight = "400";
      staticPreview.style.fontStyle = "italic";
    }
  }

  function updateStaticFont() {
    const cfg = STATIC_FONTS[staticFontSelect.value];
    staticPreview.className = `specimen-text ${cfg.className}`;
    staticNotice.innerHTML = cfg.note;

    slotButtons.forEach((btn) => {
      const s = btn.dataset.style;
      if (s === "bold") btn.disabled = !cfg.hasBold;
      if (s === "italic") btn.disabled = !cfg.hasItalic;
    });
    applyStaticStyle("regular");
  }

  staticFontSelect.addEventListener("change", updateStaticFont);
  slotButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!btn.disabled) applyStaticStyle(btn.dataset.style);
    });
  });

  // --- Panel derecho (Fuente variable) ---
  function buildSliders() {
    const cfg = VAR_FONTS[currentVarKey];
    axisValues = {};
    slidersContainer.innerHTML = "";

    cfg.axes.forEach((ax) => {
      axisValues[ax.tag] = ax.value;
      const row = document.createElement("div");
      row.className = "slider-row";
      row.innerHTML = `
        <div class="slider-meta">
          <span>${ax.name}</span>
          <strong id="val_${ax.tag}">${ax.value}</strong>
        </div>
        <input type="range" id="range_${ax.tag}" min="${ax.min}" max="${ax.max}" step="${ax.step}" value="${ax.value}" />
      `;
      slidersContainer.appendChild(row);

      const input = row.querySelector("input");
      input.addEventListener("input", () => {
        axisValues[ax.tag] = parseFloat(input.value);
        if (currentMode !== "manual") setMode("manual");
        renderVariableState();
      });
    });

    padLabelX.textContent = `Eje X: ${cfg.axes[0].tag}`;
    padLabelY.textContent = `Eje Y: ${cfg.axes[1].tag}`;
    comboCount.textContent = cfg.combos;
    varPreview.className = `specimen-text ${cfg.className}`;
    renderVariableState();
  }

  function renderVariableState() {
    const cfg = VAR_FONTS[currentVarKey];
    const parts = [];

    cfg.axes.forEach((ax) => {
      const val = axisValues[ax.tag];
      const formatted = ax.step < 1 ? val.toFixed(1) : Math.round(val);
      parts.push(`"${ax.tag}" ${formatted}`);
      const valEl = document.getElementById(`val_${ax.tag}`);
      const rangeEl = document.getElementById(`range_${ax.tag}`);
      if (valEl) valEl.textContent = formatted;
      if (rangeEl) rangeEl.value = val;
    });

    const fvs = parts.join(", ");
    varPreview.style.fontVariationSettings = fvs;
    if (axisValues.wght !== undefined) {
      varPreview.style.fontWeight = String(Math.round(axisValues.wght));
    }

    // Actualizar Pad 2D
    const ax0 = cfg.axes[0];
    const ax1 = cfg.axes[1];
    const nx = (axisValues[ax0.tag] - ax0.min) / (ax0.max - ax0.min);
    const ny = 1 - (axisValues[ax1.tag] - ax1.min) / (ax1.max - ax1.min);
    padDot.style.left = `${clamp(nx, 0, 1) * 100}%`;
    padDot.style.top = `${clamp(ny, 0, 1) * 100}%`;

    // HUD y bloque de código
    liveHud.textContent = `${ax0.tag} ${Math.round(axisValues[ax0.tag])} · ${ax1.tag} ${Math.round(axisValues[ax1.tag])}`;
    liveCode.innerHTML = `<code>/* Modo activo: ${currentMode} (${cfg.label}) */
.specimen-variable {
  font-variation-settings: ${fvs};
}</code>`;

    // Dibujar visualizador gvar (normalizado 0..1 en X e Y)
    drawGvarCanvas(clamp(nx, 0, 1), clamp(1 - ny, 0, 1), ax0.tag, ax1.tag);
  }

  // --- Pad 2D ---
  function updateFromPadEvent(clientX, clientY) {
    const rect = pad2d.getBoundingClientRect();
    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
    const cfg = VAR_FONTS[currentVarKey];
    const ax0 = cfg.axes[0];
    const ax1 = cfg.axes[1];
    axisValues[ax0.tag] = lerp(ax0.min, ax0.max, nx);
    axisValues[ax1.tag] = lerp(ax1.min, ax1.max, ny);
    renderVariableState();
  }

  pad2d.addEventListener("pointerdown", (e) => {
    isDraggingPad = true;
    pad2d.setPointerCapture(e.pointerId);
    if (currentMode !== "manual") setMode("manual");
    updateFromPadEvent(e.clientX, e.clientY);
  });

  pad2d.addEventListener("pointermove", (e) => {
    if (!isDraggingPad) return;
    updateFromPadEvent(e.clientX, e.clientY);
  });

  pad2d.addEventListener("pointerup", () => {
    isDraggingPad = false;
  });

  // --- Modos reactivos ---
  function stopReactiveLoops() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
      micAnalyser = null;
      micData = null;
    }
  }

  function startWaveLoop() {
    const start = performance.now();
    function tick(now) {
      if (currentMode !== "wave") return;
      const t = (now - start) / 1000;
      const cfg = VAR_FONTS[currentVarKey];
      const ax0 = cfg.axes[0];
      const ax1 = cfg.axes[1];
      const s1 = (Math.sin(t * 1.9) + 1) / 2;
      const s2 = (Math.cos(t * 1.1) + 1) / 2;
      axisValues[ax0.tag] = lerp(ax0.min, ax0.max, s1);
      axisValues[ax1.tag] = lerp(ax1.min, ax1.max, s2);
      renderVariableState();
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
  }

  async function startMicLoop() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      modeHint.textContent = "Tu navegador no soporta captura de micrófono en este contexto.";
      setMode("manual");
      return;
    }
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaStreamSource(micStream);
      micAnalyser = audioCtx.createAnalyser();
      micAnalyser.fftSize = 256;
      src.connect(micAnalyser);
      micData = new Uint8Array(micAnalyser.frequencyBinCount);
      modeHint.textContent = "Habla o haz ruido cerca del micrófono: el volumen modula los ejes en vivo.";

      let smooth = 0;
      function tick() {
        if (currentMode !== "mic" || !micAnalyser) return;
        micAnalyser.getByteTimeDomainData(micData);
        let sum = 0;
        for (let i = 0; i < micData.length; i++) {
          const v = (micData[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / micData.length);
        const level = clamp(rms * 4.5, 0, 1);
        smooth = smooth * 0.78 + level * 0.22;

        const cfg = VAR_FONTS[currentVarKey];
        const ax0 = cfg.axes[0];
        const ax1 = cfg.axes[1];
        axisValues[ax0.tag] = lerp(ax0.min, ax0.max, smooth);
        axisValues[ax1.tag] = lerp(ax1.min, ax1.max, clamp(smooth * 1.15, 0, 1));
        renderVariableState();
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    } catch (_err) {
      modeHint.textContent = "Permiso de micrófono denegado. Puedes usar el Pad 2D, Puntero o Respiración f(t).";
      setMode("manual");
    }
  }

  function setMode(mode) {
    stopReactiveLoops();
    currentMode = mode;
    modeButtons.forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));

    if (mode === "manual") {
      modeHint.textContent = "Arrastra o toca el plano para interpolar dos ejes a la vez.";
    } else if (mode === "pointer") {
      modeHint.textContent = "Mueve el cursor por la pantalla: las coordenadas X/Y deforman la tipografía.";
    } else if (mode === "wave") {
      modeHint.textContent = "Función matemática f(t): el glifo respira continuamente sin fotogramas fijos.";
      startWaveLoop();
    } else if (mode === "mic") {
      modeHint.textContent = "Solicitando acceso al micrófono (Web Audio API)...";
      startMicLoop();
    }
    renderVariableState();
  }

  window.addEventListener("pointermove", (e) => {
    if (currentMode !== "pointer") return;
    const nx = clamp(e.clientX / window.innerWidth, 0, 1);
    const ny = clamp(1 - e.clientY / window.innerHeight, 0, 1);
    const cfg = VAR_FONTS[currentVarKey];
    axisValues[cfg.axes[0].tag] = lerp(cfg.axes[0].min, cfg.axes[0].max, nx);
    axisValues[cfg.axes[1].tag] = lerp(cfg.axes[1].min, cfg.axes[1].max, ny);
    renderVariableState();
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  });

  varFontSelect.addEventListener("change", () => {
    currentVarKey = varFontSelect.value;
    buildSliders();
  });

  // --- Visualizador vectorial de interpolación gvar (glifo 'M' paramétrico) ---
  function getGlyphMPoints(nx, ny) {
    const cx = gvarCanvas.width / 2;
    const cy = gvarCanvas.height / 2 + 8;
    const halfW = lerp(70, 165, ny);
    const halfH = 84;
    const stroke = lerp(10, 44, nx);

    const xL = cx - halfW;
    const xR = cx + halfW;
    const yT = cy - halfH;
    const yB = cy + halfH;
    const midY = cy + 20;

    return [
      // Contorno exterior de la M (12 vértices con topología constante)
      [xL, yB],
      [xL, yT],
      [xL + stroke, yT],
      [cx, midY - stroke * 0.55],
      [xR - stroke, yT],
      [xR, yT],
      [xR, yB],
      [xR - stroke, yB],
      [xR - stroke, yT + stroke * 1.45],
      [cx, midY + stroke * 0.75],
      [xL + stroke, yT + stroke * 1.45],
      [xL + stroke, yB],
    ];
  }

  function drawPolygon(pts, strokeStyle, fillStyle, dashed) {
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    if (dashed) ctx.setLineDash([5, 4]);
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = dashed ? 1.2 : 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawGvarCanvas(nx, ny, tagX, tagY) {
    ctx.clearRect(0, 0, gvarCanvas.width, gvarCanvas.height);

    // Cuadrícula sutil
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < gvarCanvas.width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, gvarCanvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < gvarCanvas.height; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(gvarCanvas.width, y);
      ctx.stroke();
    }

    const basePts = getGlyphMPoints(0.38, 0.35);
    const livePts = getGlyphMPoints(nx, ny);

    // Máster base (discontinuo)
    drawPolygon(basePts, "rgba(148, 163, 184, 0.45)", null, true);

    // Glifo interpolado actual
    drawPolygon(livePts, "#38bdf8", "rgba(56, 189, 248, 0.14)", false);

    // Vectores delta (gvar) y vértices
    if (showDeltasCheck.checked) {
      for (let i = 0; i < livePts.length; i++) {
        const [bx, by] = basePts[i];
        const [lx, ly] = livePts[i];
        ctx.strokeStyle = "rgba(250, 204, 21, 0.75)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(lx, ly);
        ctx.stroke();

        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Etiqueta de coordenadas normalizadas
    ctx.fillStyle = "#9ba7b4";
    ctx.font = "11px 'JetBrains Mono', monospace";
    ctx.fillText(
      `gvar delta(${tagX}=${(nx * 2 - 1).toFixed(2)}, ${tagY}=${(ny * 2 - 1).toFixed(2)}) · 12 vértices interpolados`,
      12,
      20
    );
  }

  showDeltasCheck.addEventListener("change", renderVariableState);

  // Inicialización
  updateStaticFont();
  buildSliders();
})();
