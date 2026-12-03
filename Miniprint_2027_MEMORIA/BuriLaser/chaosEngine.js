/**
 * BuriLáser — Universal Human Gesture & Chaos Post-Processor (chaosEngine.js)
 * Applies authentic engraver biomechanics to ANY pure fill="none" vector polyline set:
 *   1. drift      — Irregular spacing between strokes (0..1.20 mm)
 *   2. tremor     — Bi-frequency hand pulse / needle tremor (0..0.60 mm)
 *   3. overshoot  — Imprecise start & end points / needle entry-exit (0..2.50 mm)
 *   4. angleDrift — Subtle wrist angle deviation per stroke (0..10.0°)
 *   5. fatigue    — Progressive tiredness + organic needle skips/micro-gaps (0..60%)
 */
(function (global) {
  "use strict";

  const CHAOS_PRESETS = {
    machine: {
      enabled: false,
      drift: 0,
      tremor: 0,
      overshoot: 0,
      angleDrift: 0,
      fatigue: 0,
    },
    subtle: {
      enabled: true,
      drift: 0.14,
      tremor: 0.08,
      overshoot: 0.35,
      angleDrift: 1.2,
      fatigue: 8,
    },
    hand: {
      enabled: true,
      drift: 0.34,
      tremor: 0.20,
      overshoot: 0.90,
      angleDrift: 3.2,
      fatigue: 22,
    },
    expressive: {
      enabled: true,
      drift: 0.65,
      tremor: 0.38,
      overshoot: 1.75,
      angleDrift: 6.5,
      fatigue: 42,
    },
  };

  function hash2D(ix, iy, seed) {
    let n = (ix * 374761393 + iy * 668265263 + (seed || 0) * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Smooth quintic 2D coherent value noise in [-1, 1]
  function noise2D(x, y, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);

    const v00 = hash2D(ix, iy, seed) * 2 - 1;
    const v10 = hash2D(ix + 1, iy, seed) * 2 - 1;
    const v01 = hash2D(ix, iy + 1, seed) * 2 - 1;
    const v11 = hash2D(ix + 1, iy + 1, seed) * 2 - 1;

    const nx0 = v00 + (v10 - v00) * ux;
    const nx1 = v01 + (v11 - v01) * ux;
    return nx0 + (nx1 - nx0) * uy;
  }

  function isChaosActive(cfg) {
    if (!cfg || !cfg.enabled) return false;
    return (
      (cfg.drift || 0) > 0.0005 ||
      (cfg.tremor || 0) > 0.0005 ||
      (cfg.overshoot || 0) > 0.0005 ||
      (cfg.angleDrift || 0) > 0.01 ||
      (cfg.fatigue || 0) > 0.5
    );
  }

  function clampPt(x, y, W, H) {
    return [
      x < 0 ? 0 : x > W ? W : x,
      y < 0 ? 0 : y > H ? H : y,
    ];
  }

  function computePolylineStats(polylines) {
    let nodes = 0;
    let lengthMm = 0;
    for (let i = 0; i < polylines.length; i++) {
      const pl = polylines[i];
      nodes += pl.length;
      for (let j = 1; j < pl.length; j++) {
        lengthMm += Math.hypot(pl[j][0] - pl[j - 1][0], pl[j][1] - pl[j - 1][1]);
      }
    }
    const estBytes = Math.round(nodes * 13.5 + polylines.length * 4 + 450);
    return { pathCount: polylines.length, nodes, lengthMm, estBytes };
  }

  function applyHumanChaos(polylines, widthMm, heightMm, chaosCfg, pattern) {
    if (!polylines || polylines.length === 0 || !isChaosActive(chaosCfg)) {
      return polylines;
    }

    const W = widthMm, H = heightMm;
    const drift = Math.max(0, Math.min(1.5, Number(chaosCfg.drift) || 0));
    const tremor = Math.max(0, Math.min(0.8, Number(chaosCfg.tremor) || 0));
    const overshoot = Math.max(0, Math.min(3.0, Number(chaosCfg.overshoot) || 0));
    const angleDeg = Math.max(0, Math.min(15, Number(chaosCfg.angleDrift) || 0));
    const fatiguePct = Math.max(0, Math.min(60, Number(chaosCfg.fatigue) || 0));
    const fatigue = fatiguePct / 100;
    const seed = (parseInt(chaosCfg.seed, 10) || 42) * 131;

    const isMicroPattern =
      pattern === "laser_dots" ||
      pattern === "bluenoise" ||
      pattern === "aquatint" ||
      pattern === "mezzotint";

    const out = [];
    const nPls = polylines.length;

    // Fast path for micro-dots, stipple & punches (handles 100k+ strokes in < 15 ms!)
    if (isMicroPattern) {
      const rotMaxRad = (angleDeg * Math.PI) / 180;
      const dropMax = fatigue * 0.28; // up to ~17% organic needle-lift drop-out in tired patches

      for (let i = 0; i < nPls; i++) {
        const pl = polylines[i];
        const m = pl.length;
        if (m < 2) continue;

        let cx = 0, cy = 0;
        for (let j = 0; j < m; j++) { cx += pl[j][0]; cy += pl[j][1]; }
        cx /= m; cy /= m;

        // Fatigue regional light-bite skip
        if (dropMax > 0.01) {
          const patch = 0.5 + 0.5 * noise2D(cx * 0.06, cy * 0.06, seed + 911);
          if (hash2D(i, 17, seed + 401) < dropMax * patch) continue;
        }

        // Coherent regional + per-mark positional drift (+ fine wrist tremor on micro-marks)
        let dx = 0, dy = 0;
        if (drift > 0 || tremor > 0) {
          const nX = drift > 0 ? noise2D(cx * 0.08, cy * 0.08, seed + 13) : 0;
          const nY = drift > 0 ? noise2D(cx * 0.08, cy * 0.08, seed + 79) : 0;
          const jX = hash2D(i, 3, seed + 19) * 2 - 1;
          const jY = hash2D(i, 7, seed + 29) * 2 - 1;
          dx = (nX * 0.45 + jX * 0.55) * drift + jX * tremor * 0.45;
          dy = (nY * 0.45 + jY * 0.55) * drift + jY * tremor * 0.45;
        }

        const rot = rotMaxRad > 0 ? (hash2D(i, 11, seed + 53) * 2 - 1) * rotMaxRad : 0;
        const cosR = rot !== 0 ? Math.cos(rot) : 1;
        const sinR = rot !== 0 ? Math.sin(rot) : 0;

        const nextPl = new Array(m);
        for (let j = 0; j < m; j++) {
          const lx = pl[j][0] - cx;
          const ly = pl[j][1] - cy;
          const rx = cx + lx * cosR - ly * sinR + dx;
          const ry = cy + lx * sinR + ly * cosR + dy;
          nextPl[j] = clampPt(rx, ry, W, H);
        }
        out.push(nextPl);
      }
      return out;
    }

    // Full biomechanical path for lines, curves, hatching, Hilbert, Delaunay, Hilorama, etc.
    const angleRadMax = (angleDeg * Math.PI) / 180;
    // Adaptive subdivision step so huge 25k-line plates stay < 25 ms while normal plates get silky hand wobble
    const subStepMm = nPls > 18000 ? 4.8 : nPls > 8000 ? 3.2 : 2.1;
    const needSubdiv = tremor > 0.005 || fatigue > 0.05;

    for (let i = 0; i < nPls; i++) {
      const raw = polylines[i];
      if (!raw || raw.length < 2) continue;

      const rawLen = raw.length;
      const pFirst = raw[0];
      const pLast = raw[rawLen - 1];
      const isClosed = rawLen >= 4 && Math.hypot(pFirst[0] - pLast[0], pFirst[1] - pLast[1]) < 0.14;

      // Compute approximate stroke centroid & span
      const pMid = raw[rawLen >> 1];
      const midX = (pFirst[0] + pMid[0] + pLast[0]) / 3;
      const midY = (pFirst[1] + pMid[1] + pLast[1]) / 3;

      // Regional hand-fatigue factor [0.4 .. 1.35] (varies smoothly across the plate)
      const regFatigue = fatigue > 0 ? (0.55 + 0.80 * (0.5 + 0.5 * noise2D(midX * 0.04, midY * 0.04, seed + 503))) : 0;

      // Occasional subtle drop-out of very short isolated strokes under heavy fatigue
      if (fatigue > 0.18 && rawLen === 2) {
        const segD = Math.hypot(pLast[0] - pFirst[0], pLast[1] - pFirst[1]);
        if (segD < 2.2 && hash2D(i, 31, seed + 601) < fatigue * 0.16 * regFatigue) continue;
      }

      // 1. Optional Overshoot / Imprecise Start & End Points (ONLY on open strokes!)
      let working = raw;
      if (overshoot > 0.005 && !isClosed) {
        const copy = new Array(rawLen);
        for (let k = 0; k < rawLen; k++) copy[k] = [raw[k][0], raw[k][1]];

        // Start point along entry tangent + tiny needle entry flick
        const sdx = copy[1][0] - copy[0][0];
        const sdy = copy[1][1] - copy[0][1];
        const sLen = Math.hypot(sdx, sdy);
        if (sLen > 0.05) {
          const tx = sdx / sLen, ty = sdy / sLen;
          // Positive = extend outward before start; negative = start slightly late (capped to 35% of first seg)
          const ext = (hash2D(i, 5, seed + 107) - 0.36) * overshoot * (1 + fatigue * 0.35);
          const safeExt = ext < 0 ? Math.max(-sLen * 0.35, ext) : ext;
          const flick = (hash2D(i, 9, seed + 113) * 2 - 1) * Math.min(0.22, overshoot * 0.12);
          copy[0] = [copy[0][0] - tx * safeExt - ty * flick, copy[0][1] - ty * safeExt + tx * flick];
        }

        // End point along exit tangent + tiny needle lift flick
        const edx = copy[rawLen - 1][0] - copy[rawLen - 2][0];
        const edy = copy[rawLen - 1][1] - copy[rawLen - 2][1];
        const eLen = Math.hypot(edx, edy);
        if (eLen > 0.05) {
          const tx = edx / eLen, ty = edy / eLen;
          const ext = (hash2D(i, 13, seed + 127) - 0.36) * overshoot * (1 + fatigue * 0.35);
          const safeExt = ext < 0 ? Math.max(-eLen * 0.35, ext) : ext;
          const flick = (hash2D(i, 17, seed + 139) * 2 - 1) * Math.min(0.22, overshoot * 0.12);
          copy[rawLen - 1] = [
            copy[rawLen - 1][0] + tx * safeExt - ty * flick,
            copy[rawLen - 1][1] + ty * safeExt + tx * flick,
          ];
        }
        working = copy;
      }

      // 2. Subdivide long straight segments so tremor & fatigue can bend them smoothly
      let pts = working;
      if (needSubdiv) {
        const sub = [working[0]];
        for (let k = 1; k < working.length; k++) {
          const a = working[k - 1], b = working[k];
          const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (d > subStepMm) {
            const pieces = Math.min(28, Math.ceil(d / subStepMm));
            for (let s = 1; s < pieces; s++) {
              const f = s / pieces;
              sub.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
            }
          }
          sub.push(b);
        }
        pts = sub;
      }

      // 3. Per-stroke Spacing Irregularity (Drift) + Wrist Angle Deviation
      let driftX = 0, driftY = 0;
      if (drift > 0) {
        const strokeRandX = hash2D(i, 21, seed + 193) * 2 - 1;
        const strokeRandY = hash2D(i, 23, seed + 199) * 2 - 1;
        const smoothX = noise2D(midX * 0.055, midY * 0.055, seed + 211);
        const smoothY = noise2D(midX * 0.055, midY * 0.055, seed + 223);
        const fMult = 1 + fatigue * 0.45 * regFatigue;
        driftX = (strokeRandX * 0.62 + smoothX * 0.38) * drift * fMult;
        driftY = (strokeRandY * 0.62 + smoothY * 0.38) * drift * fMult;
      }

      const rotRad =
        angleRadMax > 0
          ? (hash2D(i, 27, seed + 251) * 2 - 1) * angleRadMax * (1 + fatigue * 0.4 * regFatigue)
          : 0;
      const cosR = rotRad !== 0 ? Math.cos(rotRad) : 1;
      const sinR = rotRad !== 0 ? Math.sin(rotRad) : 0;

      // 4. Apply Bi-Frequency Hand Tremor + Progressive Tiredness + Fatigue Micro-Skips
      const m = pts.length;
      const effTremor = tremor + fatigue * 0.14 * regFatigue;
      const phase = hash2D(i, 29, seed + 313) * 100;
      const doSkips = !isClosed && fatigue > 0.10 && m >= 6;
      const skipThresh = 0.86 - fatigue * 0.38; // higher fatigue -> occasional natural needle lifts

      let curSeg = [];
      let accumDist = 0;

      for (let k = 0; k < m; k++) {
        if (k > 0) {
          accumDist += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        }

        // Wrist rotation around midpoint + spacing drift
        const lx = pts[k][0] - midX;
        const ly = pts[k][1] - midY;
        let x = midX + lx * cosR - ly * sinR + driftX;
        let y = midY + lx * sinR + ly * cosR + driftY;

        // Smooth bi-frequency hand pulse (low wrist curve + fine needle vibration)
        if (effTremor > 0.002) {
          const progTired = 0.78 + 0.55 * (k / Math.max(1, m - 1)) * (0.4 + fatigue);
          const lowX = noise2D(x * 0.11 + phase, y * 0.11, seed + 331);
          const lowY = noise2D(x * 0.11, y * 0.11 + phase, seed + 347);
          const hiX = noise2D(accumDist * 0.42 + phase, i * 0.37, seed + 367);
          const hiY = noise2D(i * 0.37, accumDist * 0.42 + phase, seed + 383);
          const amp = effTremor * progTired;
          x += (lowX * 0.65 + hiX * 0.35) * amp;
          y += (lowY * 0.65 + hiY * 0.35) * amp;
        }

        // Fatigue organic needle skip (creates tiny natural micro-gaps in the middle of long strokes)
        if (doSkips && k > 1 && k < m - 2) {
          const skipWave = 0.5 + 0.5 * noise2D(accumDist * 0.18 + phase, i * 0.71, seed + 709);
          if (skipWave > skipThresh) {
            if (curSeg.length >= 2) out.push(curSeg);
            curSeg = [];
            continue;
          }
        }

        curSeg.push(clampPt(x, y, W, H));
      }

      // Keep closed loops cleanly closed after tremor
      if (isClosed && curSeg.length >= 4) {
        curSeg[curSeg.length - 1] = [curSeg[0][0], curSeg[0][1]];
      }

      if (curSeg.length >= 2) out.push(curSeg);
    }

    return out;
  }

  global.ChaosEngine = {
    CHAOS_PRESETS,
    isChaosActive,
    applyHumanChaos,
    computePolylineStats,
  };
})(window);
