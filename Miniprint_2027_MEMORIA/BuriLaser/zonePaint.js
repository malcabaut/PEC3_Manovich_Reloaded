/**
 * GrabadoLáser Vector Studio V3 — Workshop Varnish, Tone Retouch & Whole-Stroke Zone Module (100% Offline)
 * Codes inside Uint8Array zone mask:
 *   0 = Neutral / Unassigned (auto-maps to Zona C when Zona A or B is painted)
 *   1 = Zona A · Fondo / Cielo ("bg" -> Cian)
 *   2 = Zona B · Reserva / Detalle ("face" -> Ámbar)
 *   3 = Zona C · Principal / Densa ("garment" -> Violeta)
 *
 * Includes `toneData` Int8Array (-100..+100) for direct Brush Lighten (☀️) / Darken (🌑) retouching
 * and Whole-Stroke snapping so touching any vector stroke paints/selects the entire stroke without half-cuts.
 */
(function (global) {
  "use strict";

  const ZONE_NONE = 0;
  const ZONE_A = 1;
  const ZONE_B = 2;
  const ZONE_C = 3;

  function createMaskBuffer(w, h) {
    const bw = Math.max(32, Math.round(w));
    const bh = Math.max(32, Math.round(h));
    return {
      w: bw,
      h: bh,
      data: new Uint8Array(bw * bh),
      toneData: new Int8Array(bw * bh), // -100 (oscurecer) .. +100 (aclarar)
      history: [],
    };
  }

  function resizeMaskBuffer(oldBuf, newW, newH) {
    const nw = Math.max(32, Math.round(newW));
    const nh = Math.max(32, Math.round(newH));
    if (!oldBuf) return createMaskBuffer(nw, nh);
    if (oldBuf.w === nw && oldBuf.h === nh) return oldBuf;

    const dst = new Uint8Array(nw * nh);
    const dstTone = new Int8Array(nw * nh);
    const ow = oldBuf.w, oh = oldBuf.h;
    const od = oldBuf.data;
    const ot = oldBuf.toneData;
    for (let y = 0; y < nh; y++) {
      const sy = Math.min(oh - 1, Math.floor((y * oh) / nh));
      for (let x = 0; x < nw; x++) {
        const sx = Math.min(ow - 1, Math.floor((x * ow) / nw));
        const si = sy * ow + sx;
        const di = y * nw + x;
        dst[di] = od[si];
        if (ot) dstTone[di] = ot[si];
      }
    }
    return { w: nw, h: nh, data: dst, toneData: dstTone, history: [] };
  }

  function pushHistory(buf) {
    if (!buf) return;
    buf.history.push({
      data: new Uint8Array(buf.data),
      toneData: new Int8Array(buf.toneData),
    });
    if (buf.history.length > 25) buf.history.shift();
  }

  function undo(buf) {
    if (!buf || !buf.history.length) return false;
    const snap = buf.history.pop();
    buf.data.set(snap.data);
    if (snap.toneData && buf.toneData) buf.toneData.set(snap.toneData);
    return true;
  }

  function getStats(buf) {
    const counts = [0, 0, 0, 0];
    let hasTone = false;
    if (!buf) return { counts, hasAnyPaint: false, hasBg: false, hasFace: false, hasGarment: false, hasTone: false };
    const d = buf.data;
    const td = buf.toneData;
    for (let i = 0; i < d.length; i++) {
      const v = d[i];
      if (v <= 3) counts[v]++;
      if (td && td[i] !== 0) hasTone = true;
    }
    const hasBg = counts[ZONE_A] > 0;
    const hasFace = counts[ZONE_B] > 0;
    const hasGarment = counts[ZONE_C] > 0;
    return {
      counts,
      hasAnyPaint: hasBg || hasFace || hasGarment,
      hasBg,
      hasFace,
      hasGarment,
      hasTone,
    };
  }

  function clearMask(buf) {
    if (!buf) return;
    pushHistory(buf);
    buf.data.fill(ZONE_NONE);
    if (buf.toneData) buf.toneData.fill(0);
  }

  // Swaps Zona A <-> Neutral/Zona C while keeping Zona B intact
  function invertBgMask(buf) {
    if (!buf) return;
    pushHistory(buf);
    const d = buf.data;
    for (let i = 0; i < d.length; i++) {
      if (d[i] === ZONE_A) d[i] = ZONE_NONE;
      else if (d[i] === ZONE_NONE || d[i] === ZONE_C) d[i] = ZONE_A;
    }
  }

  function paintBrushStroke(buf, x0Norm, y0Norm, x1Norm, y1Norm, radiusXNorm, zoneCode) {
    if (!buf) return;
    const w = buf.w, h = buf.h;
    const d = buf.data;
    const rPx = Math.max(1.5, radiusXNorm * w);
    const r2 = rPx * rPx;

    const ax = x0Norm * w, ay = y0Norm * h;
    const bx = x1Norm * w, by = y1Norm * h;
    const dist = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, rPx * 0.3)));

    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 0 : s / steps;
      const cx = ax + (bx - ax) * t;
      const cy = ay + (by - ay) * t;
      const xMin = Math.max(0, Math.floor(cx - rPx));
      const xMax = Math.min(w - 1, Math.ceil(cx + rPx));
      const yMin = Math.max(0, Math.floor(cy - rPx));
      const yMax = Math.min(h - 1, Math.ceil(cy + rPx));

      for (let y = yMin; y <= yMax; y++) {
        const dy = y - cy;
        const row = y * w;
        for (let x = xMin; x <= xMax; x++) {
          const dx = x - cx;
          if (dx * dx + dy * dy <= r2) {
            d[row + x] = zoneCode;
          }
        }
      }
    }
  }

  // Soft Workshop Brush for direct Image Lighten (+delta) / Darken (-delta) or Erase Tone (0)
  function paintToneStroke(buf, x0Norm, y0Norm, x1Norm, y1Norm, radiusXNorm, deltaPerStep, eraseMode) {
    if (!buf || !buf.toneData) return;
    const w = buf.w, h = buf.h;
    const td = buf.toneData;
    const rPx = Math.max(2, radiusXNorm * w);
    const r2 = rPx * rPx;

    const ax = x0Norm * w, ay = y0Norm * h;
    const bx = x1Norm * w, by = y1Norm * h;
    const dist = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1.5, rPx * 0.35)));

    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 0 : s / steps;
      const cx = ax + (bx - ax) * t;
      const cy = ay + (by - ay) * t;
      const xMin = Math.max(0, Math.floor(cx - rPx));
      const xMax = Math.min(w - 1, Math.ceil(cx + rPx));
      const yMin = Math.max(0, Math.floor(cy - rPx));
      const yMax = Math.min(h - 1, Math.ceil(cy + rPx));

      for (let y = yMin; y <= yMax; y++) {
        const dy = y - cy;
        const row = y * w;
        for (let x = xMin; x <= xMax; x++) {
          const dx = x - cx;
          const dSq = dx * dx + dy * dy;
          if (dSq <= r2) {
            const idx = row + x;
            if (eraseMode) {
              td[idx] = 0;
            } else {
              const falloff = 1 - Math.sqrt(dSq) / rPx;
              const nextVal = td[idx] + deltaPerStep * falloff;
              td[idx] = Math.max(-100, Math.min(100, Math.round(nextVal)));
            }
          }
        }
      }
    }
  }

  // Paint the ENTIRE polyline path onto the mask buffer when a user touches part of a stroke!
  function snapZoneToTouchedStrokes(buf, polylines, widthMm, heightMm, cxNorm, cyNorm, radiusXNorm, zoneCode, mirrorX) {
    if (!buf || !polylines || !polylines.length) return 0;
    const txMm = (mirrorX ? (1 - cxNorm) : cxNorm) * widthMm;
    const tyMm = cyNorm * heightMm;
    const tolMm = Math.max(0.8, radiusXNorm * widthMm);
    const tolSq = tolMm * tolMm;

    let snappedCount = 0;
    const brushRadNorm = Math.max(0.0045, 0.55 / Math.max(10, widthMm));

    for (let i = 0; i < polylines.length; i++) {
      const pl = polylines[i];
      if (!pl || pl.length < 2) continue;
      let touched = false;
      for (let j = 0; j < pl.length; j++) {
        const dx = pl[j][0] - txMm;
        const dy = pl[j][1] - tyMm;
        if (dx * dx + dy * dy <= tolSq) {
          touched = true;
          break;
        }
      }
      if (!touched) continue;

      snappedCount++;
      for (let j = 1; j < pl.length; j++) {
        const x0 = mirrorX ? 1 - pl[j - 1][0] / widthMm : pl[j - 1][0] / widthMm;
        const y0 = pl[j - 1][1] / heightMm;
        const x1 = mirrorX ? 1 - pl[j][0] / widthMm : pl[j][0] / widthMm;
        const y1 = pl[j][1] / heightMm;
        paintBrushStroke(buf, x0, y0, x1, y1, brushRadNorm, zoneCode);
      }
    }
    return snappedCount;
  }

  // Smooths tiny 1px pinholes inside a newly filled mask so regions are never left half-spotted
  function sealSmallHolesInMask(buf, zoneCode) {
    const w = buf.w, h = buf.h, d = buf.data;
    const copy = new Uint8Array(d);
    for (let y = 1; y < h - 1; y++) {
      const r = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = r + x;
        if (copy[idx] === zoneCode) continue;
        let sameN = 0;
        if (copy[idx - 1] === zoneCode) sameN++;
        if (copy[idx + 1] === zoneCode) sameN++;
        if (copy[idx - w] === zoneCode) sameN++;
        if (copy[idx + w] === zoneCode) sameN++;
        if (sameN >= 3) d[idx] = zoneCode;
      }
    }
  }

  // Iterative BFS Flood Fill over darkness/luma array [0..1]
  function magicWandFill(buf, lumArray, lw, lh, startXNorm, startYNorm, tolerancePct, zoneCode, mirrorX) {
    if (!buf || !lumArray) return 0;
    pushHistory(buf);

    const w = buf.w, h = buf.h;
    const d = buf.data;
    const sx = Math.max(0, Math.min(w - 1, Math.round(startXNorm * (w - 1))));
    const sy = Math.max(0, Math.min(h - 1, Math.round(startYNorm * (h - 1))));

    const sampleLum = (bx, by) => {
      const lx = Math.min(lw - 1, Math.max(0, Math.round((bx / Math.max(1, w - 1)) * (lw - 1))));
      const ly = Math.min(lh - 1, Math.max(0, Math.round((by / Math.max(1, h - 1)) * (lh - 1))));
      return lumArray[ly * lw + lx];
    };

    const seedLum = sampleLum(sx, sy);
    const tol = Math.max(0.02, Math.min(0.65, (tolerancePct || 18) / 100));
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0, tail = 0;

    const startIdx = sy * w + sx;
    visited[startIdx] = 1;
    queue[tail++] = startIdx;

    let filled = 0;
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx / w) | 0;
      const writeX = mirrorX ? (w - 1 - x) : x;
      d[y * w + writeX] = zoneCode;
      filled++;

      const curL = sampleLum(x, y);
      const tryN = (nx, ny) => {
        const ni = ny * w + nx;
        if (visited[ni]) return;
        visited[ni] = 1;
        const nl = sampleLum(nx, ny);
        if (Math.abs(nl - seedLum) <= tol && Math.abs(nl - curL) <= tol * 0.72) {
          queue[tail++] = ni;
        }
      };
      if (x > 0) tryN(x - 1, y);
      if (x < w - 1) tryN(x + 1, y);
      if (y > 0) tryN(x, y - 1);
      if (y < h - 1) tryN(x, y + 1);
    }

    sealSmallHolesInMask(buf, zoneCode);
    return filled;
  }

  // Fast 1-click border-connected background separation (zero AI)
  function autoBackgroundFromBorders(buf, lumArray, lw, lh, tolerancePct, mirrorX) {
    if (!buf || !lumArray) return 0;
    pushHistory(buf);

    const w = buf.w, h = buf.h;
    const d = buf.data;
    const sampleLum = (bx, by) => {
      const lx = Math.min(lw - 1, Math.max(0, Math.round((bx / Math.max(1, w - 1)) * (lw - 1))));
      const ly = Math.min(lh - 1, Math.max(0, Math.round((by / Math.max(1, h - 1)) * (lh - 1))));
      return lumArray[ly * lw + lx];
    };

    const borderSamples = [];
    for (let x = 0; x < w; x += Math.max(1, (w / 40) | 0)) {
      borderSamples.push(sampleLum(x, 1), sampleLum(x, h - 2));
    }
    for (let y = 0; y < h; y += Math.max(1, (h / 40) | 0)) {
      borderSamples.push(sampleLum(1, y), sampleLum(w - 2, y));
    }
    borderSamples.sort((a, b) => a - b);
    const refLum = borderSamples[Math.floor(borderSamples.length * 0.45)] || 0.2;

    const tol = Math.max(0.05, Math.min(0.6, (tolerancePct || 20) / 100));
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0, tail = 0;

    const seedIfMatch = (x, y) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      visited[idx] = 1;
      if (Math.abs(sampleLum(x, y) - refLum) <= tol) queue[tail++] = idx;
    };

    for (let x = 0; x < w; x++) { seedIfMatch(x, 0); seedIfMatch(x, h - 1); }
    for (let y = 1; y < h - 1; y++) { seedIfMatch(0, y); seedIfMatch(w - 1, y); }

    let filled = 0;
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx / w) | 0;
      const writeX = mirrorX ? (w - 1 - x) : x;
      const writeIdx = y * w + writeX;
      if (d[writeIdx] !== ZONE_B) {
        d[writeIdx] = ZONE_A;
        filled++;
      }
      const curL = sampleLum(x, y);
      const tryN = (nx, ny) => {
        const ni = ny * w + nx;
        if (visited[ni]) return;
        visited[ni] = 1;
        const nl = sampleLum(nx, ny);
        if (Math.abs(nl - refLum) <= tol && Math.abs(nl - curL) <= tol * 0.65) {
          queue[tail++] = ni;
        }
      };
      if (x > 0) tryN(x - 1, y);
      if (x < w - 1) tryN(x + 1, y);
      if (y > 0) tryN(x, y - 1);
      if (y < h - 1) tryN(x, y + 1);
    }

    sealSmallHolesInMask(buf, ZONE_A);
    return filled;
  }

  function renderOverlayToCanvas(buf, outCanvas, mirrorX, showZones, showTone) {
    if (!buf || !outCanvas) return;
    const w = buf.w, h = buf.h;
    if (outCanvas.width !== w || outCanvas.height !== h) {
      outCanvas.width = w;
      outCanvas.height = h;
    }
    const ctx = outCanvas.getContext("2d");
    const imgData = ctx.createImageData(w, h);
    const od = imgData.data;
    const d = buf.data;
    const td = buf.toneData;

    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const srcX = mirrorX ? (w - 1 - x) : x;
        const idx = row + srcX;
        const code = showZones ? d[idx] : 0;
        const tone = showTone && td ? td[idx] : 0;
        const p = (row + x) * 4;

        let r = 0, g = 0, b = 0, a = 0;
        if (code === ZONE_A) {
          r = 56; g = 189; b = 248; a = 90;       // Cian: Zona A (Fondo)
        } else if (code === ZONE_B) {
          r = 245; g = 158; b = 11; a = 112;      // Ámbar: Zona B (Reserva)
        } else if (code === ZONE_C) {
          r = 167; g = 139; b = 250; a = 98;      // Violeta: Zona C (Principal)
        }

        if (tone > 4) {
          // Luz blanca / amarillenta sutil para pincel Aclarar
          const ta = Math.min(120, Math.round(tone * 1.1));
          if (a === 0) { r = 254; g = 249; b = 195; a = ta; }
          else { r = Math.min(255, r + 60); g = Math.min(255, g + 50); a = Math.max(a, ta); }
        } else if (tone < -4) {
          // Sombra verde-esmeralda o grafito para pincel Oscurecer
          const ta = Math.min(130, Math.round(-tone * 1.15));
          if (a === 0) { r = 16; g = 185; b = 129; a = ta; }
          else { b = Math.min(255, b + 50); a = Math.max(a, ta); }
        }

        od[p] = r; od[p + 1] = g; od[p + 2] = b; od[p + 3] = a;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  global.ZonePaint = {
    ZONE_NONE,
    ZONE_A,
    ZONE_B,
    ZONE_C,
    // Backward-compatible aliases
    ZONE_BG: ZONE_A,
    ZONE_FACE: ZONE_B,
    ZONE_GARMENT: ZONE_C,
    createMaskBuffer,
    resizeMaskBuffer,
    pushHistory,
    undo,
    getStats,
    clearMask,
    invertBgMask,
    paintBrushStroke,
    paintToneStroke,
    snapZoneToTouchedStrokes,
    magicWandFill,
    autoBackgroundFromBorders,
    renderOverlayToCanvas,
  };
})(window);
