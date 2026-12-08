/**
 * GrabadoLáser Vector Studio V5 — Generative & Algorithmic Pure-Vector Engine
 * 5 pure fill="none" algorithmic engraving engines:
 *   1. hilorama      — Greedy Radon String Art (Circle / Rect / Oval frames)
 *   2. tsp_one_line  — Single Continuous Line TSP Art (Spatial NN + 2-Opt)
 *   3. voronoi_net   — Weighted Delaunay Triangulation & Dual Voronoi Cellular Mesh
 *   4. scribble_walk — Continuous Weighted Drypoint Scribble Walk (Chaikin smoothed)
 *   5. hilbert_peano — Adaptive Quadtree Hilbert Space-Filling Curve (zero crossings)
 */
(function (global) {
  "use strict";

  function hash2D(ix, iy, seed) {
    let n = (ix * 374761393 + iy * 668265263 + (seed || 0) * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function inBand(val, minT, maxT) {
    return val >= minT && val <= maxT;
  }

  function smoothChaikin(pl, iterations) {
    if (!pl || pl.length < 3) return pl;
    let pts = pl;
    for (let it = 0; it < iterations; it++) {
      const m = pts.length;
      if (m < 3) break;
      const next = new Array((m - 1) * 2 + 2);
      let k = 0;
      next[k++] = pts[0];
      for (let i = 0; i < m - 1; i++) {
        const p0 = pts[i], p1 = pts[i + 1];
        next[k++] = [0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]];
        next[k++] = [0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]];
      }
      next[k++] = pts[m - 1];
      pts = next;
    }
    return pts;
  }

  // Shared helper: build normalized remaining-darkness grid in [0..1]
  function buildToneGrid(df, layer, maxDim) {
    const W = df.widthMm, H = df.heightMm;
    const ch = layer.channel || "luma";
    const minT = (layer.minThresh ?? 10) / 100;
    const maxT = (layer.maxThresh ?? 100) / 100;
    const span = Math.max(0.05, maxT - minT);

    const scale = maxDim / Math.max(W, H);
    const gw = Math.max(32, Math.round(W * scale));
    const gh = Math.max(32, Math.round(H * scale));
    const grid = new Float32Array(gw * gh);

    for (let y = 0; y < gh; y++) {
      const py = (y / Math.max(1, gh - 1)) * H;
      const row = y * gw;
      for (let x = 0; x < gw; x++) {
        const px = (x / Math.max(1, gw - 1)) * W;
        const d = df.sample(px, py, ch);
        if (inBand(d, minT, maxT)) {
          grid[row + x] = (d - minT) / span;
        }
      }
    }
    return { grid, gw, gh, W, H };
  }

  // Shared helper: serpentine error-diffusion weighted stipple points for TSP & Voronoi
  // Uses perceptual gamma (~2.2) because 2D triangulation / TSP line density scales as sqrt(point_density)!
  function sampleWeightedPoints(df, layer, stepMm, maxPoints, jitterFrac, gammaExp) {
    const W = df.widthMm, H = df.heightMm;
    const ch = layer.channel || "luma";
    const minT = (layer.minThresh ?? 8) / 100;
    const maxT = (layer.maxThresh ?? 100) / 100;
    const span = Math.max(0.05, maxT - minT);
    const gExp = typeof gammaExp === "number" ? gammaExp : 2.15;

    // Keep grid ultra-fine so 100% black patches can pack dense micro-triangles/TSP lines!
    const minStepForGrid = Math.sqrt((W * H) / 340000);
    const step = Math.max(0.08, stepMm, minStepForGrid);
    const cols = Math.max(8, Math.floor(W / step));
    const rows = Math.max(8, Math.floor(H / step));
    const offX = (W - (cols - 1) * step) * 0.5;
    const offY = (H - (rows - 1) * step) * 0.5;
    const buf = new Float32Array(cols * rows);

    let sumVal = 0;
    for (let y = 0; y < rows; y++) {
      const py = offY + y * step;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const px = offX + x * step;
        const d = df.sample(px, py, ch);
        if (inBand(d, minT, maxT)) {
          const vLin = (d - minT) / span;
          const v = Math.pow(vLin, gExp);
          buf[row + x] = v;
          sumVal += v;
        }
      }
    }

    // Only scale density down if actual dark pixel mass exceeds maxPoints (never starves white-bg drawings!)
    if (sumVal > maxPoints * 0.94) {
      const kScale = (maxPoints * 0.94) / sumVal;
      for (let i = 0; i < buf.length; i++) buf[i] *= kScale;
    }

    const pts = [];
    const jit = step * (jitterFrac || 0.28);
    for (let y = 0; y < rows; y++) {
      const ltr = (y & 1) === 0;
      const xStart = ltr ? 0 : cols - 1;
      const xEnd = ltr ? cols : -1;
      const xStep = ltr ? 1 : -1;
      const pyBase = offY + y * step;
      for (let x = xStart; x !== xEnd; x += xStep) {
        const idx = y * cols + x;
        const oldVal = buf[idx];
        const fire = oldVal >= 0.5 ? 1 : 0;
        const err = oldVal - fire;
        if (fire && pts.length < maxPoints) {
          const jx = (hash2D(x, y, 41) - 0.5) * jit;
          const jy = (hash2D(x, y, 89) - 0.5) * jit;
          const px = Math.max(0.1, Math.min(W - 0.1, offX + x * step + jx));
          const py = Math.max(0.1, Math.min(H - 0.1, pyBase + jy));
          pts.push([px, py]);
        }
        const xn = x + xStep;
        if (xn >= 0 && xn < cols) buf[idx + xStep] += err * (7 / 16);
        if (y + 1 < rows) {
          const nextRow = (y + 1) * cols;
          const xp = x - xStep;
          if (xp >= 0 && xp < cols) buf[nextRow + xp] += err * (3 / 16);
          buf[nextRow + x] += err * (5 / 16);
          if (xn >= 0 && xn < cols) buf[nextRow + xn] += err * (1 / 16);
        }
      }
    }
    return pts;
  }

  // =========================================================================
  // 1. RECTAS SUPERPUESTAS HD / HILORAMA (MULTI-ESCALA SIN LÍMITE ARTIFICIAL)
  // =========================================================================
  function genHilorama(df, layer, draftMult) {
    const isDraft = draftMult > 1;
    const W = df.widthMm, H = df.heightMm;
    const hiloMode = layer.genHiloMode || "superpuestas"; // superpuestas (default) | perimeter
    const unlimited = !!layer.genUnlimited;
    const rawLines = Math.max(500, Math.min(30000, parseInt(layer.genLines, 10) || 12000));
    const maxLenMm = Math.max(8, Math.min(140, parseFloat(layer.genMaxLen) || 38));
    const fade = Math.max(0.03, Math.min(0.25, typeof layer.genFade === "number" ? layer.genFade : 0.08));

    // --- MODE A: RECTAS SUPERPUESTAS HD (MILES DE LÍNEAS RECTAS LIBRES MULTI-ESCALA) ---
    if (hiloMode !== "perimeter") {
      const targetLines = unlimited
        ? (isDraft ? 4500 : 42000)
        : (isDraft ? Math.min(rawLines, 3200) : rawLines);

      const { grid: target, gw, gh } = buildToneGrid(df, layer, isDraft ? 180 : 300);
      const nPix = gw * gh;
      const rem = new Float32Array(target);
      const mmPerX = W / Math.max(1, gw - 1);
      const mmPerY = H / Math.max(1, gh - 1);
      const pxPerMm = 0.5 * ((gw - 1) / W + (gh - 1) / H);

      // Build active dark pixel pool (never wastes time in pure white margins!)
      let active = [];
      for (let i = 0; i < nPix; i++) {
        if (rem[i] > 0.04) active.push(i);
      }
      if (active.length === 0) return [];

      // Deterministic Fisher-Yates shuffle so seeds sample uniformly across the whole plate
      for (let i = active.length - 1; i > 0; i--) {
        const j = (hash2D(i, i ^ 19, 101) * (i + 1)) | 0;
        const tmp = active[i]; active[i] = active[j]; active[j] = tmp;
      }

      const polylines = [];
      const numAngles = isDraft ? 8 : 12;
      const angleStep = Math.PI / numAngles;
      const minLenPx = Math.max(2.0, 0.9 * pxPerMm);
      const maxLenPxBase = Math.max(6, maxLenMm * pxPerMm);
      const fadeEff = isDraft ? Math.min(0.22, fade * 1.65) : fade;

      let cursor = 0;
      let emptyStreak = 0;

      for (let iter = 0; iter < targetLines; iter++) {
        const aLen = active.length;
        if (aLen === 0) break;

        // Pick the darkest remaining pixel among 10 strided active candidates (O(1), full-plate coverage!)
        let seedIdx = -1;
        let seedVal = 0.035;
        const probes = 10;
        for (let p = 0; p < probes; p++) {
          const idx = active[(cursor + p * 997) % aLen];
          const rv = rem[idx];
          if (rv > seedVal) { seedVal = rv; seedIdx = idx; }
        }
        cursor = (cursor + 13) % aLen;

        if (seedIdx < 0) {
          emptyStreak++;
          if (emptyStreak >= 4) {
            // Compact finished pixels out of active pool
            const nextActive = [];
            for (let i = 0; i < aLen; i++) {
              if (rem[active[i]] > 0.035) nextActive.push(active[i]);
            }
            active = nextActive;
            cursor = 0;
            emptyStreak = 0;
            if (active.length === 0) break;
          }
          continue;
        }
        emptyStreak = 0;

        const sx = seedIdx % gw;
        const sy = (seedIdx / gw) | 0;

        // Multi-scale coarse -> medium -> fine line length budget
        let halfMaxPx;
        if (unlimited) {
          // Adaptive scale: long lines on dense remaining areas, crisp short lines as details emerge
          const scaleFrac = iter < 2500 ? 0.50 : iter < 9000 ? 0.26 : 0.14;
          halfMaxPx = Math.max(3, maxLenPxBase * scaleFrac);
        } else {
          const prog = iter / targetLines;
          const scaleFrac = prog < 0.20 ? 0.50 : prog < 0.60 ? 0.25 : 0.12;
          halfMaxPx = Math.max(3, maxLenPxBase * scaleFrac);
        }

        // Golden-ratio angle rotation per step -> ZERO artificial hatching grid!
        const baseAng = ((iter * 0.61803398875) % 1) * angleStep;

        let bestScore = -1;
        let bestX0 = sx, bestY0 = sy, bestX1 = sx, bestY1 = sy;

        for (let a = 0; a < numAngles; a++) {
          const ang = baseAng + a * angleStep;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);

          // Grow forward (+dir) until hitting white paper or satisfied pixels
          let fBestT = 0, fBestSum = 0, fSum = 0, fDry = 0;
          for (let t = 1; t <= halfMaxPx; t++) {
            const gx = (sx + dx * t + 0.5) | 0;
            const gy = (sy + dy * t + 0.5) | 0;
            if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) break;
            const pIdx = gy * gw + gx;
            if (target[pIdx] < 0.04) break; // strict white paper boundary!
            const rv = rem[pIdx];
            if (rv <= 0.01) {
              fDry++;
              fSum -= fadeEff * 0.6;
              if (fDry >= 2) break;
            } else {
              fDry = 0;
              fSum += rv;
              if (fSum > fBestSum) { fBestSum = fSum; fBestT = t; }
            }
          }

          // Grow backward (-dir) until hitting white paper or satisfied pixels
          let bBestT = 0, bBestSum = 0, bSum = 0, bDry = 0;
          for (let t = 1; t <= halfMaxPx; t++) {
            const gx = (sx - dx * t + 0.5) | 0;
            const gy = (sy - dy * t + 0.5) | 0;
            if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) break;
            const pIdx = gy * gw + gx;
            if (target[pIdx] < 0.04) break; // strict white paper boundary!
            const rv = rem[pIdx];
            if (rv <= 0.01) {
              bDry++;
              bSum -= fadeEff * 0.6;
              if (bDry >= 2) break;
            } else {
              bDry = 0;
              bSum += rv;
              if (bSum > bBestSum) { bBestSum = bSum; bBestT = t; }
            }
          }

          const totalLen = fBestT + bBestT;
          if (totalLen < minLenPx) continue;
          const totalSum = seedVal + fBestSum + bBestSum;
          const score = totalSum / Math.pow(totalLen + 1, 0.35);
          if (score > bestScore) {
            bestScore = score;
            bestX0 = sx - dx * bBestT;
            bestY0 = sy - dy * bBestT;
            bestX1 = sx + dx * fBestT;
            bestY1 = sy + dy * fBestT;
          }
        }

        if (bestScore <= 0) {
          // Tiny isolated dark speck -> draw a crisp short micro-stroke & clear pixel
          rem[seedIdx] = Math.max(0, rem[seedIdx] - fadeEff);
          continue;
        }

        // Subtract ink along winning straight line in rem[]
        const ldx = bestX1 - bestX0, ldy = bestY1 - bestY0;
        const steps = Math.max(2, Math.ceil(Math.hypot(ldx, ldy)));
        const ixStep = ldx / steps, iyStep = ldy / steps;
        let px = bestX0, py = bestY0;
        for (let k = 0; k <= steps; k++) {
          const gx = (px + 0.5) | 0;
          const gy = (py + 0.5) | 0;
          if (gx >= 0 && gx < gw && gy >= 0 && gy < gh) {
            const pIdx = gy * gw + gx;
            const nv = rem[pIdx] - fadeEff;
            rem[pIdx] = nv > -0.06 ? nv : -0.06;
          }
          px += ixStep;
          py += iyStep;
        }

        polylines.push([
          [bestX0 * mmPerX, bestY0 * mmPerY],
          [bestX1 * mmPerX, bestY1 * mmPerY],
        ]);
      }

      return polylines;
    }

    // --- MODE B: PERÍMETRO CLÁSICO (BORDE A BORDE — RECTÁNGULO / CÍRCULO / ÓVALO) ---
    const frame = layer.genFrame || "rect";
    const rawNails = Math.max(80, Math.min(360, parseInt(layer.genNails, 10) || 280));
    const N = isDraft ? Math.min(rawNails, 150) : rawNails;
    const perimBudget = unlimited
      ? (isDraft ? 1500 : 12000)
      : (isDraft ? Math.min(rawLines, 1200) : Math.min(rawLines, 12000));
    const alpha = fade;
    const halfAlpha = alpha * 0.5;

    const { grid: target, gw, gh } = buildToneGrid(df, layer, isDraft ? 150 : 240);
    const nPix = gw * gh;
    const invW = (gw - 1) / W, invH = (gh - 1) / H;

    const weight = new Float32Array(nPix);
    let bbMinX = gw - 1, bbMaxX = 0, bbMinY = gh - 1, bbMaxY = 0;
    for (let y = 0; y < gh; y++) {
      const y0 = y > 0 ? y - 1 : 0;
      const y2 = y < gh - 1 ? y + 1 : gh - 1;
      for (let x = 0; x < gw; x++) {
        const x0 = x > 0 ? x - 1 : 0;
        const x2 = x < gw - 1 ? x + 1 : gw - 1;
        const idx = y * gw + x;
        const e = Math.hypot(target[y * gw + x2] - target[y * gw + x0], target[y2 * gw + x] - target[y0 * gw + x]);
        const t = target[idx];
        if (t > 0.07) {
          if (x < bbMinX) bbMinX = x;
          if (x > bbMaxX) bbMaxX = x;
          if (y < bbMinY) bbMinY = y;
          if (y > bbMaxY) bbMaxY = y;
        }
        weight[idx] = (t < 0.22 ? 2.6 : 1.0) + e * 3.8;
      }
    }
    if (bbMaxX <= bbMinX + 4 || bbMaxY <= bbMinY + 4) {
      bbMinX = 0; bbMaxX = gw - 1; bbMinY = 0; bbMaxY = gh - 1;
    }

    const bx0 = (bbMinX / (gw - 1)) * W, bx1 = (bbMaxX / (gw - 1)) * W;
    const by0 = (bbMinY / (gh - 1)) * H, by1 = (bbMaxY / (gh - 1)) * H;
    const bw = Math.max(10, bx1 - bx0), bh = Math.max(10, by1 - by0);
    const cx = (bx0 + bx1) * 0.5, cy = (by0 + by1) * 0.5;

    const nailMmX = new Float32Array(N), nailMmY = new Float32Array(N);
    const nailGx = new Float32Array(N), nailGy = new Float32Array(N);
    if (frame === "circle") {
      const rad = Math.min(bw, bh) * 0.49;
      for (let i = 0; i < N; i++) {
        const a = (2 * Math.PI * i) / N;
        nailMmX[i] = cx + rad * Math.cos(a); nailMmY[i] = cy + rad * Math.sin(a);
      }
    } else if (frame === "oval") {
      const rx = bw * 0.49, ry = bh * 0.49;
      for (let i = 0; i < N; i++) {
        const a = (2 * Math.PI * i) / N;
        nailMmX[i] = cx + rx * Math.cos(a); nailMmY[i] = cy + ry * Math.sin(a);
      }
    } else {
      const perim = 2 * (bw + bh);
      for (let i = 0; i < N; i++) {
        const d = (i / N) * perim;
        let x, y;
        if (d < bw) { x = bx0 + d; y = by0; }
        else if (d < bw + bh) { x = bx1; y = by0 + (d - bw); }
        else if (d < 2 * bw + bh) { x = bx1 - (d - bw - bh); y = by1; }
        else { x = bx0; y = by1 - (d - 2 * bw - bh); }
        nailMmX[i] = x; nailMmY[i] = y;
      }
    }
    for (let i = 0; i < N; i++) {
      nailGx[i] = Math.max(0, Math.min(gw - 1, nailMmX[i] * invW));
      nailGy[i] = Math.max(0, Math.min(gh - 1, nailMmY[i] * invH));
    }

    const sim = new Float32Array(nPix);
    const sampleStride = isDraft ? 2.0 : 1.5;
    const minSkip = Math.max(5, Math.round(N * 0.035));
    const usedPair = new Set();
    const polylines = [];
    let cur = 0;
    let curChain = [[nailMmX[cur], nailMmY[cur]]];

    function scorePerim(a, b) {
      const x0 = nailGx[a], y0 = nailGy[a], x1 = nailGx[b], y1 = nailGy[b];
      const dx = x1 - x0, dy = y1 - y0;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) return -1e9;
      const steps = Math.max(4, (dist / sampleStride) | 0);
      const sx = dx / steps, sy = dy / steps;
      let sum = 0, px = x0, py = y0;
      for (let k = 0; k <= steps; k++) {
        const idx = ((py + 0.5) | 0) * gw + ((px + 0.5) | 0);
        const gain = (target[idx] - sim[idx]) - halfAlpha;
        sum += gain < 0 ? gain * weight[idx] * 1.35 : gain * weight[idx];
        px += sx; py += sy;
      }
      return sum / (steps + 1);
    }

    for (let iter = 0; iter < perimBudget; iter++) {
      let bestA = cur, bestB = -1, bestScore = 0.002;
      for (let cand = 0; cand < N; cand++) {
        const diff = Math.abs(cand - cur);
        if (diff < minSkip || N - diff < minSkip) continue;
        const pk = cur < cand ? cur * N + cand : cand * N + cur;
        if (usedPair.has(pk)) continue;
        const sc = scorePerim(cur, cand);
        if (sc > bestScore) { bestScore = sc; bestB = cand; }
      }
      if (bestB < 0 || (iter % 5 === 0 && bestScore < 0.14)) {
        const probes = isDraft ? 8 : 16;
        for (let p = 0; p < probes; p++) {
          const a = (iter * 37 + p * Math.floor(N / probes)) % N;
          for (let cand = 0; cand < N; cand += 2) {
            const diff = Math.abs(cand - a);
            if (diff < minSkip || N - diff < minSkip) continue;
            const pk = a < cand ? a * N + cand : cand * N + a;
            if (usedPair.has(pk)) continue;
            const sc = scorePerim(a, cand);
            if (sc > bestScore * 1.06) { bestScore = sc; bestA = a; bestB = cand; }
          }
        }
      }
      if (bestB < 0) break;

      const x0 = nailGx[bestA], y0 = nailGy[bestA], x1 = nailGx[bestB], y1 = nailGy[bestB];
      const dx = x1 - x0, dy = y1 - y0;
      const steps = Math.max(3, Math.ceil(Math.hypot(dx, dy)));
      const sx = dx / steps, sy = dy / steps;
      let px = x0, py = y0;
      for (let k = 0; k <= steps; k++) {
        const idx = ((py + 0.5) | 0) * gw + ((px + 0.5) | 0);
        const nv = sim[idx] + alpha;
        sim[idx] = nv < 1.35 ? nv : 1.35;
        px += sx; py += sy;
      }

      usedPair.add(bestA < bestB ? bestA * N + bestB : bestB * N + bestA);
      if (bestA !== cur) {
        if (curChain.length >= 2) polylines.push(curChain);
        curChain = [[nailMmX[bestA], nailMmY[bestA]], [nailMmX[bestB], nailMmY[bestB]]];
      } else {
        curChain.push([nailMmX[bestB], nailMmY[bestB]]);
      }
      cur = bestB;
    }
    if (curChain.length >= 2) polylines.push(curChain);
    return polylines;
  }

  // =========================================================================
  // 2. LÍNEA CONTINUA ÚNICA (TSP ART — 1 SOLO TRAZO SIN LEVANTAR EL LÁSER)
  // =========================================================================
  function genTspOneLine(df, layer, draftMult) {
    const isDraft = draftMult > 1;
    const W = df.widthMm, H = df.heightMm;
    const stepMm = Math.max(0.08, (layer.spacing || 0.42) * (draftMult || 1));
    const maxPts = isDraft ? 5200 : 42000;
    // Exponente 1.85 separa con mayor contraste 20-70 %; refuerzo triple cierra 80 < 90 < 100 %
    const pts = sampleWeightedPoints(df, layer, stepMm, maxPts, 0.90, 1.85);
    const ch = layer.channel || "luma";
    const baseLen = pts.length;
    const jit1 = stepMm * 0.38;
    const jit2 = stepMm * 0.30;
    const jit3 = stepMm * 0.22;
    const tryAdd = (x, y, a, r, minD) => {
      if (pts.length >= maxPts) return;
      const nx = Math.max(0.1, Math.min(W - 0.1, x + Math.cos(a) * r));
      const ny = Math.max(0.1, Math.min(H - 0.1, y + Math.sin(a) * r));
      if (df.sample(nx, ny, ch) > minD) pts.push([nx, ny]);
    };
    for (let i = 0; i < baseLen && pts.length < maxPts; i++) {
      const x = pts[i][0], y = pts[i][1];
      const d = df.sample(x, y, ch);
      if (d > 0.72) {
        const a = hash2D(i, 71, 19) * Math.PI * 2;
        tryAdd(x, y, a, jit1, 0.68);
        if (d > 0.85) tryAdd(x, y, a + 2.1, jit2, 0.82);
        if (d > 0.94) {
          tryAdd(x, y, a + 4.2, jit3, 0.91);
          tryAdd(x, y, a + 1.05, jit3 * 0.85, 0.91);
        }
      }
    }
    const n = pts.length;
    if (n < 2) return [];

    // Spatial-hash accelerated Nearest-Neighbor tour
    const cellSize = Math.max(1.5, Math.sqrt((W * H) / Math.max(16, n)) * 2.2);
    const cols = Math.max(1, Math.ceil(W / cellSize));
    const rows = Math.max(1, Math.ceil(H / cellSize));
    const buckets = new Array(cols * rows);
    for (let i = 0; i < n; i++) {
      const gx = Math.min(cols - 1, Math.max(0, (pts[i][0] / cellSize) | 0));
      const gy = Math.min(rows - 1, Math.max(0, (pts[i][1] / cellSize) | 0));
      const bIdx = gy * cols + gx;
      if (!buckets[bIdx]) buckets[bIdx] = [];
      buckets[bIdx].push(i);
    }

    const visited = new Uint8Array(n);
    const tour = new Int32Array(n);
    let cur = 0;
    visited[0] = 1;
    tour[0] = 0;

    for (let step = 1; step < n; step++) {
      const cx = pts[cur][0], cy = pts[cur][1];
      const gx0 = Math.min(cols - 1, Math.max(0, (cx / cellSize) | 0));
      const gy0 = Math.min(rows - 1, Math.max(0, (cy / cellSize) | 0));

      let best = -1, bestD2 = Infinity;
      const maxRing = Math.max(cols, rows);
      for (let ring = 0; ring <= maxRing; ring++) {
        const yMin = Math.max(0, gy0 - ring), yMax = Math.min(rows - 1, gy0 + ring);
        const xMin = Math.max(0, gx0 - ring), xMax = Math.min(cols - 1, gx0 + ring);
        for (let gy = yMin; gy <= yMax; gy++) {
          for (let gx = xMin; gx <= xMax; gx++) {
            if (ring > 0 && gy > yMin && gy < yMax && gx > xMin && gx < xMax) continue;
            const b = buckets[gy * cols + gx];
            if (!b) continue;
            for (let k = 0; k < b.length; k++) {
              const idx = b[k];
              if (visited[idx]) continue;
              const dx = pts[idx][0] - cx, dy = pts[idx][1] - cy;
              const d2 = dx * dx + dy * dy;
              if (d2 < bestD2) { bestD2 = d2; best = idx; }
            }
          }
        }
        if (best >= 0 && ring >= 1) break;
      }
      if (best < 0) break;
      visited[best] = 1;
      tour[step] = best;
      cur = best;
    }

    // 2-Opt Espacial O(N) usando la rejilla de buckets: descruza tanto cruces locales
    // como saltos diagonales largos separados por miles de nodos en el tour!
    const posOf = new Int32Array(n);
    for (let i = 0; i < n; i++) posOf[tour[i]] = i;

    const reverseSegment = (lInit, rInit) => {
      let l = lInit, r = rInit;
      while (l < r) {
        const tl = tour[l], tr = tour[r];
        tour[l] = tr;
        tour[r] = tl;
        posOf[tr] = l;
        posOf[tl] = r;
        l++;
        r--;
      }
    };

    const spatialPasses = isDraft ? 2 : 5;
    for (let p = 0; p < spatialPasses; p++) {
      let improved = false;
      for (let i = 0; i < n - 3; i++) {
        const aIdx = tour[i], bIdx = tour[i + 1];
        const a = pts[aIdx], b = pts[bIdx];
        const dab = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (dab < stepMm * 0.85 && p > 0) continue;

        const gx0 = Math.min(cols - 1, Math.max(0, (a[0] / cellSize) | 0));
        const gy0 = Math.min(rows - 1, Math.max(0, (a[1] / cellSize) | 0));
        const rad = dab > cellSize * 2.5 ? 2 : 1;

        let didSwap = false;
        for (let gy = Math.max(0, gy0 - rad); gy <= Math.min(rows - 1, gy0 + rad) && !didSwap; gy++) {
          for (let gx = Math.max(0, gx0 - rad); gx <= Math.min(cols - 1, gx0 + rad) && !didSwap; gx++) {
            const bk = buckets[gy * cols + gx];
            if (!bk) continue;
            for (let k = 0; k < bk.length; k++) {
              const cIdx = bk[k];
              const j = posOf[cIdx];
              if (j <= i + 1 || j >= n - 1) continue;
              const c = pts[cIdx], d = pts[tour[j + 1]];
              const curLen = dab + Math.hypot(d[0] - c[0], d[1] - c[1]);
              const newLen = Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(d[0] - b[0], d[1] - b[1]);
              if (newLen + 0.01 < curLen) {
                reverseSegment(i + 1, j);
                improved = true;
                didSwap = true;
                break;
              }
            }
          }
        }
      }
      if (!improved) break;
    }

    // Remate rápido 2-Opt local en ventana para pulir micro-cruces adyacentes
    const windowSize = isDraft ? 35 : 70;
    for (let p = 0; p < 2; p++) {
      let improved = false;
      for (let i = 0; i < n - 3; i++) {
        const a = pts[tour[i]], b = pts[tour[i + 1]];
        const dab = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const jMax = Math.min(n - 2, i + windowSize);
        for (let j = i + 2; j <= jMax; j++) {
          const c = pts[tour[j]], d = pts[tour[j + 1]];
          const curLen = dab + Math.hypot(d[0] - c[0], d[1] - c[1]);
          const newLen = Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(d[0] - b[0], d[1] - b[1]);
          if (newLen + 0.01 < curLen) {
            reverseSegment(i + 1, j);
            improved = true;
            break;
          }
        }
      }
      if (!improved) break;
    }

    const path = new Array(n);
    for (let i = 0; i < n; i++) path[i] = pts[tour[i]];
    return [path];
  }

  // =========================================================================
  // 3. MALLA DELAUNAY / VORONOI TONAL (BOWYER-WATSON + DUAL VORONOI)
  // =========================================================================
  function circumcircle(ax, ay, bx, by, cx, cy) {
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(d) < 1e-9) return null;
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
    const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
    const r2 = (ux - ax) * (ux - ax) + (uy - ay) * (uy - ay);
    return { x: ux, y: uy, r2 };
  }

  function genVoronoiNet(df, layer, draftMult) {
    const isDraft = draftMult > 1;
    const W = df.widthMm, H = df.heightMm;
    const ch = layer.channel || "luma";
    const minT = (layer.minThresh ?? 8) / 100;
    const subMode = layer.genSubMode || "delaunay"; // delaunay | voronoi
    const stepMm = Math.max(0.08, (layer.spacing || 0.72) * (draftMult || 1));
    const maxPts = isDraft ? 3200 : 22000;
    // Exponente 1.45 y densidad 0.62: preserva grises claros (10-30%) y comprime densamente los negros (80-100%)
    const pts = sampleWeightedPoints(df, layer, stepMm, maxPts, 0.62, 1.45);
    const n = pts.length;
    if (n < 3) return [];

    // Sort points by X so we can retire completed triangles (cx + r < px) -> O(N log N) speed!
    pts.sort((a, b) => a[0] - b[0]);

    // Super-triangle enclosing entire plate
    const M = Math.max(W, H) * 4;
    const allPts = pts.slice();
    const s0 = n, s1 = n + 1, s2 = n + 2;
    allPts.push([-M, -M], [W + 2 * M, -M], [W * 0.5, H + 2 * M]);

    const makeTri = (a, b, c) => {
      const cc = circumcircle(allPts[a][0], allPts[a][1], allPts[b][0], allPts[b][1], allPts[c][0], allPts[c][1]);
      return cc ? { a, b, c, cx: cc.x, cy: cc.y, r2: cc.r2, maxX: cc.x + Math.sqrt(cc.r2) + 1e-4 } : null;
    };

    let active = [makeTri(s0, s1, s2)];
    const completed = [];

    // Sweep-line Bowyer-Watson incremental Delaunay (fast even at 4,200+ sites!)
    for (let p = 0; p < n; p++) {
      const px = allPts[p][0], py = allPts[p][1];
      const bad = [];
      const nextActive = [];
      for (let t = 0; t < active.length; t++) {
        const tri = active[t];
        if (tri.maxX < px) {
          completed.push(tri);
          continue;
        }
        const dx = px - tri.cx, dy = py - tri.cy;
        if (dx * dx + dy * dy <= tri.r2 + 1e-7) bad.push(tri);
        else nextActive.push(tri);
      }

      const edgeCount = new Map();
      const addEdge = (u, v) => {
        const k = u < v ? `${u}_${v}` : `${v}_${u}`;
        const prev = edgeCount.get(k);
        if (prev) prev.cnt++;
        else edgeCount.set(k, { u, v, cnt: 1 });
      };
      for (let i = 0; i < bad.length; i++) {
        const t = bad[i];
        addEdge(t.a, t.b); addEdge(t.b, t.c); addEdge(t.c, t.a);
      }
      for (const e of edgeCount.values()) {
        if (e.cnt === 1) {
          const nt = makeTri(e.u, e.v, p);
          if (nt) nextActive.push(nt);
        }
      }
      active = nextActive;
    }

    const allTris = completed.concat(active);
    const validTris = [];
    for (let i = 0; i < allTris.length; i++) {
      const t = allTris[i];
      if (t.a < n && t.b < n && t.c < n) validTris.push(t);
    }

    const whiteCheckThresh = Math.max(0.03, minT * 0.60);

    // Helper: comprueba que la arista no cruce papel en blanco (muestreo multipunto)
    const edgeCrossesWhite = (x1, y1, x2, y2, len) => {
      const steps = len > stepMm * 3.0 ? 5 : 3;
      for (let s = 1; s <= steps; s++) {
        const f = s / (steps + 1);
        const sx = x1 + (x2 - x1) * f;
        const sy = y1 + (y2 - y1) * f;
        if (df.sample(sx, sy, ch) < whiteCheckThresh) return true;
      }
      return false;
    };

    // Helper: poda iterativa (2-core) para eliminar el 100 % de líneas sueltas (vértices de grado 1)
    const pruneDanglingEdges = (edges) => {
      if (edges.length === 0) return [];
      let current = edges;
      for (let iter = 0; iter < 12; iter++) {
        const deg = new Map();
        for (let i = 0; i < current.length; i++) {
          const [uKey, vKey] = current[i];
          deg.set(uKey, (deg.get(uKey) || 0) + 1);
          deg.set(vKey, (deg.get(vKey) || 0) + 1);
        }
        const next = [];
        for (let i = 0; i < current.length; i++) {
          const e = current[i];
          if ((deg.get(e[0]) || 0) >= 2 && (deg.get(e[1]) || 0) >= 2) {
            next.push(e);
          }
        }
        if (next.length === current.length) break;
        current = next;
      }
      return current.map((e) => [e[2], e[3]]);
    };

    if (subMode === "voronoi") {
      // Dual Voronoi: connect circumcenters of adjacent triangles sharing an edge
      const edgeToTri = new Map();
      const maxVorLen = Math.min(Math.max(stepMm * 4.0, 5.0), Math.min(W, H) * 0.075);
      const rawEdges = [];
      const quantKey = (x, y) => `${Math.round(x * 20)}_${Math.round(y * 20)}`;

      const linkEdge = (u, v, tri) => {
        const k = u < v ? `${u}_${v}` : `${v}_${u}`;
        const other = edgeToTri.get(k);
        if (other) {
          const x1 = Math.max(0, Math.min(W, other.cx));
          const y1 = Math.max(0, Math.min(H, other.cy));
          const x2 = Math.max(0, Math.min(W, tri.cx));
          const y2 = Math.max(0, Math.min(H, tri.cy));
          const len = Math.hypot(x2 - x1, y2 - y1);
          if (len >= 0.12 && len <= maxVorLen) {
            if (!edgeCrossesWhite(x1, y1, x2, y2, len)) {
              rawEdges.push([quantKey(x1, y1), quantKey(x2, y2), [x1, y1], [x2, y2]]);
            }
          }
        } else {
          edgeToTri.set(k, tri);
        }
      };
      for (let i = 0; i < validTris.length; i++) {
        const t = validTris[i];
        linkEdge(t.a, t.b, t);
        linkEdge(t.b, t.c, t);
        linkEdge(t.c, t.a, t);
      }
      return pruneDanglingEdges(rawEdges);
    } else {
      // Alpha-Shape Delaunay estricto + poda 2-core (cero puentes sobre blanco y cero líneas sueltas)
      const seen = new Set();
      const maxEdgeLen = Math.min(Math.max(stepMm * 3.8, 4.5), Math.min(W, H) * 0.065);
      const rawEdges = [];
      const emitEdge = (u, v) => {
        const k = u < v ? `${u}_${v}` : `${v}_${u}`;
        if (seen.has(k)) return;
        seen.add(k);
        const p1 = allPts[u], p2 = allPts[v];
        const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
        if (len > maxEdgeLen) return;
        if (len > stepMm * 1.45 && edgeCrossesWhite(p1[0], p1[1], p2[0], p2[1], len)) return;
        rawEdges.push([u, v, p1, p2]);
      };
      for (let i = 0; i < validTris.length; i++) {
        const t = validTris[i];
        emitEdge(t.a, t.b);
        emitEdge(t.b, t.c);
        emitEdge(t.c, t.a);
      }
      return pruneDanglingEdges(rawEdges);
    }
  }

  // =========================================================================
  // 4. GARABATO CONTINUO (SCRIBBLE ART / PUNTA SECA LIBRE HD)
  // =========================================================================
  function genScribbleWalk(df, layer, draftMult) {
    const isDraft = draftMult > 1;
    const { grid: target, gw, gh, W, H } = buildToneGrid(df, layer, isDraft ? 170 : 280);
    const rem = new Float32Array(target);
    const invW = (gw - 1) / W, invH = (gh - 1) / H;

    const spacing = Math.max(0.05, Math.min(2.0, layer.spacing || 0.35)) * (draftMult || 1);
    const stepLenMm = Math.max(0.35, Math.min(4.2, spacing * 3.0));
    const maxSteps = isDraft
      ? 6000
      : Math.min(40000, Math.max(6000, Math.round((W * H) / (spacing * spacing * 0.9))));
    // Fine per-step ink subtraction so dark seeds/shadows receive multiple rich scribble loops!
    const fade = isDraft ? 0.16 : 0.095;

    // Maintain a shuffled active dark pixel pool so jumps to new dark pockets are O(1)
    let active = [];
    for (let i = 0; i < rem.length; i++) {
      if (rem[i] > 0.05) active.push(i);
    }
    if (active.length === 0) return [];
    for (let i = active.length - 1; i > 0; i--) {
      const j = (hash2D(i, i ^ 23, 67) * (i + 1)) | 0;
      const tmp = active[i]; active[i] = active[j]; active[j] = tmp;
    }
    let aCursor = 0;

    function pickNextDarkSeed() {
      let bestI = -1, bestVal = 0.06;
      const aLen = active.length;
      if (aLen === 0) return -1;
      for (let p = 0; p < 18; p++) {
        const idx = active[(aCursor + p * 733) % aLen];
        if (rem[idx] > bestVal) { bestVal = rem[idx]; bestI = idx; }
      }
      aCursor = (aCursor + 19) % aLen;
      if (bestI >= 0) return bestI;
      // Compact finished pixels and retry once
      const nextA = [];
      for (let i = 0; i < aLen; i++) {
        if (rem[active[i]] > 0.06) nextA.push(active[i]);
      }
      active = nextA;
      aCursor = 0;
      if (active.length === 0) return -1;
      let mxI = active[0], mxV = rem[mxI];
      for (let i = 1; i < Math.min(active.length, 40); i++) {
        if (rem[active[i]] > mxV) { mxV = rem[active[i]]; mxI = active[i]; }
      }
      return mxV > 0.06 ? mxI : -1;
    }

    const firstIdx = pickNextDarkSeed();
    if (firstIdx < 0) return [];

    let cx = ((firstIdx % gw) / (gw - 1)) * W;
    let cy = (((firstIdx / gw) | 0) / (gh - 1)) * H;
    let prevAng = 0;
    const polylines = [];
    let curPath = [[cx, cy]];
    const dirs = isDraft ? 14 : 20;

    for (let s = 0; s < maxSteps; s++) {
      let bestAng = prevAng;
      let bestNx = cx, bestNy = cy;
      let bestScore = 0.025;

      for (let k = 0; k < dirs; k++) {
        const ang = (k / dirs) * Math.PI * 2 + (hash2D(s, k, 53) - 0.5) * 0.28;
        const nx = cx + Math.cos(ang) * stepLenMm;
        const ny = cy + Math.sin(ang) * stepLenMm;
        if (nx < 0.1 || nx > W - 0.1 || ny < 0.1 || ny > H - 0.1) continue;

        let sum = 0;
        let hitWhite = false;
        for (let t = 1; t <= 4; t++) {
          const frac = t * 0.25;
          const sx = ((cx + (nx - cx) * frac) * invW) | 0;
          const sy = ((cy + (ny - cy) * frac) * invH) | 0;
          const pIdx = sy * gw + sx;
          if (target[pIdx] < 0.04) { hitWhite = true; break; }
          sum += rem[pIdx];
        }
        if (hitWhite) continue;

        // Fluid drypoint momentum: favors gentle curving loops over sharp zigzags
        const align = Math.cos(ang - prevAng);
        const score = (sum * 0.25) * (0.82 + 0.18 * align);
        if (score > bestScore) {
          bestScore = score;
          bestAng = ang;
          bestNx = nx;
          bestNy = ny;
        }
      }

      if (bestScore <= 0.025) {
        if (curPath.length >= 2) polylines.push(smoothChaikin(curPath, 1));
        curPath = [];
        const nextIdx = pickNextDarkSeed();
        if (nextIdx < 0) break;
        cx = ((nextIdx % gw) / (gw - 1)) * W;
        cy = (((nextIdx / gw) | 0) / (gh - 1)) * H;
        curPath.push([cx, cy]);
        continue;
      }

      // Exact 1px ink subtraction along step (builds dense layered scribbles in deep blacks!)
      const subSteps = Math.max(3, Math.ceil(stepLenMm * Math.max(invW, invH)));
      for (let t = 0; t <= subSteps; t++) {
        const frac = t / subSteps;
        const gx = Math.min(gw - 1, Math.max(0, ((cx + (bestNx - cx) * frac) * invW) | 0));
        const gy = Math.min(gh - 1, Math.max(0, ((cy + (bestNy - cy) * frac) * invH) | 0));
        const nv = rem[gy * gw + gx] - fade;
        rem[gy * gw + gx] = nv > 0 ? nv : 0;
      }

      cx = bestNx; cy = bestNy; prevAng = bestAng;
      curPath.push([cx, cy]);
    }

    if (curPath.length >= 2) polylines.push(smoothChaikin(curPath, 1));
    return polylines;
  }

  // =========================================================================
  // 5. CURVA DE HILBERT ADAPTATIVA HD (LABERINTO CONTINUO SIN CRUCES)
  // =========================================================================
  function genHilbertAdaptive(df, layer, draftMult) {
    const isDraft = draftMult > 1;
    const W = df.widthMm, H = df.heightMm;
    const ch = layer.channel || "luma";
    const minT = (layer.minThresh ?? 8) / 100;
    const maxT = (layer.maxThresh ?? 100) / 100;
    const span = Math.max(0.05, maxT - minT);

    // Real mathematical Hilbert order 7..10 (128x128 .. 1024x1024) + real tonal density 25%..100%
    const rawMaxDepth = Math.max(7, Math.min(10, parseInt(layer.genDepth, 10) || 9));
    const hilbBias = Math.max(25, Math.min(100, parseInt(layer.genHilbBias, 10) || 65));
    const normBias = (hilbBias - 25) / 75; // 0 (open/airy) .. 1 (dense/detailed)
    let maxDepth = isDraft ? Math.min(rawMaxDepth, 7) : rawMaxDepth;

    // Quick coarse dark-area estimate (64x64) so depth 10 only runs when dark area fits safely (< ~300k pts)
    if (!isDraft && maxDepth >= 10) {
      let darkCnt = 0;
      const probe = 64;
      for (let py = 0; py < probe; py++) {
        const yMm = ((py + 0.5) / probe) * H;
        for (let px = 0; px < probe; px++) {
          const xMm = ((px + 0.5) / probe) * W;
          const d = df.sample(xMm, yMm, ch);
          if (inBand(d, minT, maxT) && (d - minT) / span > 0.25) darkCnt++;
        }
      }
      if (darkCnt / (probe * probe) > 0.58) maxDepth = 9;
    }
    const minDepth = Math.min(5, maxDepth - 2);

    // Build BOTH Summed-Area Table (avg darkness) AND MIP-pyramid (max darkness) on square domain
    // so crisp thin lines/leaves on white paper ALWAYS subdivide instead of averaging out to white!
    const side = Math.max(W, H);
    const ox = (W - side) * 0.5;
    const oy = (H - side) * 0.5;
    const res = 1 << maxDepth; // exact power of 2 (e.g. 256 for depth 8, 512 for depth 9)
    const sat = new Float64Array((res + 1) * (res + 1));
    const maxMip = new Array(maxDepth + 1);
    const baseMax = new Float32Array(res * res);

    for (let y = 0; y < res; y++) {
      const py = oy + ((y + 0.5) / res) * side;
      let rowSum = 0;
      const rCur = (y + 1) * (res + 1);
      const rPrev = y * (res + 1);
      const bRow = y * res;
      for (let x = 0; x < res; x++) {
        const px = ox + ((x + 0.5) / res) * side;
        let v = 0;
        if (px >= 0 && px <= W && py >= 0 && py <= H) {
          const d = df.sample(px, py, ch);
          if (inBand(d, minT, maxT)) v = (d - minT) / span;
        }
        baseMax[bRow + x] = v;
        rowSum += v;
        sat[rCur + x + 1] = sat[rPrev + x + 1] + rowSum;
      }
    }

    // Build max MIP pyramid from depth `maxDepth` up to `0` in O(N) time
    maxMip[maxDepth] = baseMax;
    for (let d = maxDepth - 1; d >= 0; d--) {
      const sz = 1 << d;
      const prevSz = sz << 1;
      const prev = maxMip[d + 1];
      const curArr = new Float32Array(sz * sz);
      for (let y = 0; y < sz; y++) {
        const py = y << 1;
        for (let x = 0; x < sz; x++) {
          const px = x << 1;
          const m1 = prev[py * prevSz + px];
          const m2 = prev[py * prevSz + px + 1];
          const m3 = prev[(py + 1) * prevSz + px];
          const m4 = prev[(py + 1) * prevSz + px + 1];
          curArr[y * sz + x] = Math.max(m1, m2, m3, m4);
        }
      }
      maxMip[d] = curArr;
    }

    function cellStats(x0, y0, cellSize, depth) {
      const ix0 = Math.max(0, Math.min(res - 1, Math.round(((x0 - ox) / side) * res)));
      const iy0 = Math.max(0, Math.min(res - 1, Math.round(((y0 - oy) / side) * res)));
      const spanPx = Math.max(1, 1 << (maxDepth - depth));
      const ix1 = Math.min(res, ix0 + spanPx);
      const iy1 = Math.min(res, iy0 + spanPx);
      const area = (ix1 - ix0) * (iy1 - iy0);
      const avg = area > 0
        ? (sat[iy1 * (res + 1) + ix1] - sat[iy0 * (res + 1) + ix1] - sat[iy1 * (res + 1) + ix0] + sat[iy0 * (res + 1) + ix0]) / area
        : 0;
      const mipSz = 1 << depth;
      const mx = Math.min(mipSz - 1, Math.max(0, ix0 >> (maxDepth - depth)));
      const my = Math.min(mipSz - 1, Math.max(0, iy0 >> (maxDepth - depth)));
      const peak = maxMip[depth][my * mipSz + mx];
      return { avg, peak };
    }

    const polylines = [];
    let cur = [];

    function pushPoint(px, py) {
      if (px >= 0 && px <= W && py >= 0 && py <= H) {
        cur.push([px, py]);
      } else if (cur.length >= 2) {
        polylines.push(cur);
        cur = [];
      } else {
        cur = [];
      }
    }

    function hilbert(x, y, xi, xj, yi, yj, depth) {
      const xMin = Math.min(x, x + xi, x + yi, x + xi + yi);
      const yMin = Math.min(y, y + xj, y + yj, y + xj + yj);
      const cellSize = Math.max(Math.abs(xi) + Math.abs(yi), Math.abs(xj) + Math.abs(yj));

      if (xMin + cellSize < 0 || xMin > W || yMin + cellSize < 0 || yMin > H) return;

      const { avg, peak } = cellStats(xMin, yMin, cellSize, depth);
      // Skip completely pure-white subtrees immediately!
      if (peak < 0.03) {
        if (cur.length >= 2) { polylines.push(cur); cur = []; }
        else cur = [];
        return;
      }

      // Spread Hilbert subdivision depths evenly across the FULL 10% -> 100% tonal scale!
      // `normBias` (25%..100%) shifts subdivision sensitivity without ever collapsing into unreadable blocks.
      const fracNext = (depth - minDepth + 1) / Math.max(1, maxDepth - minDepth);
      const reqTone = 0.04 + Math.pow(fracNext, 1.32) * (0.92 - normBias * 0.26);
      // Edge-boost on crisp thin ink lines over white (not on uniform midtone patches!)
      const hasDetailEdge = avg < 0.35 && (peak - avg) > (0.32 - normBias * 0.14) && depth < maxDepth - 1;
      const needSubdivide =
        depth < minDepth ||
        (depth < maxDepth && (avg >= reqTone || hasDetailEdge));

      if (!needSubdivide) {
        const cx = x + (xi + yi) * 0.5;
        const cy = y + (xj + yj) * 0.5;
        if (avg > 0.035 || peak > 0.25) {
          pushPoint(cx, cy);
        } else if (cur.length >= 2) {
          polylines.push(cur);
          cur = [];
        } else {
          cur = [];
        }
        return;
      }

      const hxi = xi * 0.5, hxj = xj * 0.5;
      const hyi = yi * 0.5, hyj = yj * 0.5;
      hilbert(x, y, hyi, hyj, hxi, hxj, depth + 1);
      hilbert(x + hxi, y + hxj, hxi, hxj, hyi, hyj, depth + 1);
      hilbert(x + hxi + hyi, y + hxj + hyj, hxi, hxj, hyi, hyj, depth + 1);
      hilbert(x + hxi + yi, y + hxj + yj, -hyi, -hyj, -hxi, -hxj, depth + 1);
    }

    hilbert(ox, oy, side, 0, 0, side, 0);
    if (cur.length >= 2) polylines.push(cur);
    return polylines;
  }

  global.GenerativeEngine = {
    genHilorama,
    genTspOneLine,
    genVoronoiNet,
    genScribbleWalk,
    genHilbertAdaptive,
  };
})(window);
