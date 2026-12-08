/**
 * GrabadoLáser Vector Studio V2 — Pure Client-Side Vector Engraving Engine
 * 10 historical & experimental engraving styles, 100% fill="none" continuous vector strokes,
 * structure-tensor flow fields, multi-ring circular halftone, channel separation, RPi3 optimization & ZIP export.
 */
(function (global) {
  "use strict";

  // Deterministic 2D hash in [0, 1) so mezzotint/stipple patterns never flicker when editing other layers
  function hash2D(ix, iy, seed) {
    let n = (ix * 374761393 + iy * 668265263 + (seed || 0) * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function rgbToHueSat(r, g, b) {
    const cmax = Math.max(r, g, b);
    const cmin = Math.min(r, g, b);
    const d = cmax - cmin;
    let h = 0;
    if (d > 1e-6) {
      if (cmax === r) h = (((g - b) / d) % 6) * 60;
      else if (cmax === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
      if (h < 0) h += 360;
    }
    const s = cmax > 1e-6 ? d / cmax : 0;
    return [h, s];
  }

  function hexToAbsorption(hex) {
    const h = String(hex || "#000000").replace("#", "").trim();
    const r = (parseInt(h.slice(0, 2), 16) || 0) / 255;
    const g = (parseInt(h.slice(2, 4), 16) || 0) / 255;
    const b = (parseInt(h.slice(4, 6), 16) || 0) / 255;
    return [1 - r, 1 - g, 1 - b];
  }

  function invert3x3Cols(a1, a2, a3) {
    const m00 = a1[0], m01 = a2[0], m02 = a3[0];
    const m10 = a1[1], m11 = a2[1], m12 = a3[1];
    const m20 = a1[2], m21 = a2[2], m22 = a3[2];

    const c00 = m11 * m22 - m12 * m21;
    const c01 = -(m10 * m22 - m12 * m20);
    const c02 = m10 * m21 - m11 * m20;
    const det = m00 * c00 + m01 * c01 + m02 * c02;
    if (Math.abs(det) < 0.025) return null;

    const invDet = 1 / det;
    return [
      [c00 * invDet, (-(m01 * m22 - m02 * m21)) * invDet, (m01 * m12 - m02 * m11) * invDet],
      [c01 * invDet, (m00 * m22 - m02 * m20) * invDet, (-(m00 * m12 - m02 * m10)) * invDet],
      [c02 * invDet, (-(m00 * m21 - m01 * m20)) * invDet, (m00 * m11 - m01 * m10) * invDet],
    ];
  }

  function computeImageFields(imgSource, opts) {
    const {
      widthMm,
      heightMm,
      keepAspect,
      whitePoint = 96,
      blackPoint = 4,
      contrast = 15,
      gamma = 1.0,
      sharpen = 45,
      blur = 0,
      bilateral = 25,
      clahe = 20,
      cropMargin = 0,
      invert = false,
      mirrorX = false,
      zoneMasks = null,
      zonePaintBuffer = null,
      zoneToneAdjustments = null,
      tricolorInks = ["#009fd4", "#d61f69", "#e8b900"],
    } = opts;

    const maxDim = 1100;
    const scale = Math.min(maxDim / Math.max(widthMm, heightMm), 6.2);
    const w = Math.max(80, Math.round(widthMm * scale));
    const h = Math.max(80, Math.round(heightMm * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    if (mirrorX) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }

    const fullW = imgSource.naturalWidth || imgSource.width;
    const fullH = imgSource.naturalHeight || imgSource.height;
    const cropFrac = Math.max(0, Math.min(0.35, (cropMargin || 0) / 100));
    const sx = Math.round(fullW * cropFrac);
    const sy = Math.round(fullH * cropFrac);
    const sw = Math.max(10, Math.round(fullW * (1 - 2 * cropFrac)));
    const sh = Math.max(10, Math.round(fullH * (1 - 2 * cropFrac)));

    let dx = 0, dy = 0, dw = w, dh = h;
    if (keepAspect && sw > 0 && sh > 0) {
      const rImg = sw / sh;
      const rBox = w / h;
      if (rImg > rBox) {
        dw = w;
        dh = w / rImg;
        dy = (h - dh) * 0.5;
      } else {
        dh = h;
        dw = h * rImg;
        dx = (w - dw) * 0.5;
      }
    }

    if (blur > 0) {
      ctx.filter = `blur(${blur * 0.85}px)`;
    }
    ctx.drawImage(imgSource, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.restore();

    // Preserve full-color original preview (cropped, aspect-fitted & mirrored) before B/W processing
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = w;
    colorCanvas.height = h;
    colorCanvas.getContext("2d").drawImage(canvas, 0, 0);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const n = w * h;

    const rawLum = new Float32Array(n);
    const chRed = new Float32Array(n);
    const chOchre = new Float32Array(n);
    const chBlue = new Float32Array(n);
    const chInk1 = new Float32Array(n);
    const chInk2 = new Float32Array(n);
    const chInk3 = new Float32Array(n);

    // Precompute 3x3 subtractive ink separation matrix for the user's 3 chosen plate inks
    const a1 = hexToAbsorption((tricolorInks && tricolorInks[0]) || "#009fd4");
    const a2 = hexToAbsorption((tricolorInks && tricolorInks[1]) || "#d61f69");
    const a3 = hexToAbsorption((tricolorInks && tricolorInks[2]) || "#e8b900");
    const invM = invert3x3Cols(a1, a2, a3);
    const n1 = Math.max(0.05, a1[0] * a1[0] + a1[1] * a1[1] + a1[2] * a1[2]);
    const n2 = Math.max(0.05, a2[0] * a2[0] + a2[1] * a2[1] + a2[2] * a2[2]);
    const n3 = Math.max(0.05, a3[0] * a3[0] + a3[1] * a3[1] + a3[2] * a3[2]);

    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const r = data[p] / 255;
      const g = data[p + 1] / 255;
      const b = data[p + 2] / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      rawLum[i] = lum * 255;

      // Subtractive 3-plate ink separation (reconstructs color when overlaid with Multiply / tórculo!)
      const tr = 1 - r, tg = 1 - g, tb = 1 - b;
      let w1, w2, w3;
      if (invM) {
        w1 = invM[0][0] * tr + invM[0][1] * tg + invM[0][2] * tb;
        w2 = invM[1][0] * tr + invM[1][1] * tg + invM[1][2] * tb;
        w3 = invM[2][0] * tr + invM[2][1] * tg + invM[2][2] * tb;
      } else {
        w1 = (tr * a1[0] + tg * a1[1] + tb * a1[2]) / n1;
        w2 = (tr * a2[0] + tg * a2[1] + tb * a2[2]) / n2;
        w3 = (tr * a3[0] + tg * a3[1] + tb * a3[2]) / n3;
      }
      chInk1[i] = w1 < 0 ? 0 : w1 > 1 ? 1 : w1;
      chInk2[i] = w2 < 0 ? 0 : w2 > 1 ? 1 : w2;
      chInk3[i] = w3 < 0 ? 0 : w3 > 1 ? 1 : w3;

      // Selective chromatic channels (0..1 strength)
      const [hue, sat] = rgbToHueSat(r, g, b);
      const dark = 1.0 - lum;

      // Crimson / Venetian Red (hue ~ 340..22)
      const dRed = Math.min(Math.abs(hue - 5), Math.abs(hue - 365));
      const wRed = Math.exp(-0.5 * (dRed / 16) ** 2);
      chRed[i] = Math.min(1, wRed * Math.max(0, (sat - 0.12) * 3.2) * Math.min(1, dark * 2.2));

      // Warm Ochre / Gold / Sienna (hue ~ 20..58)
      const wOchre = Math.exp(-0.5 * ((hue - 36) / 16) ** 2);
      chOchre[i] = Math.min(1, wOchre * Math.max(0, (sat - 0.10) * 3.0) * Math.min(1, dark * 2.1));

      // Prussian Blue / Cool Cyan-Slate (hue ~ 185..250 or B > R)
      const wBlue = Math.exp(-0.5 * ((hue - 215) / 30) ** 2);
      const blueBoost = Math.max(0, (b - r + 0.02) * 4.5);
      chBlue[i] = Math.min(1, Math.max(wBlue * Math.max(0, (sat - 0.08) * 3.0), blueBoost) * Math.min(1, dark * 2.6));
    }

    // 1. Optional Edge-Preserving Fast 3x3 LUT Bilateral Smoothing (keeps faces sharp at interactive speed)
    let procLum = rawLum;
    if (bilateral > 0) {
      const biOut = new Float32Array(n);
      const sigR = 14 + (bilateral / 100) * 38;
      const inv2SigR2 = 1 / (2 * sigR * sigR);
      const expLut = new Float32Array(256);
      for (let d = 0; d < 256; d++) expLut[d] = Math.exp(-(d * d) * inv2SigR2);
      const blendAmt = Math.min(1, bilateral / 70);
      for (let y = 1; y < h - 1; y++) {
        const y0 = (y - 1) * w, y1 = y * w, y2 = (y + 1) * w;
        for (let x = 1; x < w - 1; x++) {
          const c = procLum[y1 + x];
          const v0 = procLum[y0 + x - 1], v1 = procLum[y0 + x], v2 = procLum[y0 + x + 1];
          const v3 = procLum[y1 + x - 1], v5 = procLum[y1 + x + 1];
          const v6 = procLum[y2 + x - 1], v7 = procLum[y2 + x], v8 = procLum[y2 + x + 1];
          const w0 = expLut[Math.abs(v0 - c) | 0] * 0.65;
          const w1 = expLut[Math.abs(v1 - c) | 0] * 0.85;
          const w2 = expLut[Math.abs(v2 - c) | 0] * 0.65;
          const w3 = expLut[Math.abs(v3 - c) | 0] * 0.85;
          const w5 = expLut[Math.abs(v5 - c) | 0] * 0.85;
          const w6 = expLut[Math.abs(v6 - c) | 0] * 0.65;
          const w7 = expLut[Math.abs(v7 - c) | 0] * 0.85;
          const w8 = expLut[Math.abs(v8 - c) | 0] * 0.65;
          const wSum = 1.0 + w0 + w1 + w2 + w3 + w5 + w6 + w7 + w8;
          const vSum = c + w0 * v0 + w1 * v1 + w2 * v2 + w3 * v3 + w5 * v5 + w6 * v6 + w7 * v7 + w8 * v8;
          const filtered = vSum / wSum;
          biOut[y1 + x] = c * (1 - blendAmt) + filtered * blendAmt;
        }
      }
      // Copy outer 1px border cleanly
      for (let x = 0; x < w; x++) { biOut[x] = procLum[x]; biOut[(h - 1) * w + x] = procLum[(h - 1) * w + x]; }
      for (let y = 0; y < h; y++) { biOut[y * w] = procLum[y * w]; biOut[y * w + w - 1] = procLum[y * w + w - 1]; }
      procLum = biOut;
    }

    // 2. Optional Local Contrast / Adaptive Equalization (CLAHE-style multi-scale boost)
    if (clahe > 0) {
      const cAmt = (clahe / 100) * 0.85;
      const rad = Math.max(8, Math.round(Math.min(w, h) * 0.035));
      const tmp = new Float32Array(n);
      const localMean = new Float32Array(n);
      // Fast O(N) sliding-box horizontal & vertical mean
      for (let y = 0; y < h; y++) {
        const row = y * w;
        let sum = 0;
        let cnt = 0;
        for (let x = 0; x <= Math.min(w - 1, rad); x++) { sum += procLum[row + x]; cnt++; }
        for (let x = 0; x < w; x++) {
          const addX = x + rad + 1;
          if (addX < w) { sum += procLum[row + addX]; cnt++; }
          const remX = x - rad;
          if (remX > 0) { sum -= procLum[row + remX - 1]; cnt--; }
          tmp[row + x] = sum / cnt;
        }
      }
      for (let x = 0; x < w; x++) {
        let sum = 0, cnt = 0;
        for (let y = 0; y <= Math.min(h - 1, rad); y++) { sum += tmp[y * w + x]; cnt++; }
        for (let y = 0; y < h; y++) {
          const addY = y + rad + 1;
          if (addY < h) { sum += tmp[addY * w + x]; cnt++; }
          const remY = y - rad;
          if (remY > 0) { sum -= tmp[(remY - 1) * w + x]; cnt--; }
          localMean[y * w + x] = sum / cnt;
        }
      }
      const claheOut = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const diff = procLum[i] - localMean[i];
        claheOut[i] = Math.max(0, Math.min(255, procLum[i] + diff * cAmt));
      }
      procLum = claheOut;
    }

    // 3. Optional fast 3x3 Unsharp Mask on Luminance
    if (sharpen > 0) {
      const amt = (sharpen / 100) * 1.45;
      const sharpOut = new Float32Array(n);
      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - 1) * w;
        const y1 = y * w;
        const y2 = Math.min(h - 1, y + 1) * w;
        for (let x = 0; x < w; x++) {
          const x0 = Math.max(0, x - 1);
          const x2 = Math.min(w - 1, x + 1);
          const avg =
            (procLum[y0 + x0] + procLum[y0 + x] + procLum[y0 + x2] +
             procLum[y1 + x0] + procLum[y1 + x] + procLum[y1 + x2] +
             procLum[y2 + x0] + procLum[y2 + x] + procLum[y2 + x2]) / 9.0;
          const c = procLum[y1 + x];
          sharpOut[y1 + x] = Math.max(0, Math.min(255, c + amt * (c - avg)));
        }
      }
      procLum = sharpOut;
    }

    // Apply Levels (blackPoint..whitePoint), Contrast, Gamma & Invert -> baseLuma darkness [0..1]
    const baseLuma = new Float32Array(n);
    const luma = new Float32Array(n);
    const histogram = new Uint32Array(64);
    const bp = Math.min(blackPoint, whitePoint - 5) / 100;
    const wp = Math.max(whitePoint, blackPoint + 5) / 100;
    const levelSpan = Math.max(0.05, wp - bp);
    const cFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
    const invGamma = 1.0 / Math.max(0.1, gamma);
    const zoneLut = opts.zoneLut || null;

    for (let i = 0, p = 0; i < n; i++, p += 4) {
      let v = procLum[i] / 255.0;
      v = (v - bp) / levelSpan;
      v = Math.max(0, Math.min(1, v)) * 255.0;
      v = cFactor * (v - 128) + 128;
      v = Math.max(0, Math.min(255, v)) / 255.0;
      v = Math.pow(v, invGamma);
      let dark = 1.0 - v;
      if (invert) dark = 1.0 - dark;
      dark = Math.max(0, Math.min(1, dark));
      if (zoneLut) dark = zoneLut[(dark * 255 + 0.5) | 0];
      baseLuma[i] = dark;
      luma[i] = dark;

      const bin = Math.min(63, (dark * 64) | 0);
      histogram[bin]++;

      const g = Math.round((1.0 - dark) * 255);
      data[p] = g;
      data[p + 1] = g;
      data[p + 2] = g;
      data[p + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    // Lazy structure-tensor orientation field (computed once only if a 'flow' layer is used!)
    let flowCache = null;
    function getOrientationField() {
      if (flowCache) return flowCache;
      // Downsample slightly (~280px max) for super smooth, noise-free engraving flow tangents
      const fw = Math.min(260, w);
      const fh = Math.max(40, Math.round((h / w) * fw));
      const small = new Float32Array(fw * fh);
      for (let y = 0; y < fh; y++) {
        const syi = Math.min(h - 1, Math.round((y / (fh - 1)) * (h - 1)));
        for (let x = 0; x < fw; x++) {
          const sxi = Math.min(w - 1, Math.round((x / (fw - 1)) * (w - 1)));
          small[y * fw + x] = luma[syi * w + sxi];
        }
      }
      // Sobel gradients -> structure tensor (Jxx, Jyy, Jxy)
      const jxx = new Float32Array(fw * fh);
      const jyy = new Float32Array(fw * fh);
      const jxy = new Float32Array(fw * fh);
      for (let y = 1; y < fh - 1; y++) {
        for (let x = 1; x < fw - 1; x++) {
          const tl = small[(y - 1) * fw + (x - 1)], tc = small[(y - 1) * fw + x], tr = small[(y - 1) * fw + (x + 1)];
          const ml = small[y * fw + (x - 1)], mr = small[y * fw + (x + 1)];
          const bl = small[(y + 1) * fw + (x - 1)], bc = small[(y + 1) * fw + x], br = small[(y + 1) * fw + (x + 1)];
          const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const idx = y * fw + x;
          jxx[idx] = gx * gx;
          jyy[idx] = gy * gy;
          jxy[idx] = gx * gy;
        }
      }
      // 2 passes of 5x5 box smoothing on tensor components -> silky continuous flow lines!
      const smoothBox = (src) => {
        const tmp = new Float32Array(src.length);
        const dst = new Float32Array(src.length);
        const rad = 3;
        for (let y = 0; y < fh; y++) {
          for (let x = 0; x < fw; x++) {
            let acc = 0, cnt = 0;
            for (let k = -rad; k <= rad; k++) {
              const nx = x + k;
              if (nx >= 0 && nx < fw) { acc += src[y * fw + nx]; cnt++; }
            }
            tmp[y * fw + x] = acc / cnt;
          }
        }
        for (let y = 0; y < fh; y++) {
          for (let x = 0; x < fw; x++) {
            let acc = 0, cnt = 0;
            for (let k = -rad; k <= rad; k++) {
              const ny = y + k;
              if (ny >= 0 && ny < fh) { acc += tmp[ny * fw + x]; cnt++; }
            }
            dst[y * fw + x] = acc / cnt;
          }
        }
        return dst;
      };

      const sxx = smoothBox(smoothBox(jxx));
      const syy = smoothBox(smoothBox(jyy));
      const sxy = smoothBox(smoothBox(jxy));

      const tx = new Float32Array(fw * fh);
      const ty = new Float32Array(fw * fh);
      for (let i = 0; i < fw * fh; i++) {
        // Minor eigenvector of structure tensor = tangent along contour/edge!
        const theta = 0.5 * Math.atan2(2 * sxy[i], sxx[i] - syy[i]) + Math.PI * 0.5;
        tx[i] = Math.cos(theta);
        ty[i] = Math.sin(theta);
      }

      flowCache = {
        fw, fh, tx, ty,
        sampleTangent(xMm, yMm) {
          const ix = Math.min(fw - 1, Math.max(0, Math.round((xMm / widthMm) * (fw - 1))));
          const iy = Math.min(fh - 1, Math.max(0, Math.round((yMm / heightMm) * (fh - 1))));
          const idx = iy * fw + ix;
          return [tx[idx], ty[idx]];
        },
      };
      return flowCache;
    }

    // Lazy edge-magnitude field (Sobel) for expressive needle drawing ('edges' style — drypoint/etching needle)
    let edgeCache = null;
    function getEdgeField() {
      if (edgeCache) return edgeCache;
      const mag = new Float32Array(n);
      let maxMag = 1e-5;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const tl = luma[(y - 1) * w + (x - 1)], tc = luma[(y - 1) * w + x], tr = luma[(y - 1) * w + (x + 1)];
          const ml = luma[y * w + (x - 1)], mr = luma[y * w + (x + 1)];
          const bl = luma[(y + 1) * w + (x - 1)], bc = luma[(y + 1) * w + x], br = luma[(y + 1) * w + (x + 1)];
          const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const m = Math.hypot(gx, gy);
          mag[y * w + x] = m;
          if (m > maxMag) maxMag = m;
        }
      }
      // Normalize using soft ceiling (75% of max) so expressive mid-contrast drawing lines read crisply
      const normDiv = Math.max(0.4, maxMag * 0.62);
      for (let i = 0; i < n; i++) mag[i] = Math.min(1, mag[i] / normDiv);
      edgeCache = {
        mag,
        sample(xMm, yMm) {
          if (xMm < 0 || xMm > widthMm || yMm < 0 || yMm > heightMm) return 0;
          const ix = Math.min(w - 1, Math.max(0, ((xMm / widthMm) * (w - 1)) | 0));
          const iy = Math.min(h - 1, Math.max(0, ((yMm / heightMm) * (h - 1)) | 0));
          return mag[iy * w + ix];
        },
      };
      return edgeCache;
    }

    const channels = {
      luma,
      ink1: chInk1,
      ink2: chInk2,
      ink3: chInk3,
      red: chRed,
      ochre: chOchre,
      blue: chBlue,
    };

    // Lazy Ink-Ridge Centerline Field (extracts real ink lines already drawn in engravings/sketches)
    let inkRidgeCache = null;
    function getInkRidgeField() {
      if (inkRidgeCache) return inkRidgeCache;
      const rad = Math.max(4, Math.round(Math.min(w, h) * 0.012));
      const tmp = new Float32Array(n);
      const localMean = new Float32Array(n);
      for (let y = 0; y < h; y++) {
        const row = y * w;
        let sum = 0, cnt = 0;
        for (let x = 0; x <= Math.min(w - 1, rad); x++) { sum += luma[row + x]; cnt++; }
        for (let x = 0; x < w; x++) {
          const ax = x + rad + 1;
          if (ax < w) { sum += luma[row + ax]; cnt++; }
          const rx = x - rad;
          if (rx > 0) { sum -= luma[row + rx - 1]; cnt--; }
          tmp[row + x] = sum / cnt;
        }
      }
      for (let x = 0; x < w; x++) {
        let sum = 0, cnt = 0;
        for (let y = 0; y <= Math.min(h - 1, rad); y++) { sum += tmp[y * w + x]; cnt++; }
        for (let y = 0; y < h; y++) {
          const ay = y + rad + 1;
          if (ay < h) { sum += tmp[ay * w + x]; cnt++; }
          const ry = y - rad;
          if (ry > 0) { sum -= tmp[(ry - 1) * w + x]; cnt--; }
          localMean[y * w + x] = sum / cnt;
        }
      }
      const ridge = new Float32Array(n);
      let maxR = 0.05;
      for (let i = 0; i < n; i++) {
        const excess = Math.max(0, luma[i] - localMean[i] * 0.92);
        const val = Math.min(1, excess * 2.4 + Math.max(0, luma[i] - 0.72) * 1.15);
        ridge[i] = val;
        if (val > maxR) maxR = val;
      }
      const norm = Math.max(0.25, maxR * 0.85);
      for (let i = 0; i < n; i++) ridge[i] = Math.min(1, ridge[i] / norm);
      inkRidgeCache = { ridge, w, h };
      return inkRidgeCache;
    }

    // Zone masks: prioritize V3 manual painted buffer (`zonePaintBuffer`), fall back to optional `zoneMasks`
    let zoneFace = null;
    let zoneSubject = null;
    let zoneCodeArr = null;
    let paintStats = null;
    let zonesCanvas = null;
    let hasZones = false;

    if (zonePaintBuffer && zonePaintBuffer.data && zonePaintBuffer.w && zonePaintBuffer.h) {
      const pw = zonePaintBuffer.w, ph = zonePaintBuffer.h;
      const pd = zonePaintBuffer.data;
      let cBg = 0, cFace = 0, cGar = 0;
      for (let i = 0; i < pd.length; i++) {
        if (pd[i] === 1) cBg++;
        else if (pd[i] === 2) cFace++;
        else if (pd[i] === 3) cGar++;
      }
      if (cBg > 0 || cFace > 0 || cGar > 0) {
        hasZones = true;
        paintStats = { hasBg: cBg > 0, hasFace: cFace > 0, hasGarment: cGar > 0 };
        zoneCodeArr = new Uint8Array(n);
        for (let y = 0; y < h; y++) {
          const sy = Math.min(ph - 1, Math.floor((y * ph) / h));
          for (let x = 0; x < w; x++) {
            const rawX = Math.min(pw - 1, Math.floor((x * pw) / w));
            const sx = mirrorX ? (pw - 1 - rawX) : rawX;
            zoneCodeArr[y * w + x] = pd[sy * pw + sx];
          }
        }
      }
    } else if (zoneMasks && zoneMasks.faceCanvas && zoneMasks.subjectCanvas) {
      hasZones = true;
      const sampleZoneCanvas = (zCanvas) => {
        const zc = document.createElement("canvas");
        zc.width = w;
        zc.height = h;
        const zctx = zc.getContext("2d", { willReadFrequently: true });
        zctx.fillStyle = "#000000";
        zctx.fillRect(0, 0, w, h);
        zctx.save();
        if (mirrorX) {
          zctx.translate(w, 0);
          zctx.scale(-1, 1);
        }
        const zw = zCanvas.width;
        const zh = zCanvas.height;
        const zsx = Math.round(zw * cropFrac);
        const zsy = Math.round(zh * cropFrac);
        const zsw = Math.max(4, Math.round(zw * (1 - 2 * cropFrac)));
        const zsh = Math.max(4, Math.round(zh * (1 - 2 * cropFrac)));
        zctx.drawImage(zCanvas, zsx, zsy, zsw, zsh, dx, dy, dw, dh);
        zctx.restore();
        const zd = zctx.getImageData(0, 0, w, h).data;
        const out = new Uint8Array(n);
        for (let i = 0, p = 0; i < n; i++, p += 4) {
          out[i] = zd[p] >= 100 ? 1 : 0;
        }
        return out;
      };

      zoneFace = sampleZoneCanvas(zoneMasks.faceCanvas);
      zoneSubject = sampleZoneCanvas(zoneMasks.subjectCanvas);
    }

    const zoneChannelCache = new Map();
    let toneDeltaResampled = null;

    function applyWorkshopState(zpBuf, zoneAdjusts, curMirrorX) {
      zoneChannelCache.clear();
      let hasTonePaint = false;

      if (zpBuf && zpBuf.data && zpBuf.w && zpBuf.h) {
        const pw = zpBuf.w, ph = zpBuf.h;
        const pd = zpBuf.data;
        const ptd = zpBuf.toneData;
        let cBg = 0, cFace = 0, cGar = 0;
        for (let i = 0; i < pd.length; i++) {
          if (pd[i] === 1) cBg++;
          else if (pd[i] === 2) cFace++;
          else if (pd[i] === 3) cGar++;
          if (ptd && ptd[i] !== 0) hasTonePaint = true;
        }
        if (cBg > 0 || cFace > 0 || cGar > 0) {
          hasZones = true;
          paintStats = { hasBg: cBg > 0, hasFace: cFace > 0, hasGarment: cGar > 0 };
          if (!zoneCodeArr || zoneCodeArr.length !== n) zoneCodeArr = new Uint8Array(n);
          for (let y = 0; y < h; y++) {
            const sy = Math.min(ph - 1, Math.floor((y * ph) / h));
            for (let x = 0; x < w; x++) {
              const rawX = Math.min(pw - 1, Math.floor((x * pw) / w));
              const sx = curMirrorX ? (pw - 1 - rawX) : rawX;
              zoneCodeArr[y * w + x] = pd[sy * pw + sx];
            }
          }
        } else {
          hasZones = !!(zoneFace && zoneSubject);
          zoneCodeArr = null;
          paintStats = null;
        }

        if (hasTonePaint && ptd) {
          if (!toneDeltaResampled || toneDeltaResampled.length !== n) toneDeltaResampled = new Float32Array(n);
          for (let y = 0; y < h; y++) {
            const sy = Math.min(ph - 1, Math.floor((y * ph) / h));
            for (let x = 0; x < w; x++) {
              const rawX = Math.min(pw - 1, Math.floor((x * pw) / w));
              const sx = curMirrorX ? (pw - 1 - rawX) : rawX;
              toneDeltaResampled[y * w + x] = ptd[sy * pw + sx] / 100.0;
            }
          }
        } else {
          toneDeltaResampled = null;
        }
      } else {
        hasZones = !!(zoneFace && zoneSubject);
        zoneCodeArr = null;
        paintStats = null;
        toneDeltaResampled = null;
      }

      // Check if any Zone Tone Adjustments (Lighten/Darken/Contrast per Zone A/B/C) are active
      const adj = zoneAdjusts || {};
      const adj1 = adj[1] || adj.a || { light: 0, contrast: 0 };
      const adj2 = adj[2] || adj.b || { light: 0, contrast: 0 };
      const adj3 = adj[3] || adj.c || { light: 0, contrast: 0 };
      const hasZoneAdj =
        hasZones &&
        ((adj1.light || 0) !== 0 || (adj1.contrast || 0) !== 0 ||
         (adj2.light || 0) !== 0 || (adj2.contrast || 0) !== 0 ||
         (adj3.light || 0) !== 0 || (adj3.contrast || 0) !== 0);

      // Recompute luma, histogram & previewCanvas when tone brushes or zone tone adjustments are active
      histogram.fill(0);
      for (let i = 0, p = 0; i < n; i++, p += 4) {
        let d = baseLuma[i];
        if (hasTonePaint && toneDeltaResampled) {
          // +delta = Aclarar (reduce darkness), -delta = Oscurecer (increase darkness)
          d -= toneDeltaResampled[i] * 0.72;
        }
        if (hasZoneAdj && zoneCodeArr) {
          let zCode = zoneCodeArr[i];
          if (zCode === 0 && paintStats) {
            if (!paintStats.hasGarment && (paintStats.hasBg || paintStats.hasFace)) zCode = 3;
            else if (!paintStats.hasBg && (paintStats.hasFace || paintStats.hasGarment)) zCode = 1;
          }
          const za = zCode === 1 ? adj1 : zCode === 2 ? adj2 : zCode === 3 ? adj3 : null;
          if (za) {
            if (za.contrast) {
              const cf = 1 + za.contrast / 55;
              d = (d - 0.5) * cf + 0.5;
            }
            if (za.light) {
              d -= (za.light / 100) * 0.75;
            }
          }
        }
        d = d < 0 ? 0 : d > 1 ? 1 : d;
        luma[i] = d;
        const bin = Math.min(63, (d * 64) | 0);
        histogram[bin]++;
        const g = Math.round((1.0 - d) * 255);
        data[p] = g; data[p + 1] = g; data[p + 2] = g; data[p + 3] = 255;
      }
      ctx.putImageData(imgData, 0, 0);

      // Invalidate lazy derived fields so edges/flow/ridges reflect workshop retouches!
      flowCache = null;
      edgeCache = null;
      inkRidgeCache = null;
    }

    // Apply initial paint/tone adjustments if provided in computeImageFields(opts)
    if (zonePaintBuffer || zoneToneAdjustments) {
      applyWorkshopState(zonePaintBuffer, zoneToneAdjustments, mirrorX);
    }

    function normalizeZoneKey(z) {
      if (!z || z === "all") return "all";
      if (z === "zona_a" || z === "bg") return "bg";
      if (z === "zona_b" || z === "face") return "face";
      if (z === "zona_c" || z === "garment") return "garment";
      return z;
    }

    function getZoneMaskBit(idx, zoneRaw) {
      const zone = normalizeZoneKey(zoneRaw);
      if (!hasZones || zone === "all") return 1;
      if (typeof zone === "string" && zone.startsWith("excl:")) {
        const parts = zone.slice(5).split(",");
        for (let k = 0; k < parts.length; k++) {
          if (parts[k] && getZoneMaskBit(idx, parts[k]) === 1) return 0;
        }
        return 1;
      }
      if (zoneCodeArr) {
        const code = zoneCodeArr[idx];
        if (zone === "bg") {
          return paintStats.hasBg ? (code === 1 ? 1 : 0) : (code !== 2 && code !== 3 ? 1 : 0);
        }
        if (zone === "face") return code === 2 ? 1 : 0;
        if (zone === "garment") {
          return paintStats.hasGarment ? (code === 3 ? 1 : 0) : (code !== 1 && code !== 2 ? 1 : 0);
        }
        if (zone === "subject") return code !== 1 ? 1 : 0;
        return 1;
      }
      const isF = zoneFace[idx] === 1;
      const isS = zoneSubject[idx] === 1;
      if (zone === "face") return isF ? 1 : 0;
      if (zone === "garment") return isS && !isF ? 1 : 0;
      if (zone === "subject") return isS || isF ? 1 : 0;
      if (zone === "bg") return !isS && !isF ? 1 : 0;
      return 1;
    }

    function isInZone(xMm, yMm, zone = "all") {
      if (!hasZones || !zone || zone === "all") return true;
      if (xMm < 0 || xMm > widthMm || yMm < 0 || yMm > heightMm) return false;
      const ix = Math.min(w - 1, Math.max(0, ((xMm / widthMm) * (w - 1)) | 0));
      const iy = Math.min(h - 1, Math.max(0, ((yMm / heightMm) * (h - 1)) | 0));
      return getZoneMaskBit(iy * w + ix, zone) === 1;
    }

    function getZonedChannelArray(channel = "luma", zone = "all") {
      const base = channels[channel] || luma;
      if (!hasZones || !zone || zone === "all") return base;
      const key = `${channel}|${zone}`;
      if (zoneChannelCache.has(key)) return zoneChannelCache.get(key);
      const masked = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        masked[i] = getZoneMaskBit(i, zone) ? base[i] : 0;
      }
      zoneChannelCache.set(key, masked);
      return masked;
    }

    return {
      w,
      h,
      widthMm,
      heightMm,
      luma,
      histogram,
      previewCanvas: canvas,
      colorPreviewCanvas: colorCanvas,
      zonesCanvas,
      get hasZones() { return hasZones; },
      channels,
      getOrientationField,
      getEdgeField,
      getInkRidgeField,
      updateZonePaintBuffer: (zpBuf, curMirrorX) => applyWorkshopState(zpBuf, null, curMirrorX),
      updateWorkshopState: applyWorkshopState,
      isInZone,
      getZonedChannelArray,
      getChannelArray(channel = "luma") {
        return channels[channel] || luma;
      },
      sample(xMm, yMm, channel = "luma") {
        if (xMm < 0 || xMm > widthMm || yMm < 0 || yMm > heightMm) return 0;
        const arr = channels[channel] || luma;
        const ix = Math.min(w - 1, Math.max(0, ((xMm / widthMm) * (w - 1)) | 0));
        const iy = Math.min(h - 1, Math.max(0, ((yMm / heightMm) * (h - 1)) | 0));
        return arr[iy * w + ix];
      },
    };
  }

  function inBand(val, minT, maxT) {
    return val >= minT && val <= maxT;
  }

  // --- 1. BURIL / PARALLEL LINES (FAST DIRECT TYPED-ARRAY LOOP) ---
  function genParallelLines(df, layer, draftMult) {
    const W = df.widthMm, H = df.heightMm;
    const w = df.w, h = df.h;
    const arr = df.getChannelArray ? df.getChannelArray(layer.channel) : null;
    const invW = (w - 1) / W, invH = (h - 1) / H;
    const rad = (layer.angle * Math.PI) / 180;
    const dx = Math.cos(rad), dy = Math.sin(rad);
    const nx = -dy, ny = dx;

    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    let nMin = Infinity, nMax = -Infinity, tMin = Infinity, tMax = -Infinity;
    for (const [cx, cy] of corners) {
      const nv = cx * nx + cy * ny;
      const tv = cx * dx + cy * dy;
      if (nv < nMin) nMin = nv;
      if (nv > nMax) nMax = nv;
      if (tv < tMin) tMin = tv;
      if (tv > tMax) tMax = tv;
    }

    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const minSafe = Math.max(0.05, Math.max(W, H) / 3600);
    const spacing = Math.max(minSafe, layer.spacing) * (draftMult || 1);
    const ch = layer.channel || "luma";
    const stepT = draftMult > 1 ? 0.45 : 0.24;
    const minLenSq = 0.28 * 0.28;
    const polylines = [];

    for (let nPos = nMin; nPos <= nMax; nPos += spacing) {
      let inSeg = false;
      let sx = 0, sy = 0, ex = 0, ey = 0;
      const baseX = nPos * nx;
      const baseY = nPos * ny;
      for (let t = tMin; t <= tMax; t += stepT) {
        const x = baseX + t * dx;
        const y = baseY + t * dy;
        let inside = false;
        if (x >= 0 && x <= W && y >= 0 && y <= H) {
          const v = arr ? arr[((y * invH) | 0) * w + ((x * invW) | 0)] : df.sample(x, y, ch);
          inside = v >= minT && v <= maxT;
        }
        if (inside) {
          if (!inSeg) { sx = x; sy = y; inSeg = true; }
          ex = x; ey = y;
        } else if (inSeg) {
          const ddx = ex - sx, ddy = ey - sy;
          if (ddx * ddx + ddy * ddy >= minLenSq) polylines.push([[sx, sy], [ex, ey]]);
          inSeg = false;
        }
      }
      if (inSeg) {
        const ddx = ex - sx, ddy = ey - sy;
        if (ddx * ddx + ddy * ddy >= minLenSq) polylines.push([[sx, sy], [ex, ey]]);
      }
    }
    return polylines;
  }

  // --- 2. CÍRCULOS MULTI-ANILLO (IMAGEN A BASE DE CÍRCULOS SIN RELLENO!) ---
  function genMultiRingCircles(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const spacing = Math.max(0.24, layer.spacing * 2.0);
    const rowH = spacing * 0.866;
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const maxRings = Math.max(1, Math.min(6, parseInt(layer.maxRings, 10) || 4));
    const ch = layer.channel || "luma";
    const polylines = [];

    let row = 0;
    for (let y = spacing * 0.5; y <= H - spacing * 0.3; y += rowH, row++) {
      const xOff = (row % 2) * (spacing * 0.5);
      for (let x = spacing * 0.5 + xOff; x <= W - spacing * 0.3; x += spacing) {
        const d = df.sample(x, y, ch);
        if (!inBand(d, minT, maxT)) continue;
        const effMaxT = Math.min(1.0, maxT);
        const norm = Math.max(0, Math.min(1, (d - minT) / Math.max(0.05, effMaxT - minT)));

        // Luces muy bajas (solo ~10%): micro-punto puro; a partir de ~20% ya son mini-círculos crecientes
        if (norm < 0.09) {
          const pr = Math.max(0.05, spacing * 0.04);
          polylines.push([[x - pr, y], [x + pr, y]]);
          continue;
        }

        // El tamaño del círculo crece progresivamente en luces/medios (0.07 -> 0.51 * spacing)
        const outerR = spacing * (0.07 + 0.44 * Math.pow(norm, 0.88));
        if (outerR < 0.10) {
          const pr = 0.05;
          polylines.push([[x - pr, y], [x + pr, y]]);
          continue;
        }

        // Cantidad de anillos concéntricos: 1 anillo en 20-35%, subiendo hasta maxRings en 100%
        const ringCount = norm < 0.36 ? 1 : Math.max(2, Math.round(norm * maxRings));
        for (let ri = 0; ri < ringCount; ri++) {
          const r = outerR * ((ringCount - ri) / ringCount);
          if (r < 0.09) {
            // Punto central cuando el anillo interior es diminuto
            polylines.push([[x - 0.05, y], [x + 0.05, y]]);
            continue;
          }
          const segs = r > 1.0 ? 16 : r > 0.35 ? 12 : 8;
          const pts = [];
          for (let k = 0; k <= segs; k++) {
            const a = (2 * Math.PI * k) / segs;
            pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
          }
          polylines.push(pts);
        }
      }
    }
    return polylines;
  }

  // --- 3. MICRO-ESPIRAL POR CELDA (CÍRCULOS EN 1 SOLO TRAZO CONTINUO!) ---
  function genCellSpirals(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const spacing = Math.max(0.24, layer.spacing * 2.1);
    const rowH = spacing * 0.866;
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const maxTurns = Math.max(1, Math.min(6, parseInt(layer.maxRings, 10) || 4));
    const ch = layer.channel || "luma";
    const polylines = [];

    let row = 0;
    for (let y = spacing * 0.5; y <= H - spacing * 0.3; y += rowH, row++) {
      const xOff = (row % 2) * (spacing * 0.5);
      for (let x = spacing * 0.5 + xOff; x <= W - spacing * 0.3; x += spacing) {
        const d = df.sample(x, y, ch);
        if (!inBand(d, minT, maxT)) continue;
        const norm = (d - minT) / Math.max(0.05, maxT - minT);
        const outerR = spacing * (0.14 + 0.36 * norm);
        if (outerR < 0.18) continue;

        const turns = 0.85 + norm * (maxTurns - 0.5);
        const steps = Math.max(10, Math.round(turns * 10));
        const maxTheta = turns * 2 * Math.PI;
        const pts = [];
        for (let k = 0; k <= steps; k++) {
          const frac = k / steps;
          const th = frac * maxTheta;
          const r = frac * outerR;
          pts.push([x + r * Math.cos(th), y + r * Math.sin(th)]);
        }
        polylines.push(pts);
      }
    }
    return polylines;
  }

  // --- 4. CÍRCULOS CONCÉNTRICOS GLOBALES (HALO / CLAUDE MELLAN) ---
  function genConcentricCircles(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const cx = (layer.cx / 100) * W;
    const cy = (layer.cy / 100) * H;
    const maxR = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    const spacing = Math.max(0.08, layer.spacing);
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const ch = layer.channel || "luma";
    const polylines = [];

    for (let r = spacing; r <= maxR; r += spacing) {
      const circum = 2 * Math.PI * r;
      const steps = Math.max(48, Math.round(circum / 0.72));
      let cur = [];
      for (let k = 0; k <= steps; k++) {
        const th = (2 * Math.PI * k) / steps;
        const x = cx + r * Math.cos(th);
        const y = cy + r * Math.sin(th);
        const inside = x >= 0 && x <= W && y >= 0 && y <= H && inBand(df.sample(x, y, ch), minT, maxT);
        if (inside) {
          cur.push([x, y]);
        } else if (cur.length >= 2) {
          polylines.push(simplifyPolyline(cur, 0.06));
          cur = [];
        } else {
          cur = [];
        }
      }
      if (cur.length >= 2) polylines.push(simplifyPolyline(cur, 0.06));
    }
    return polylines;
  }

  // --- 5. ESPIRAL CONTINUA GLOBAL ---
  function genSpiral(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const cx = (layer.cx / 100) * W;
    const cy = (layer.cy / 100) * H;
    const maxR = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    const spacing = Math.max(0.08, layer.spacing);
    const b = spacing / (2 * Math.PI);
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const ch = layer.channel || "luma";

    const polylines = [];
    let cur = [];
    let theta = 0.6;
    const arcStep = 0.72;

    while (true) {
      const r = b * theta;
      if (r > maxR) break;
      const x = cx + r * Math.cos(theta);
      const y = cy + r * Math.sin(theta);
      const inside = x >= 0 && x <= W && y >= 0 && y <= H && inBand(df.sample(x, y, ch), minT, maxT);
      if (inside) {
        cur.push([x, y]);
      } else if (cur.length >= 2) {
        polylines.push(simplifyPolyline(cur, 0.06));
        cur = [];
      } else {
        cur = [];
      }
      theta += arcStep / Math.max(1.0, r);
    }
    if (cur.length >= 2) polylines.push(simplifyPolyline(cur, 0.06));
    return polylines;
  }

  // --- 6. LÍNEAS DE FLUJO / TALLA ORGÁNICA (FLOW-FIELD / XILOGRAFÍA SIGUIENDO LA FORMA!) ---
  function genFlowField(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const flow = df.getOrientationField();
    const spacing = Math.max(0.32, layer.spacing);
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const maxLen = Math.max(2, layer.flowLen || 12);
    const ch = layer.channel || "luma";
    const angleBiasRad = ((layer.angle || 0) * Math.PI) / 180;
    const cosB = Math.cos(angleBiasRad);
    const sinB = Math.sin(angleBiasRad);

    // Spatial occupancy grid prevents streamlines from piling on top of each other
    const cell = spacing * 0.82;
    const gCols = Math.ceil(W / cell) + 1;
    const gRows = Math.ceil(H / cell) + 1;
    const occ = new Uint8Array(gCols * gRows);

    const isFree = (x, y) => {
      const gx = (x / cell) | 0;
      const gy = (y / cell) | 0;
      if (gx < 0 || gx >= gCols || gy < 0 || gy >= gRows) return false;
      return occ[gy * gCols + gx] === 0;
    };
    const markOcc = (x, y) => {
      const gx = (x / cell) | 0;
      const gy = (y / cell) | 0;
      if (gx >= 0 && gx < gCols && gy >= 0 && gy < gRows) occ[gy * gCols + gx] = 1;
    };

    const sampleDir = (x, y) => {
      const [tx, ty] = flow.sampleTangent(x, y);
      // Allow optional user angle rotation on top of natural contour tangent (e.g. 90 deg = cross-contour!)
      return [tx * cosB - ty * sinB, tx * sinB + ty * cosB];
    };

    const step = Math.min(0.65, spacing * 0.65);
    const maxSteps = Math.max(4, Math.round((maxLen * 0.5) / step));
    const polylines = [];

    function traceHalf(x0, y0, sign) {
      const pts = [];
      let x = x0, y = y0;
      let [px, py] = sampleDir(x, y);
      px *= sign; py *= sign;

      for (let s = 0; s < maxSteps; s++) {
        // RK2 midpoint integration for smooth organic curves
        const mx = x + px * step * 0.5;
        const my = y + py * step * 0.5;
        if (mx < 0 || mx > W || my < 0 || my > H) break;
        let [dx, dy] = sampleDir(mx, my);
        // Keep consistent orientation (dot product >= 0 so line never flips 180 deg!)
        if (dx * px + dy * py < 0) { dx = -dx; dy = -dy; }
        const nx = x + dx * step;
        const ny = y + dy * step;
        if (nx < 0 || nx > W || ny < 0 || ny > H) break;
        if (!inBand(df.sample(nx, ny, ch), minT, maxT)) break;
        if (s > 1 && !isFree(nx, ny)) break;
        pts.push([nx, ny]);
        x = nx; y = ny;
        px = dx; py = dy;
      }
      return pts;
    }

    // Deterministic jittered seed grid
    for (let y = spacing * 0.5; y < H; y += spacing) {
      for (let x = spacing * 0.5; x < W; x += spacing) {
        const jx = x + (hash2D(x | 0, y | 0, 11) - 0.5) * spacing * 0.55;
        const jy = y + (hash2D(x | 0, y | 0, 23) - 0.5) * spacing * 0.55;
        if (jx < 0 || jx > W || jy < 0 || jy > H) continue;
        if (!isFree(jx, jy)) continue;
        if (!inBand(df.sample(jx, jy, ch), minT, maxT)) continue;

        const fwd = traceHalf(jx, jy, 1);
        const bwd = traceHalf(jx, jy, -1);
        const full = bwd.reverse().concat([[jx, jy]], fwd);
        if (full.length >= 3) {
          for (const pt of full) markOcc(pt[0], pt[1]);
          polylines.push(simplifyPolyline(full, 0.08));
        }
      }
    }
    return polylines;
  }

  // --- 7. GUILLOCHÉ / ONDA MODULADA (GRABADO DE BILLETE DE BANCO) ---
  function genModulatedGuilloche(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const rad = (layer.angle * Math.PI) / 180;
    const dx = Math.cos(rad), dy = Math.sin(rad);
    const nx = -dy, ny = dx;

    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    let nMin = Infinity, nMax = -Infinity, tMin = Infinity, tMax = -Infinity;
    for (const [cx, cy] of corners) {
      const nv = cx * nx + cy * ny;
      const tv = cx * dx + cy * dy;
      if (nv < nMin) nMin = nv;
      if (nv > nMax) nMax = nv;
      if (tv < tMin) tMin = tv;
      if (tv > tMax) tMax = tv;
    }

    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const spacing = Math.max(0.25, layer.spacing);
    const maxAmp = (layer.amp || 1.2) * 0.72;
    const freq = (layer.freq || 0.45) * 3.8;
    const ch = layer.channel || "luma";
    const stepT = 0.28;
    const polylines = [];

    for (let nPos = nMin; nPos <= nMax; nPos += spacing) {
      let cur = [];
      let phase = 0;
      for (let t = tMin; t <= tMax; t += stepT) {
        const bx = nPos * nx + t * dx;
        const by = nPos * ny + t * dy;
        if (bx < 0 || bx > W || by < 0 || by > H) {
          if (cur.length >= 2) polylines.push(simplifyPolyline(cur, 0.06));
          cur = [];
          continue;
        }
        const d = df.sample(bx, by, ch);
        if (!inBand(d, minT, maxT)) {
          if (cur.length >= 2) polylines.push(simplifyPolyline(cur, 0.06));
          cur = [];
          continue;
        }
        const norm = Math.max(0, Math.min(1, (d - minT) / Math.max(0.05, Math.min(1.0, maxT) - minT)));
        // Both amplitude AND local frequency intensify in deep shadows!
        phase += stepT * freq * (0.65 + 1.15 * norm);
        const offset = Math.sin(phase) * (maxAmp * norm);
        cur.push([bx + offset * nx, by + offset * ny]);
      }
      if (cur.length >= 2) polylines.push(simplifyPolyline(cur, 0.06));
    }
    return polylines;
  }

  // --- 8. MANERA NEGRA / MEZZOTINTA / AGUATINTA VECTORIAL ---
  function genMezzotint(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const spacing = Math.max(0.32, layer.spacing);
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const strokeLen = Math.max(0.35, Math.min(2.6, (layer.flowLen || 8) * 0.12));
    const ch = layer.channel || "luma";
    const polylines = [];

    const cols = Math.ceil(W / spacing);
    const rows = Math.ceil(H / spacing);

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const jx = (i + 0.15 + hash2D(i, j, 3) * 0.7) * spacing;
        const jy = (j + 0.15 + hash2D(i, j, 7) * 0.7) * spacing;
        if (jx < 0 || jx > W || jy < 0 || jy > H) continue;
        const d = df.sample(jx, jy, ch);
        if (!inBand(d, minT, maxT)) continue;
        const norm = (d - minT) / Math.max(0.05, maxT - minT);

        // Probabilistic acceptance -> smooth organic grain gradient!
        if (hash2D(i, j, 17) > 0.25 + 0.75 * norm) continue;

        const a1 = hash2D(i, j, 31) * Math.PI;
        const len = strokeLen * (0.6 + 0.7 * norm);
        const dx1 = Math.cos(a1) * len * 0.5;
        const dy1 = Math.sin(a1) * len * 0.5;
        polylines.push([[jx - dx1, jy - dy1], [jx + dx1, jy + dy1]]);

        // In deep shadows, add crossing burin rocker tick (creates velvet mezzotint tooth!)
        if (norm > 0.52) {
          const a2 = a1 + Math.PI * 0.5 + (hash2D(i, j, 43) - 0.5) * 0.35;
          const dx2 = Math.cos(a2) * len * 0.5;
          const dy2 = Math.sin(a2) * len * 0.5;
          polylines.push([[jx - dx2, jy - dy2], [jx + dx2, jy + dy2]]);
        }
      }
    }
    return polylines;
  }

  // --- 9. ONDAS SINUSOIDALES UNIFORMES ---
  function genWaves(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const rad = (layer.angle * Math.PI) / 180;
    const dx = Math.cos(rad), dy = Math.sin(rad);
    const nx = -dy, ny = dx;

    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    let nMin = Infinity, nMax = -Infinity, tMin = Infinity, tMax = -Infinity;
    for (const [cx, cy] of corners) {
      const nv = cx * nx + cy * ny;
      const tv = cx * dx + cy * dy;
      if (nv < nMin) nMin = nv;
      if (nv > nMax) nMax = nv;
      if (tv < tMin) tMin = tv;
      if (tv > tMax) tMax = tv;
    }

    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const minSafeW = Math.max(0.01, Math.max(W, H) / 1400);
    const spacing = Math.max(minSafeW, layer.spacing);
    const amp = layer.amp || 1.2;
    const freq = layer.freq || 0.35;
    const ch = layer.channel || "luma";
    const stepT = 0.45;
    const polylines = [];

    for (let nPos = nMin - amp; nPos <= nMax + amp; nPos += spacing) {
      let cur = [];
      for (let t = tMin; t <= tMax; t += stepT) {
        const wave = Math.sin(t * freq + nPos * 0.22) * amp;
        const x = (nPos + wave) * nx + t * dx;
        const y = (nPos + wave) * ny + t * dy;
        const inside = x >= 0 && x <= W && y >= 0 && y <= H && inBand(df.sample(x, y, ch), minT, maxT);
        if (inside) {
          cur.push([x, y]);
        } else if (cur.length >= 2) {
          polylines.push(simplifyPolyline(cur, 0.06));
          cur = [];
        } else {
          cur = [];
        }
      }
      if (cur.length >= 2) polylines.push(simplifyPolyline(cur, 0.06));
    }
    return polylines;
  }

  // --- 10. CONTORNOS / TOPOGRAFÍA (MARCHING SQUARES) ---
  function genContours(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const cell = Math.max(0.28, layer.spacing * 0.72);
    const cols = Math.min(540, Math.max(20, Math.floor(W / cell)));
    const rows = Math.min(780, Math.max(20, Math.floor(H / cell)));
    const dx = W / cols;
    const dy = H / rows;
    const thresh = layer.minThresh / 100;
    const ch = layer.channel || "luma";

    const g = new Float32Array((rows + 1) * (cols + 1));
    for (let j = 0; j <= rows; j++) {
      const y = j * dy;
      for (let i = 0; i <= cols; i++) {
        g[j * (cols + 1) + i] = df.sample(i * dx, y, ch);
      }
    }

    function interp(x1, y1, v1, x2, y2, v2) {
      const denom = v2 - v1;
      const t = Math.abs(denom) < 1e-6 ? 0.5 : Math.max(0, Math.min(1, (thresh - v1) / denom));
      return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
    }

    const rawSegs = [];
    for (let j = 0; j < rows; j++) {
      const y0 = j * dy, y1 = (j + 1) * dy;
      for (let i = 0; i < cols; i++) {
        const x0 = i * dx, x1 = (i + 1) * dx;
        const vTL = g[j * (cols + 1) + i];
        const vTR = g[j * (cols + 1) + i + 1];
        const vBR = g[(j + 1) * (cols + 1) + i + 1];
        const vBL = g[(j + 1) * (cols + 1) + i];

        const idx =
          (vTL >= thresh ? 8 : 0) |
          (vTR >= thresh ? 4 : 0) |
          (vBR >= thresh ? 2 : 0) |
          (vBL >= thresh ? 1 : 0);

        if (idx === 0 || idx === 15) continue;

        const top = () => interp(x0, y0, vTL, x1, y0, vTR);
        const right = () => interp(x1, y0, vTR, x1, y1, vBR);
        const bottom = () => interp(x0, y1, vBL, x1, y1, vBR);
        const left = () => interp(x0, y0, vTL, x0, y1, vBL);

        switch (idx) {
          case 1: case 14: rawSegs.push([left(), bottom()]); break;
          case 2: case 13: rawSegs.push([bottom(), right()]); break;
          case 3: case 12: rawSegs.push([left(), right()]); break;
          case 4: case 11: rawSegs.push([top(), right()]); break;
          case 5: rawSegs.push([left(), top()]); rawSegs.push([bottom(), right()]); break;
          case 6: case 9: rawSegs.push([top(), bottom()]); break;
          case 7: case 8: rawSegs.push([left(), top()]); break;
          case 10: rawSegs.push([left(), bottom()]); rawSegs.push([top(), right()]); break;
        }
      }
    }

    return stitchSegments(rawSegs);
  }

  function stitchSegments(segs) {
    if (!segs.length) return [];
    const keyOf = (pt) => `${Math.round(pt[0] * 40)},${Math.round(pt[1] * 40)}`;
    const adj = new Map();
    for (let i = 0; i < segs.length; i++) {
      const k1 = keyOf(segs[i][0]);
      const k2 = keyOf(segs[i][1]);
      if (!adj.has(k1)) adj.set(k1, []);
      if (!adj.has(k2)) adj.set(k2, []);
      adj.get(k1).push({ idx: i, end: 0 });
      adj.get(k2).push({ idx: i, end: 1 });
    }
    const used = new Uint8Array(segs.length);
    const chains = [];
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const chain = [segs[i][0], segs[i][1]];
      while (true) {
        const list = adj.get(keyOf(chain[chain.length - 1]));
        let next = null;
        if (list) for (const item of list) { if (!used[item.idx]) { next = item; break; } }
        if (!next) break;
        used[next.idx] = 1;
        chain.push(segs[next.idx][next.end === 0 ? 1 : 0]);
      }
      while (true) {
        const list = adj.get(keyOf(chain[0]));
        let prev = null;
        if (list) for (const item of list) { if (!used[item.idx]) { prev = item; break; } }
        if (!prev) break;
        used[prev.idx] = 1;
        chain.unshift(segs[prev.idx][prev.end === 0 ? 1 : 0]);
      }
      if (chain.length >= 3) chains.push(simplifyPolyline(chain, 0.08));
    }
    return chains;
  }

  function simplifyPolyline(pts, tol) {
    if (pts.length <= 2) return pts;
    const tolSq = tol * tol;
    let maxDistSq = 0;
    let idx = 0;
    const [x1, y1] = pts[0];
    const [x2, y2] = pts[pts.length - 1];
    const dx = x2 - x1, dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, py] = pts[i];
      let dSq;
      if (lenSq < 1e-9) {
        dSq = (px - x1) ** 2 + (py - y1) ** 2;
      } else {
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
        dSq = (px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2;
      }
      if (dSq > maxDistSq) { maxDistSq = dSq; idx = i; }
    }
    if (maxDistSq > tolSq) {
      const left = simplifyPolyline(pts.slice(0, idx + 1), tol);
      const right = simplifyPolyline(pts.slice(idx), tol);
      return left.slice(0, -1).concat(right);
    }
    return [pts[0], pts[pts.length - 1]];
  }

  function optimizePolylines(polylines) {
    const n = polylines.length;
    if (n <= 2) return polylines;
    if (n > 3500) {
      const out = new Array(n);
      let cx = 0, cy = 0;
      for (let i = 0; i < n; i++) {
        const p = polylines[i];
        const d1 = (p[0][0] - cx) ** 2 + (p[0][1] - cy) ** 2;
        const d2 = (p[p.length - 1][0] - cx) ** 2 + (p[p.length - 1][1] - cy) ** 2;
        if (d2 < d1) {
          const rev = p.slice().reverse();
          out[i] = rev;
          cx = rev[rev.length - 1][0]; cy = rev[rev.length - 1][1];
        } else {
          out[i] = p;
          cx = p[p.length - 1][0]; cy = p[p.length - 1][1];
        }
      }
      return out;
    }

    const used = new Uint8Array(n);
    const sx = new Float32Array(n), sy = new Float32Array(n);
    const ex = new Float32Array(n), ey = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = polylines[i];
      sx[i] = p[0][0]; sy[i] = p[0][1];
      ex[i] = p[p.length - 1][0]; ey[i] = p[p.length - 1][1];
    }

    const out = new Array(n);
    let cx = 0, cy = 0;
    for (let k = 0; k < n; k++) {
      let bestIdx = -1, bestDist = Infinity, bestRev = false;
      for (let i = 0; i < n; i++) {
        if (used[i]) continue;
        const d1 = (sx[i] - cx) ** 2 + (sy[i] - cy) ** 2;
        if (d1 < bestDist) { bestDist = d1; bestIdx = i; bestRev = false; }
        const d2 = (ex[i] - cx) ** 2 + (ey[i] - cy) ** 2;
        if (d2 < bestDist) { bestDist = d2; bestIdx = i; bestRev = true; }
      }
      used[bestIdx] = 1;
      if (bestRev) {
        out[k] = polylines[bestIdx].slice().reverse();
        cx = sx[bestIdx]; cy = sy[bestIdx];
      } else {
        out[k] = polylines[bestIdx];
        cx = ex[bestIdx]; cy = ey[bestIdx];
      }
    }
    return out;
  }

  function shiftPolyline(pl, ox, oy) {
    if (ox === 0 && oy === 0) return pl;
    const out = new Array(pl.length);
    for (let i = 0; i < pl.length; i++) out[i] = [pl[i][0] + ox, pl[i][1] + oy];
    return out;
  }

  function polylinesToPathD(polylines, widthMm, mirrorX, dec) {
    const chunks = new Array(polylines.length);
    for (let i = 0; i < polylines.length; i++) {
      const pl = polylines[i];
      const x0 = mirrorX ? widthMm - pl[0][0] : pl[0][0];
      let str = `M${x0.toFixed(dec)},${pl[0][1].toFixed(dec)}`;
      for (let j = 1; j < pl.length; j++) {
        const xj = mirrorX ? widthMm - pl[j][0] : pl[j][0];
        str += `L${xj.toFixed(dec)},${pl[j][1].toFixed(dec)}`;
      }
      chunks[i] = str;
    }
    return chunks.join(" ");
  }

  // --- 11. AGUAFUERTE ORGÁNICO (FAST DIRECT LOOP) ---
  function genHandEtching(df, layer, draftMult) {
    const W = df.widthMm, H = df.heightMm;
    const w = df.w, h = df.h;
    const arr = df.getChannelArray ? df.getChannelArray(layer.channel) : null;
    const invW = (w - 1) / W, invH = (h - 1) / H;
    const rad = (layer.angle * Math.PI) / 180;
    const dx = Math.cos(rad), dy = Math.sin(rad);
    const nx = -dy, ny = dx;

    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    let nMin = Infinity, nMax = -Infinity, tMin = Infinity, tMax = -Infinity;
    for (const [cx, cy] of corners) {
      const nv = cx * nx + cy * ny;
      const tv = cx * dx + cy * dy;
      if (nv < nMin) nMin = nv;
      if (nv > nMax) nMax = nv;
      if (tv < tMin) tMin = tv;
      if (tv > tMax) tMax = tv;
    }

    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const minT88 = minT * 0.88;
    const spacing = Math.max(0.06, layer.spacing) * (draftMult || 1);
    const wobbleAmp = Math.max(0.08, (layer.amp || 0.45) * 0.42);
    const ch = layer.channel || "luma";
    const stepT = draftMult > 1 ? 0.90 : 0.58;
    const polylines = [];

    let lineIdx = 0;
    for (let nBase = nMin; nBase <= nMax; nBase += spacing, lineIdx++) {
      const jitterN = (hash2D(lineIdx, 5, 71) - 0.5) * spacing * 0.42;
      const phase1 = hash2D(lineIdx, 11, 83) * 6.283;
      const phase2 = hash2D(lineIdx, 19, 97) * 6.283;
      const nPos = nBase + jitterN;

      let cur = [];
      for (let t = tMin; t <= tMax; t += stepT) {
        const tremor =
          Math.sin(t * 0.28 + phase1) * wobbleAmp +
          Math.sin(t * 1.15 + phase2) * (wobbleAmp * 0.42);
        const x = (nPos + tremor) * nx + t * dx;
        const y = (nPos + tremor) * ny + t * dy;

        let inside = false;
        if (x >= 0 && x <= W && y >= 0 && y <= H) {
          const d = arr ? arr[((y * invH) | 0) * w + ((x * invW) | 0)] : df.sample(x, y, ch);
          if (d >= minT88) {
            const edgeJitter = (hash2D(lineIdx, (t * 2) | 0, 41) - 0.5) * 0.05;
            const dj = d + edgeJitter;
            inside = dj >= minT && dj <= maxT;
          }
        }

        if (inside) {
          cur.push([x, y]);
        } else if (cur.length >= 2) {
          const lx = cur[cur.length - 1][0] - cur[0][0];
          const ly = cur[cur.length - 1][1] - cur[0][1];
          if (lx * lx + ly * ly >= 0.16) polylines.push(simplifyPolyline(cur, 0.06));
          cur = [];
        } else {
          cur = [];
        }
      }
      if (cur.length >= 2) {
        const lx = cur[cur.length - 1][0] - cur[0][0];
        const ly = cur[cur.length - 1][1] - cur[0][1];
        if (lx * lx + ly * ly >= 0.16) polylines.push(simplifyPolyline(cur, 0.06));
      }
    }
    return polylines;
  }

  // --- 12. AGUATINTA / GRANO DE RESINA (VELADURAS PLANAS) ---
  function genAquatint(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const spacing = Math.max(0.08, layer.spacing);
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const grainLen = Math.max(0.18, Math.min(0.65, spacing * 0.52));
    const ch = layer.channel || "luma";
    const polylines = [];

    const cols = Math.ceil(W / spacing);
    const rows = Math.ceil(H / spacing);

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        // Uniform rosin-dust distribution inside the tonal reserve band!
        const jx = (i + 0.08 + hash2D(i, j, 53) * 0.84) * spacing;
        const jy = (j + 0.08 + hash2D(i, j, 67) * 0.84) * spacing;
        if (jx < 0 || jx > W || jy < 0 || jy > H) continue;
        const d = df.sample(jx, jy, ch);
        if (!inBand(d, minT, maxT)) continue;

        // Modulación proporcional real: diferencia claramente 10%, 20%, 30% y 40% sin meseta plana
        const norm = Math.max(0, Math.min(1, (d - minT) / Math.max(0.05, Math.min(1.0, maxT) - minT)));
        if (hash2D(i, j, 101) > 0.12 + 0.88 * norm) continue;

        // Tiny curved 3-point rosin micro-arc (holds ink like sand/aquatint, zero solid fills!)
        const a = hash2D(i, j, 131) * Math.PI * 2;
        const r = grainLen * (0.65 + 0.55 * hash2D(i, j, 149));
        const x1 = jx + Math.cos(a) * r * 0.5;
        const y1 = jy + Math.sin(a) * r * 0.5;
        const x2 = jx + Math.cos(a + 1.45) * r * 0.48;
        const y2 = jy + Math.sin(a + 1.45) * r * 0.48;
        const x3 = jx + Math.cos(a + 2.8) * r * 0.5;
        const y3 = jy + Math.sin(a + 2.8) * r * 0.5;
        polylines.push([[x1, y1], [x2, y2], [x3, y3]]);
      }
    }
    return polylines;
  }

  // --- 13. DIBUJO DE AGUJA / PUNTA SECA (BORDES EXPRESIVOS — SOBEL EDGE CONTOURS) ---
  function genNeedleEdges(df, layer) {
    const edgeField = df.getEdgeField();
    // Run Marching Squares directly over the normalized edge-magnitude field!
    // Keeps smooth skin & flat aquatint skies 100% clean, tracing ONLY true drawing lines, folds, eyes & hands!
    const W = df.widthMm, H = df.heightMm;
    const cell = Math.max(0.26, layer.spacing * 0.72);
    const cols = Math.min(540, Math.max(20, Math.floor(W / cell)));
    const rows = Math.min(780, Math.max(20, Math.floor(H / cell)));
    const dx = W / cols, dy = H / rows;
    const thresh = Math.max(0.08, layer.minThresh / 100);

    const g = new Float32Array((rows + 1) * (cols + 1));
    for (let j = 0; j <= rows; j++) {
      const y = j * dy;
      for (let i = 0; i <= cols; i++) {
        g[j * (cols + 1) + i] = edgeField.sample(i * dx, y);
      }
    }

    function interp(x1, y1, v1, x2, y2, v2) {
      const denom = v2 - v1;
      const t = Math.abs(denom) < 1e-6 ? 0.5 : Math.max(0, Math.min(1, (thresh - v1) / denom));
      return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
    }

    const rawSegs = [];
    for (let j = 0; j < rows; j++) {
      const y0 = j * dy, y1 = (j + 1) * dy;
      for (let i = 0; i < cols; i++) {
        const x0 = i * dx, x1 = (i + 1) * dx;
        const vTL = g[j * (cols + 1) + i];
        const vTR = g[j * (cols + 1) + i + 1];
        const vBR = g[(j + 1) * (cols + 1) + i + 1];
        const vBL = g[(j + 1) * (cols + 1) + i];

        const idx =
          (vTL >= thresh ? 8 : 0) |
          (vTR >= thresh ? 4 : 0) |
          (vBR >= thresh ? 2 : 0) |
          (vBL >= thresh ? 1 : 0);

        if (idx === 0 || idx === 15) continue;

        const top = () => interp(x0, y0, vTL, x1, y0, vTR);
        const right = () => interp(x1, y0, vTR, x1, y1, vBR);
        const bottom = () => interp(x0, y1, vBL, x1, y1, vBR);
        const left = () => interp(x0, y0, vTL, x0, y1, vBL);

        switch (idx) {
          case 1: case 14: rawSegs.push([left(), bottom()]); break;
          case 2: case 13: rawSegs.push([bottom(), right()]); break;
          case 3: case 12: rawSegs.push([left(), right()]); break;
          case 4: case 11: rawSegs.push([top(), right()]); break;
          case 5: rawSegs.push([left(), top()]); rawSegs.push([bottom(), right()]); break;
          case 6: case 9: rawSegs.push([top(), bottom()]); break;
          case 7: case 8: rawSegs.push([left(), top()]); break;
          case 10: rawSegs.push([left(), bottom()]); rawSegs.push([top(), right()]); break;
        }
      }
    }

    return stitchSegments(rawSegs);
  }

  // --- 14. EXTRACTOR DE TRAZOS REALES (INK RIDGE CENTERLINES — SIN REJILLA ARTIFICIAL) ---
  function genInkRidges(df, layer) {
    const { ridge, w, h } = df.getInkRidgeField();
    const W = df.widthMm, H = df.heightMm;
    const thresh = Math.max(0.08, layer.minThresh / 100);
    const stepPx = Math.max(1, Math.round((layer.spacing / Math.max(W, H)) * Math.max(w, h) * 0.72));
    const gridW = Math.max(24, Math.floor(w / stepPx));
    const gridH = Math.max(24, Math.floor(h / stepPx));

    // Downsample ridge strength & run directional Non-Maximum Suppression to isolate single-pixel centerlines!
    const map = new Float32Array(gridW * gridH);
    for (let gy = 0; gy < gridH; gy++) {
      const sy = Math.min(h - 1, Math.round((gy * (h - 1)) / (gridH - 1)));
      for (let gx = 0; gx < gridW; gx++) {
        const sx = Math.min(w - 1, Math.round((gx * (w - 1)) / (gridW - 1)));
        map[gy * gridW + gx] = ridge[sy * w + sx];
      }
    }

    const active = new Uint8Array(gridW * gridH);
    for (let gy = 1; gy < gridH - 1; gy++) {
      for (let gx = 1; gx < gridW - 1; gx++) {
        const idx = gy * gridW + gx;
        const c = map[idx];
        if (c < thresh) continue;
        // Local peak test along at least one principal axis (isolates stroke centerlines cleanly)
        const peakH = c >= map[idx - 1] && c >= map[idx + 1];
        const peakV = c >= map[idx - gridW] && c >= map[idx + gridW];
        const peakD1 = c >= map[idx - gridW - 1] && c >= map[idx + gridW + 1];
        const peakD2 = c >= map[idx - gridW + 1] && c >= map[idx + gridW - 1];
        if (peakH || peakV || peakD1 || peakD2) {
          active[idx] = 1;
        }
      }
    }

    const mmPerGx = W / Math.max(1, gridW - 1);
    const mmPerGy = H / Math.max(1, gridH - 1);
    const segs = [];

    // Connect adjacent ridge pixels (8-neighborhood) and stitch into crisp continuous strokes
    const nbrs = [[1, 0], [0, 1], [1, 1], [-1, 1]];
    for (let gy = 1; gy < gridH - 1; gy++) {
      for (let gx = 1; gx < gridW - 1; gx++) {
        const idx = gy * gridW + gx;
        if (!active[idx]) continue;
        for (const [ox, oy] of nbrs) {
          const nIdx = (gy + oy) * gridW + (gx + ox);
          if (active[nIdx]) {
            segs.push([
              [gx * mmPerGx, gy * mmPerGy],
              [(gx + ox) * mmPerGx, (gy + oy) * mmPerGy],
            ]);
          }
        }
      }
    }
    return stitchSegments(segs);
  }

  // --- 15. PUNTILLISMO BLUE-NOISE (AGUATINTA ORGÁNICA ESTOCÁSTICA SIN CUADRÍCULA) ---
  function genBlueNoiseStipple(df, layer) {
    const W = df.widthMm, H = df.heightMm;
    const minDistBase = Math.max(0.08, layer.spacing);
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const ch = layer.channel || "luma";

    const cellSize = minDistBase * 0.65;
    const cols = Math.max(8, Math.ceil(W / cellSize));
    const rows = Math.max(8, Math.ceil(H / cellSize));
    const grid = new Int32Array(cols * rows).fill(-1);
    const pts = [];

    // R2 quasi-random low-discrepancy sequence (Phyllotaxis / Kronecker 2D) -> zero moiré!
    const phi2 = 1.324717957244746;
    const alpha1 = 1 / phi2;
    const alpha2 = 1 / (phi2 * phi2);

    const effMaxT = Math.min(1.0, maxT);
    const area = W * H;
    const maxCandidates = Math.min(320000, Math.max(5000, Math.round((area / (minDistBase * minDistBase)) * 5.0)));
    const grainR = Math.max(0.13, Math.min(0.42, minDistBase * 0.42));

    for (let k = 1; k <= maxCandidates; k++) {
      const u = (0.5 + k * alpha1) % 1;
      const v = (0.5 + k * alpha2) % 1;
      const x = u * W;
      const y = v * H;

      const d = df.sample(x, y, ch);
      if (!inBand(d, minT, maxT)) continue;

      // Densidad tonal continua real: distancia ~ 1 / sqrt(tono), sin escalones artificiales
      const norm = Math.max(0.02, Math.min(1.0, (d - minT) / Math.max(0.05, effMaxT - minT)));
      const reqDist = Math.min(minDistBase * 4.2, minDistBase * (0.72 / Math.sqrt(Math.pow(norm, 1.35))));
      const reqDistSq = reqDist * reqDist;
      const searchRad = Math.min(5, Math.max(2, Math.ceil(reqDist / cellSize)));

      const gx = Math.min(cols - 1, Math.max(0, Math.floor(x / cellSize)));
      const gy = Math.min(rows - 1, Math.max(0, Math.floor(y / cellSize)));

      let tooClose = false;
      for (let oy = -searchRad; oy <= searchRad && !tooClose; oy++) {
        const ny = gy + oy;
        if (ny < 0 || ny >= rows) continue;
        for (let ox = -searchRad; ox <= searchRad; ox++) {
          const nx = gx + ox;
          if (nx < 0 || nx >= cols) continue;
          const pIdx = grid[ny * cols + nx];
          if (pIdx >= 0) {
            const dx = pts[pIdx][0] - x;
            const dy = pts[pIdx][1] - y;
            if (dx * dx + dy * dy < reqDistSq) { tooClose = true; break; }
          }
        }
      }
      if (tooClose) continue;

      grid[gy * cols + gx] = pts.length;
      pts.push([x, y, k]);
    }

    const polylines = new Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      const [px, py, k] = pts[i];
      const a = (k * 2.3999632) % (Math.PI * 2);
      const r = grainR * (0.72 + (k % 5) * 0.1);
      polylines[i] = [
        [px + Math.cos(a) * r * 0.5, py + Math.sin(a) * r * 0.5],
        [px + Math.cos(a + 1.9) * r * 0.48, py + Math.sin(a + 1.9) * r * 0.48],
        [px + Math.cos(a + 3.8) * r * 0.5, py + Math.sin(a + 3.8) * r * 0.5],
      ];
    }
    return polylines;
  }

  // --- 16. TALLA MODULADA CONTINUA (VARIABLE-WIDTH ENGRAVING — SIN ESCALONES) ---
  function genVariableEngraving(df, layer, draftMult) {
    const W = df.widthMm, H = df.heightMm;
    const minSafeV = Math.max(0.06, Math.max(W, H) / 3200);
    const spacing = Math.max(minSafeV, layer.spacing * (draftMult || 1));
    const minT = layer.minThresh / 100;
    const rawMaxT = layer.maxThresh ?? 100;
    // Si maxThresh es 100 %, no capar por arriba para que edgeJitter jamás rompa el negro puro (90-100 %)
    const maxT = rawMaxT >= 100 ? 1.5 : rawMaxT / 100;
    const maxAmp = Math.max(0.15, Math.min(spacing * 0.48, (layer.amp || 1.2) * 0.35));
    const ch = layer.channel || "luma";

    const rad = (layer.angle * Math.PI) / 180;
    const dx = Math.cos(rad), dy = Math.sin(rad);
    const nx = -dy, ny = dx;

    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
    for (const [cx, cy] of corners) {
      const u = cx * dx + cy * dy;
      const v = cx * nx + cy * ny;
      if (u < uMin) uMin = u; if (u > uMax) uMax = u;
      if (v < vMin) vMin = v; if (v > vMax) vMax = v;
    }

    const stepMm = Math.max(0.30, spacing * 0.55);
    const polylines = [];
    let flipSign = 1;

    for (let v = vMin - spacing; v <= vMax + spacing; v += spacing) {
      let cur = [];
      let phase = 0;
      for (let u = uMin; u <= uMax; u += stepMm) {
        const bx = u * dx + v * nx;
        const by = u * dy + v * ny;
        if (bx < 0 || bx > W || by < 0 || by > H) {
          if (cur.length >= 2) polylines.push(cur);
          cur = [];
          continue;
        }
        const d = df.sample(bx, by, ch);
        if (inBand(d, minT, maxT)) {
          const norm = Math.max(0, Math.min(1, (d - minT) / Math.max(0.05, maxT - minT)));
          // Continuous thickness via micro-oscillation whose amplitude scales smoothly with tone!
          const wiggle = norm > 0.14 ? (phase % 2 === 0 ? 1 : -1) * flipSign * maxAmp * norm : 0;
          cur.push([bx + nx * wiggle, by + ny * wiggle]);
          phase++;
        } else {
          if (cur.length >= 2) polylines.push(cur);
          cur = [];
          phase = 0;
        }
      }
      if (cur.length >= 2) polylines.push(cur);
      flipSign = -flipSign;
    }
    return polylines;
  }

  // --- 17. CRUZADO PROGRESIVO ADAPTATIVO (1 -> 2 -> 3 DIRECCIONES GRADUALES) ---
  function genCrossAdaptive(df, layer, draftMult) {
    const minT = layer.minThresh;
    const maxT = layer.maxThresh ?? 100;
    const span = Math.max(10, maxT - minT);

    const pass1 = genHandEtching(df, { ...layer, minThresh: minT, maxThresh: maxT, amp: (layer.amp || 0.5) * 0.7 }, draftMult);
    const pass2 = genHandEtching(df, {
      ...layer,
      angle: ((layer.angle + 58 + 90) % 180) - 90,
      minThresh: Math.min(95, Math.round(minT + span * 0.34)),
      maxThresh: maxT,
      spacing: Math.max(0.24, layer.spacing * 0.86),
      amp: (layer.amp || 0.5) * 0.6,
    }, draftMult);
    const pass3 = genHandEtching(df, {
      ...layer,
      angle: ((layer.angle - 55 + 90) % 180) - 90,
      minThresh: Math.min(97, Math.round(minT + span * 0.66)),
      maxThresh: maxT,
      spacing: Math.max(0.22, layer.spacing * 0.72),
      amp: (layer.amp || 0.5) * 0.5,
    }, draftMult);

    return pass1.concat(pass2, pass3);
  }

  // --- 18. CALCO FIEL PARA TÓRCULO (EDT CONCÉNTRICO + EJE MEDIAL DE TRAZOS FINOS) ---
  function edt1d(f, n, v, z, out) {
    let k = 0;
    v[0] = 0;
    z[0] = -1e18;
    z[1] = 1e18;
    for (let q = 1; q < n; q++) {
      const fq = f[q];
      let s;
      while (true) {
        const vk = v[k];
        s = ((fq + q * q) - (f[vk] + vk * vk)) / (2 * (q - vk));
        if (s <= z[k]) {
          k--;
        } else {
          break;
        }
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = 1e18;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      const d = q - v[k];
      out[q] = d * d + f[v[k]];
    }
  }

  function computeBinaryEDTPx(inkMask, w, h) {
    const INF = 1e12;
    const n = w * h;
    const d2 = new Float32Array(n);
    const maxDim = Math.max(w, h);
    const f = new Float32Array(maxDim);
    const out = new Float32Array(maxDim);
    const v = new Int32Array(maxDim);
    const z = new Float32Array(maxDim + 1);

    // Column pass
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        f[y] = inkMask[y * w + x] ? INF : 0;
      }
      edt1d(f, h, v, z, out);
      for (let y = 0; y < h; y++) {
        d2[y * w + x] = out[y];
      }
    }
    // Row pass
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) f[x] = d2[row + x];
      edt1d(f, w, v, z, out);
      for (let x = 0; x < w; x++) {
        const val = out[x];
        d2[row + x] = val > 0 ? Math.sqrt(val) : 0;
      }
    }
    return d2;
  }

  function smoothPolylineChaikin(pl, iterations) {
    if (!pl || pl.length < 3) return pl;
    let pts = pl;
    const first = pts[0], last = pts[pts.length - 1];
    const isClosed = Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.08;
    for (let it = 0; it < iterations; it++) {
      const m = pts.length;
      if (m < 3) break;
      const next = [];
      if (isClosed) {
        const count = m - 1;
        for (let i = 0; i < count; i++) {
          const p0 = pts[i];
          const p1 = pts[(i + 1) % count];
          next.push([0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]]);
          next.push([0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]]);
        }
        if (next.length > 0) next.push([next[0][0], next[0][1]]);
      } else {
        next.push(pts[0]);
        for (let i = 0; i < m - 1; i++) {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          next.push([0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]]);
          next.push([0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]]);
        }
        next.push(pts[m - 1]);
      }
      pts = next;
    }
    return pts;
  }

  function zhangSuenThin(mask, w, h, maxIter) {
    const img = new Uint8Array(mask);
    const toRemove = new Uint8Array(w * h);
    for (let iter = 0; iter < maxIter; iter++) {
      let changed = false;
      for (let sub = 0; sub < 2; sub++) {
        let rmCount = 0;
        for (let y = 1; y < h - 1; y++) {
          const row = y * w;
          for (let x = 1; x < w - 1; x++) {
            const idx = row + x;
            if (!img[idx]) continue;
            const p2 = img[idx - w];
            const p3 = img[idx - w + 1];
            const p4 = img[idx + 1];
            const p5 = img[idx + w + 1];
            const p6 = img[idx + w];
            const p7 = img[idx + w - 1];
            const p8 = img[idx - 1];
            const p9 = img[idx - w - 1];
            const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
            if (B < 2 || B > 6) continue;
            const A =
              ((!p2 && p3) ? 1 : 0) +
              ((!p3 && p4) ? 1 : 0) +
              ((!p4 && p5) ? 1 : 0) +
              ((!p5 && p6) ? 1 : 0) +
              ((!p6 && p7) ? 1 : 0) +
              ((!p7 && p8) ? 1 : 0) +
              ((!p8 && p9) ? 1 : 0) +
              ((!p9 && p2) ? 1 : 0);
            if (A !== 1) continue;
            if (sub === 0) {
              if (p2 * p4 * p6 !== 0) continue;
              if (p4 * p6 * p8 !== 0) continue;
            } else {
              if (p2 * p4 * p8 !== 0) continue;
              if (p2 * p6 * p8 !== 0) continue;
            }
            toRemove[idx] = 1;
            rmCount++;
          }
        }
        if (rmCount > 0) {
          changed = true;
          for (let i = 0; i < img.length; i++) {
            if (toRemove[i]) {
              img[i] = 0;
              toRemove[i] = 0;
            }
          }
        }
      }
      if (!changed) break;
    }
    return img;
  }

  function traceSkeletonPolylines(skel, w, h, mmPerX, mmPerY) {
    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, -1], [1, -1], [-1, 1],
    ];
    const deg = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        if (!skel[idx]) continue;
        let d = 0;
        for (let k = 0; k < 8; k++) {
          if (skel[idx + dirs[k][1] * w + dirs[k][0]]) d++;
        }
        deg[idx] = d;
      }
    }

    const visitedEdge = new Set();
    const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
    const polylines = [];

    function walkFrom(startIdx, nextIdx) {
      const pts = [
        [(startIdx % w) * mmPerX, ((startIdx / w) | 0) * mmPerY],
        [(nextIdx % w) * mmPerX, ((nextIdx / w) | 0) * mmPerY],
      ];
      visitedEdge.add(edgeKey(startIdx, nextIdx));
      let prev = startIdx;
      let cur = nextIdx;
      while (deg[cur] === 2) {
        const cx = cur % w;
        const cy = (cur / w) | 0;
        let found = -1;
        for (let k = 0; k < 8; k++) {
          const nIdx = (cy + dirs[k][1]) * w + (cx + dirs[k][0]);
          if (nIdx !== prev && skel[nIdx] && !visitedEdge.has(edgeKey(cur, nIdx))) {
            found = nIdx;
            break;
          }
        }
        if (found < 0) break;
        visitedEdge.add(edgeKey(cur, found));
        pts.push([(found % w) * mmPerX, ((found / w) | 0) * mmPerY]);
        prev = cur;
        cur = found;
        if (cur === startIdx) break;
      }
      if (pts.length >= 2) polylines.push(pts);
    }

    // 1) Start from endpoints & junctions (deg !== 2) so branches never zigzag
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        if (!skel[idx] || deg[idx] === 2 || deg[idx] === 0) continue;
        for (let k = 0; k < 8; k++) {
          const nIdx = (y + dirs[k][1]) * w + (x + dirs[k][0]);
          if (skel[nIdx] && !visitedEdge.has(edgeKey(idx, nIdx))) {
            walkFrom(idx, nIdx);
          }
        }
      }
    }
    // 2) Remaining closed loops (all deg === 2)
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        if (!skel[idx] || deg[idx] !== 2) continue;
        for (let k = 0; k < 8; k++) {
          const nIdx = (y + dirs[k][1]) * w + (x + dirs[k][0]);
          if (skel[nIdx] && !visitedEdge.has(edgeKey(idx, nIdx))) {
            walkFrom(idx, nIdx);
          }
        }
      }
    }
    return polylines;
  }

  function genInkIntaglio(df, layer, draftMult) {
    const W = df.widthMm, H = df.heightMm;
    const srcW = df.w, srcH = df.h;
    const arr = df.getChannelArray(layer.channel || "luma");
    const minT = Math.max(0.05, (layer.minThresh ?? 24) / 100);
    const maxT = (layer.maxThresh ?? 100) / 100;
    const spacingMm = Math.max(0.06, layer.spacing || 0.22) * (draftMult || 1);
    const fillLevel = Math.max(1, Math.min(6, parseInt(layer.maxRings, 10) || 4));

    // Work on full resolution in HD, mild downsample in Turbo draft
    const stride = draftMult > 1 ? 2 : 1;
    const gw = Math.max(40, Math.floor(srcW / stride));
    const gh = Math.max(40, Math.floor(srcH / stride));
    const n = gw * gh;
    const mmPerX = W / Math.max(1, gw - 1);
    const mmPerY = H / Math.max(1, gh - 1);
    const pxMm = 0.5 * (mmPerX + mmPerY);

    const ink = new Uint8Array(n);
    for (let y = 0; y < gh; y++) {
      const sy = Math.min(srcH - 1, y * stride);
      const sRow = sy * srcW;
      const gRow = y * gw;
      for (let x = 0; x < gw; x++) {
        const v = arr[sRow + Math.min(srcW - 1, x * stride)];
        if (v >= minT && v <= maxT) ink[gRow + x] = 1;
      }
    }

    // 1. Exact Euclidean Distance Transform (in mm from nearest white pixel)
    const distPx = computeBinaryEDTPx(ink, gw, gh);
    const distMm = new Float32Array(n);
    let maxDistMm = 0;
    for (let i = 0; i < n; i++) {
      const d = distPx[i] * pxMm;
      distMm[i] = d;
      if (d > maxDistMm) maxDistMm = d;
    }

    // Local max distance in neighborhood so we cleanly separate thin strokes vs thick shapes
    const localMaxD = new Float32Array(n);
    const rad = Math.max(1, Math.min(3, Math.round((spacingMm * 0.55) / pxMm)));
    for (let y = 0; y < gh; y++) {
      const y0 = Math.max(0, y - rad), y1 = Math.min(gh - 1, y + rad);
      for (let x = 0; x < gw; x++) {
        const idx = y * gw + x;
        if (!ink[idx]) continue;
        const x0 = Math.max(0, x - rad), x1 = Math.min(gw - 1, x + rad);
        let mx = distMm[idx];
        for (let yy = y0; yy <= y1; yy++) {
          const rOff = yy * gw;
          for (let xx = x0; xx <= x1; xx++) {
            const dv = distMm[rOff + xx];
            if (dv > mx) mx = dv;
          }
        }
        localMaxD[idx] = mx;
      }
    }

    const polylines = [];
    const thickThresholdMm = spacingMm * 0.72;

    // 2. Phase A: Crisp Inset Contour (r0) around thick black shapes & white specular highlights
    function interpD(x1, y1, v1, x2, y2, v2, thr) {
      const denom = v2 - v1;
      const t = Math.abs(denom) < 1e-6 ? 0.5 : (thr - v1) / denom;
      return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
    }

    const r0 = spacingMm * 0.40;
    if (maxDistMm >= thickThresholdMm) {
      const rawSegs = [];
      for (let j = 0; j < gh - 1; j++) {
        const y0 = j * mmPerY, y1 = (j + 1) * mmPerY;
        const rRow0 = j * gw, rRow1 = (j + 1) * gw;
        for (let i = 0; i < gw - 1; i++) {
          const vTL = distMm[rRow0 + i];
          const vTR = distMm[rRow0 + i + 1];
          const vBR = distMm[rRow1 + i + 1];
          const vBL = distMm[rRow1 + i];

          const idx =
            (vTL >= r0 ? 8 : 0) |
            (vTR >= r0 ? 4 : 0) |
            (vBR >= r0 ? 2 : 0) |
            (vBL >= r0 ? 1 : 0);
          if (idx === 0 || idx === 15) continue;

          const lm = Math.max(localMaxD[rRow0 + i], localMaxD[rRow0 + i + 1], localMaxD[rRow1 + i + 1], localMaxD[rRow1 + i]);
          if (lm < thickThresholdMm) continue;

          const x0 = i * mmPerX, x1 = (i + 1) * mmPerX;
          const top = () => interpD(x0, y0, vTL, x1, y0, vTR, r0);
          const right = () => interpD(x1, y0, vTR, x1, y1, vBR, r0);
          const bottom = () => interpD(x0, y1, vBL, x1, y1, vBR, r0);
          const left = () => interpD(x0, y0, vTL, x0, y1, vBL, r0);

          switch (idx) {
            case 1: case 14: rawSegs.push([left(), bottom()]); break;
            case 2: case 13: rawSegs.push([bottom(), right()]); break;
            case 3: case 12: rawSegs.push([left(), right()]); break;
            case 4: case 11: rawSegs.push([top(), right()]); break;
            case 5: rawSegs.push([left(), top()]); rawSegs.push([bottom(), right()]); break;
            case 6: case 9: rawSegs.push([top(), bottom()]); break;
            case 7: case 8: rawSegs.push([left(), top()]); break;
            case 10: rawSegs.push([left(), bottom()]); rawSegs.push([top(), right()]); break;
          }
        }
      }
      const ringPls = stitchSegments(rawSegs);
      for (let k = 0; k < ringPls.length; k++) {
        const sm = smoothPolylineChaikin(ringPls[k], 1);
        if (sm.length >= 2) polylines.push(sm);
      }
    }

    // 3. Phase B: Calcographic Burin Core Fill strictly inside thick black cores (zero topographic artifacts!)
    function addCoreHatch(angleDeg, coreMinDistMm, hatchSpacingMm) {
      if (maxDistMm < coreMinDistMm) return;
      const radA = (angleDeg * Math.PI) / 180;
      const dx = Math.cos(radA), dy = Math.sin(radA);
      const nx = -dy, ny = dx;
      const corners = [[0, 0], [W, 0], [0, H], [W, H]];
      let nMin = Infinity, nMax = -Infinity, tMin = Infinity, tMax = -Infinity;
      for (const [cx, cy] of corners) {
        const nv = cx * nx + cy * ny;
        const tv = cx * dx + cy * dy;
        if (nv < nMin) nMin = nv;
        if (nv > nMax) nMax = nv;
        if (tv < tMin) tMin = tv;
        if (tv > tMax) tMax = tv;
      }
      const invW = (gw - 1) / W, invH = (gh - 1) / H;
      const stepT = Math.max(0.10, pxMm * 0.85);
      const minLenSq = 0.16 * 0.16;

      for (let nPos = nMin; nPos <= nMax; nPos += hatchSpacingMm) {
        let inSeg = false;
        let sx = 0, sy = 0, ex = 0, ey = 0;
        const baseX = nPos * nx, baseY = nPos * ny;
        for (let t = tMin; t <= tMax; t += stepT) {
          const x = baseX + t * dx;
          const y = baseY + t * dy;
          let inside = false;
          if (x >= 0 && x <= W && y >= 0 && y <= H) {
            const gx = (x * invW) | 0;
            const gy = (y * invH) | 0;
            inside = distMm[gy * gw + gx] >= coreMinDistMm;
          }
          if (inside) {
            if (!inSeg) { sx = x; sy = y; inSeg = true; }
            ex = x; ey = y;
          } else if (inSeg) {
            const ddx = ex - sx, ddy = ey - sy;
            if (ddx * ddx + ddy * ddy >= minLenSq) polylines.push([[sx, sy], [ex, ey]]);
            inSeg = false;
          }
        }
        if (inSeg) {
          const ddx = ex - sx, ddy = ey - sy;
          if (ddx * ddx + ddy * ddy >= minLenSq) polylines.push([[sx, sy], [ex, ey]]);
        }
      }
    }

    const baseAngle = typeof layer.angle === "number" ? layer.angle : -42;
    if (fillLevel >= 2) {
      // Primary burin fill inside thick black areas (leaves safe gap from r0 contour)
      addCoreHatch(baseAngle, spacingMm * 0.72, spacingMm);
    }
    if (fillLevel >= 3) {
      // Secondary cross-burin strictly in deeper black cores (velvet intaglio black on press!)
      addCoreHatch(baseAngle + 76, spacingMm * 1.15, spacingMm * (fillLevel >= 5 ? 0.95 : 1.15));
    }
    if (fillLevel >= 5) {
      // Deepest black nucleus reinforcement
      addCoreHatch(baseAngle - 52, spacingMm * 1.65, spacingMm * 1.1);
    }

    // 4. Phase C: Thin-Stroke Medial Axis (Zhang-Suen skeleton for fine hatching, stipples & leaf veins)
    const thinBand = new Uint8Array(n);
    const bandLimitMm = spacingMm * 0.88;
    for (let i = 0; i < n; i++) {
      if (ink[i] && localMaxD[i] < bandLimitMm) {
        thinBand[i] = 1;
      }
    }

    const skel = zhangSuenThin(thinBand, gw, gh, 8);
    const skelPls = traceSkeletonPolylines(skel, gw, gh, mmPerX, mmPerY);
    for (let k = 0; k < skelPls.length; k++) {
      const pl = skelPls[k];
      if (pl.length < 2) continue;
      if (pl.length === 2) {
        const d = Math.hypot(pl[1][0] - pl[0][0], pl[1][1] - pl[0][1]);
        if (d < 0.16) continue;
      }
      polylines.push(smoothPolylineChaikin(pl, 2));
    }

    return polylines;
  }

  // --- 19. PUNTEADO LÁSER (11 PUNTAS / PUNZONES + ROTACIÓN + ERROR + PATRONES EULER / HEX / R2) ---
  function genLaserDots(df, layer, draftMult) {
    const W = df.widthMm, H = df.heightMm;
    const baseStep = Math.max(0.05, Math.min(1.5, layer.spacing || 0.38));
    // Guard against browser freeze on huge plates while still allowing true solid 100% black (~0.10mm on 150x225mm)
    const maxCells = draftMult > 1 ? 180000 : 1450000;
    const safeMinStep = Math.sqrt((W * H) / maxCells);
    const step = Math.max(safeMinStep, Math.min(1.5, baseStep * (draftMult || 1)));

    const minT = (layer.minThresh ?? 8) / 100;
    const maxT = (layer.maxThresh ?? 100) / 100;
    const ch = layer.channel || "luma";
    const mode = layer.dotMode || "floyd";
    const tip = layer.dotTip || "dot";
    const baseTipR = Math.max(0.04, Math.min(0.90, (typeof layer.dotSize === "number" ? layer.dotSize : 0.32) * 0.5));
    const jitterMm = Math.max(0, Math.min(0.4, typeof layer.dotJitter === "number" ? layer.dotJitter : 0.05));
    const baseRad = ((typeof layer.angle === "number" ? layer.angle : 0) * Math.PI) / 180;
    const rotJitterRad = (Math.max(0, Math.min(180, typeof layer.dotRotJitter === "number" ? layer.dotRotJitter : 0)) * Math.PI) / 180;
    const toneScale = !!layer.dotToneScale;
    const noBleed = layer.dotNoBleed !== false;
    const halfPulse = 0.045; // 0.09 mm pure laser dot pulse
    const polylines = [];
    const mixTypes = ["dot", "dash", "plus", "cross", "triangle"];

    // Precomputed unit polygons (before rotation & scaling by r)
    const SQRT3_2 = 0.8660254037844386;
    const STAR5_PTS = [];
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const rr = (i & 1) === 0 ? 1.0 : 0.42;
      STAR5_PTS.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    const TRI_PTS = [];
    for (let i = 0; i <= 3; i++) {
      const a = -Math.PI * 0.5 + (i * 2 * Math.PI) / 3;
      TRI_PTS.push([Math.cos(a), Math.sin(a)]);
    }

    function pushTip(px, py, localTone, seedX, seedY) {
      let x = px, y = py;
      if (jitterMm > 0) {
        const ang = hash2D(seedX, seedY, 71) * Math.PI * 2;
        const rad = Math.sqrt(hash2D(seedX, seedY, 137)) * jitterMm;
        x += Math.cos(ang) * rad;
        y += Math.sin(ang) * rad;
      }
      if (x < 0 || x > W || y < 0 || y > H) return;

      let activeTip = tip;
      if (activeTip === "mix") {
        activeTip = mixTypes[(hash2D(seedX, seedY, 307) * mixTypes.length) | 0] || "dot";
      }

      if (activeTip === "dot") {
        polylines.push([[x - halfPulse, y], [x + halfPulse, y]]);
        return;
      }

      const tNorm = localTone < 0 ? 0 : localTone > 1 ? 1 : localTone;
      const r = toneScale ? baseTipR * (0.38 + 0.62 * tNorm) : baseTipR;
      const rotErr = rotJitterRad > 0 ? (hash2D(seedX, seedY, 211) * 2 - 1) * rotJitterRad : 0;
      const theta = baseRad + rotErr;
      const c = Math.cos(theta), s = Math.sin(theta);

      if (activeTip === "dash") {
        const dx = r * c, dy = r * s;
        polylines.push([[x - dx, y - dy], [x + dx, y + dy]]);
      } else if (activeTip === "plus") {
        const dx = r * c, dy = r * s;
        polylines.push([[x - dx, y - dy], [x + dx, y + dy]]);
        polylines.push([[x + dy, y - dx], [x - dy, y + dx]]);
      } else if (activeTip === "cross") {
        const th2 = theta + Math.PI * 0.25;
        const dx = r * Math.cos(th2), dy = r * Math.sin(th2);
        polylines.push([[x - dx, y - dy], [x + dx, y + dy]]);
        polylines.push([[x + dy, y - dx], [x - dy, y + dx]]);
      } else if (activeTip === "asterisk") {
        // 3 crossed strokes at 0°, 60°, 120° (6-point star)
        const dx0 = r * c, dy0 = r * s;
        const c60 = c * 0.5 - s * SQRT3_2, s60 = s * 0.5 + c * SQRT3_2;
        const c120 = -c * 0.5 - s * SQRT3_2, s120 = -s * 0.5 + c * SQRT3_2;
        polylines.push([[x - dx0, y - dy0], [x + dx0, y + dy0]]);
        polylines.push([[x - r * c60, y - r * s60], [x + r * c60, y + r * s60]]);
        polylines.push([[x - r * c120, y - r * s120], [x + r * c120, y + r * s120]]);
      } else if (activeTip === "triangle") {
        const pts = new Array(4);
        for (let i = 0; i < 4; i++) {
          const lx = TRI_PTS[i][0] * r, ly = TRI_PTS[i][1] * r;
          pts[i] = [x + lx * c - ly * s, y + lx * s + ly * c];
        }
        polylines.push(pts);
      } else if (activeTip === "square") {
        const sr = r * 0.78;
        const ux = sr * c, uy = sr * s;
        const vx = -sr * s, vy = sr * c;
        polylines.push([
          [x - ux - vx, y - uy - vy],
          [x + ux - vx, y + uy - vy],
          [x + ux + vx, y + uy + vy],
          [x - ux + vx, y - uy + vy],
          [x - ux - vx, y - uy - vy],
        ]);
      } else if (activeTip === "diamond") {
        // Classic elongated burin lozenge
        const rx = r * 0.65, ry = r * 1.05;
        const p0 = [x - ry * s, y + ry * c];
        polylines.push([
          p0,
          [x + rx * c, y + rx * s],
          [x + ry * s, y - ry * c],
          [x - rx * c, y - rx * s],
          p0,
        ]);
      } else if (activeTip === "chevron") {
        const lx1 = -r * 0.78, ly1 = -r * 0.48;
        const lx2 = 0, ly2 = r * 0.62;
        const lx3 = r * 0.78, ly3 = -r * 0.48;
        polylines.push([
          [x + lx1 * c - ly1 * s, y + lx1 * s + ly1 * c],
          [x + lx2 * c - ly2 * s, y + lx2 * s + ly2 * c],
          [x + lx3 * c - ly3 * s, y + lx3 * s + ly3 * c],
        ]);
      } else if (activeTip === "star5") {
        const pts = new Array(11);
        for (let i = 0; i < 11; i++) {
          const lx = STAR5_PTS[i][0] * r, ly = STAR5_PTS[i][1] * r;
          pts[i] = [x + lx * c - ly * s, y + lx * s + ly * c];
        }
        polylines.push(pts);
      } else {
        polylines.push([[x - halfPulse, y], [x + halfPulse, y]]);
      }
    }

    // Mode 0: Trama ordenada geométrica (Matriz Bayer 8×8 · Cero caos, cero derrame)
    if (mode === "ordered_bayer") {
      const BAYER8 = [
         0, 32,  8, 40,  2, 34, 10, 42,
        48, 16, 56, 24, 50, 18, 58, 26,
        12, 44,  4, 36, 14, 46,  6, 38,
        60, 28, 52, 20, 62, 30, 54, 22,
         3, 35, 11, 43,  1, 33,  9, 41,
        51, 19, 59, 27, 49, 17, 57, 25,
        15, 47,  7, 39, 13, 45,  5, 37,
        63, 31, 55, 23, 61, 29, 53, 21,
      ];
      const cols = Math.max(8, Math.floor(W / step));
      const rows = Math.max(8, Math.floor(H / step));
      const offX = (W - (cols - 1) * step) * 0.5;
      const offY = (H - (rows - 1) * step) * 0.5;
      const span = Math.max(0.05, maxT - minT);

      for (let y = 0; y < rows; y++) {
        const py = offY + y * step;
        const by = (y & 7) << 3;
        for (let x = 0; x < cols; x++) {
          const px = offX + x * step;
          const d = df.sample(px, py, ch);
          if (!inBand(d, minT, maxT)) continue;
          const val = (d - minT) / span;
          const th = (BAYER8[by + (x & 7)] + 0.5) / 64.0;
          if (val >= th) {
            pushTip(px, py, val, x, y);
          }
        }
      }
      return polylines;
    }

    // Mode A: Filotaxis / Espiral Áurea de Euler-Vogel (ángulo áureo 137.508°)
    if (mode === "euler_vogel") {
      const cx = W * 0.5, cy = H * 0.5;
      const maxR = Math.hypot(cx, cy) + step;
      const c = step * 0.58;
      const maxK = Math.min(maxCells, Math.ceil((maxR / c) * (maxR / c)));
      const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // ~2.3999632 rad (137.507764°)
      let errAcc = 0;

      for (let k = 1; k <= maxK; k++) {
        const r = c * Math.sqrt(k);
        const theta = k * goldenAngle;
        const px = cx + r * Math.cos(theta);
        const py = cy + r * Math.sin(theta);
        if (px < 0 || px > W || py < 0 || py > H) continue;

        const d = df.sample(px, py, ch);
        const inside = inBand(d, minT, maxT);
        if (noBleed && !inside) {
          errAcc = 0;
          continue;
        }
        const val = inside ? (d - minT) / Math.max(0.05, maxT - minT) : 0;
        const cur = val + errAcc;
        if (cur >= 0.5) {
          pushTip(px, py, val, k, k ^ 31);
          errAcc = cur - 1.0;
        } else {
          errAcc = cur;
        }
        // Clamp error accumulator so white borders don't starve adjacent dark shapes
        if (errAcc > 0.65) errAcc = 0.65;
        else if (errAcc < -0.65) errAcc = -0.65;
      }
      return polylines;
    }

    // Mode B: Secuencia cuasi-aleatoria R2 (Constante plástica φ2 — Aguatinta isotrópica sin rejilla)
    if (mode === "r2_quasi") {
      const phi2 = 1.324717957244746;
      const a1 = 1 / phi2;
      const a2 = 1 / (phi2 * phi2);
      const totalPts = Math.min(maxCells, Math.max(400, Math.round((W * H) / (step * step))));
      for (let k = 1; k <= totalPts; k++) {
        const u = (0.5 + k * a1) % 1;
        const v = (0.5 + k * a2) % 1;
        const px = u * W;
        const py = v * H;
        const d = df.sample(px, py, ch);
        if (!inBand(d, minT, maxT)) continue;
        const val = (d - minT) / Math.max(0.05, maxT - minT);
        const rank = (k * 0.61803398875) % 1;
        if (val >= rank) {
          pushTip(px, py, val, k, k * 3);
        }
      }
      return polylines;
    }

    // Modes C, D, E: Lattice + Serpentine Floyd-Steinberg (floyd | hex | euler_wave)
    const isHex = mode === "hex";
    const isEulerWave = mode === "euler_wave";
    const rowStep = isHex ? step * 0.8660254 : step;
    const cols = Math.max(8, Math.floor(W / step));
    const rows = Math.max(8, Math.floor(H / rowStep));
    const offX = (W - (cols - 1) * step) * 0.5;
    const offY = (H - (rows - 1) * rowStep) * 0.5;
    const buf = new Float32Array(cols * rows);
    const inBandMask = noBleed ? new Uint8Array(cols * rows) : null;
    const origTone = toneScale ? new Float32Array(cols * rows) : null;

    const eulerFreq = (Math.PI * 2) / Math.max(2.5, step * 9.0);
    const eulerAmp = Math.max(step * 0.30, jitterMm * 0.85);

    for (let y = 0; y < rows; y++) {
      const pyBase = offY + y * rowStep;
      const hexShift = isHex && (y & 1) ? step * 0.5 : 0;
      const rowOff = y * cols;
      for (let x = 0; x < cols; x++) {
        let px = offX + x * step + hexShift;
        let py = pyBase;
        if (isEulerWave) {
          const th = px * eulerFreq * 1.0 + py * eulerFreq * 0.618034 + Math.sin(px * eulerFreq * 0.382) * 1.4;
          px += Math.cos(th) * eulerAmp;
          py += Math.sin(th) * eulerAmp;
        }
        const d = df.sample(px, py, ch);
        if (inBand(d, minT, maxT)) {
          const v = (d - minT) / Math.max(0.05, maxT - minT);
          buf[rowOff + x] = v;
          if (inBandMask) inBandMask[rowOff + x] = 1;
          if (origTone) origTone[rowOff + x] = v;
        }
      }
    }

    for (let y = 0; y < rows; y++) {
      const ltr = (y & 1) === 0;
      const xStart = ltr ? 0 : cols - 1;
      const xEnd = ltr ? cols : -1;
      const xStep = ltr ? 1 : -1;
      const pyBase = offY + y * rowStep;
      const hexShift = isHex && (y & 1) ? step * 0.5 : 0;

      for (let x = xStart; x !== xEnd; x += xStep) {
        const idx = y * cols + x;
        if (inBandMask && !inBandMask[idx]) continue;
        const oldVal = buf[idx];
        const fire = oldVal >= 0.5 ? 1 : 0;
        const err = oldVal - fire;

        if (fire) {
          let px = offX + x * step + hexShift;
          let py = pyBase;
          if (isEulerWave) {
            const th = px * eulerFreq * 1.0 + py * eulerFreq * 0.618034 + Math.sin(px * eulerFreq * 0.382) * 1.4;
            px += Math.cos(th) * eulerAmp;
            py += Math.sin(th) * eulerAmp;
          }
          pushTip(px, py, origTone ? origTone[idx] : 1.0, x, y);
        }

        const xn = x + xStep;
        if (xn >= 0 && xn < cols && (!inBandMask || inBandMask[idx + xStep])) {
          buf[idx + xStep] += err * (7 / 16);
        }
        if (y + 1 < rows) {
          const nextRow = (y + 1) * cols;
          const xp = x - xStep;
          if (xp >= 0 && xp < cols && (!inBandMask || inBandMask[nextRow + xp])) {
            buf[nextRow + xp] += err * (3 / 16);
          }
          if (!inBandMask || inBandMask[nextRow + x]) {
            buf[nextRow + x] += err * (5 / 16);
          }
          if (xn >= 0 && xn < cols && (!inBandMask || inBandMask[nextRow + xn])) {
            buf[nextRow + xn] += err * (1 / 16);
          }
        }
      }
    }
    return polylines;
  }

  // Atomic Whole-Stroke Zone Filter: NEVER splits a vector stroke in half!
  // If `wholeRule === "any"`, touching even 1 point includes the entire stroke.
  // Otherwise ("majority"), the stroke stays whole in the zone where its majority/midpoint resides.
  function filterWholePolylinesByZone(polylines, df, zone, wholeRule = "majority") {
    if (!df.hasZones || !zone || zone === "all") return polylines;
    const out = [];
    for (let i = 0; i < polylines.length; i++) {
      const pl = polylines[i];
      if (!pl || pl.length < 2) continue;
      const len = pl.length;
      if (len <= 3) {
        // Atomic micro-arcs/dots: check midpoint directly so border dots never leak outside zone
        const m = pl[len >> 1];
        if (df.isInZone(m[0], m[1], zone)) out.push(pl);
        continue;
      }
      let inside = 0;
      const step = Math.max(1, (len / 9) | 0);
      let checked = 0;
      for (let j = 0; j < len; j += step) {
        if (df.isInZone(pl[j][0], pl[j][1], zone)) inside++;
        checked++;
      }
      const keep = wholeRule === "any" ? inside > 0 : inside * 2 >= checked;
      if (keep) out.push(pl);
    }
    return out;
  }

  function clipPolylinesToZone(polylines, df, zone) {
    if (!df.hasZones || !zone || zone === "all") return polylines;
    const out = [];
    for (let i = 0; i < polylines.length; i++) {
      const pl = polylines[i];
      let cur = [];
      for (let j = 0; j < pl.length; j++) {
        const pt = pl[j];
        if (df.isInZone(pt[0], pt[1], zone)) {
          cur.push(pt);
        } else {
          if (cur.length >= 2) out.push(cur);
          cur = [];
        }
      }
      if (cur.length >= 2) out.push(cur);
    }
    return out;
  }

  function createZoneScopedDf(df, zone) {
    if (!df.hasZones || !zone || zone === "all") return df;
    return {
      w: df.w,
      h: df.h,
      widthMm: df.widthMm,
      heightMm: df.heightMm,
      hasZones: df.hasZones,
      getOrientationField: () => df.getOrientationField(),
      getEdgeField: () => df.getEdgeField(),
      getInkRidgeField: () => df.getInkRidgeField(),
      getChannelArray: (ch = "luma") => df.getZonedChannelArray(ch, zone),
      sample(xMm, yMm, ch = "luma") {
        if (!df.isInZone(xMm, yMm, zone)) return 0;
        return df.sample(xMm, yMm, ch);
      },
    };
  }

  function generateLayerResult(df, layer, optimizeForExport, options) {
    const draft = !!(options && options.draft);
    const draftMult = draft ? 1.55 : 1.0;
    const effectiveLayer = draft ? { ...layer, spacing: layer.spacing * draftMult } : layer;
    const rawZone = layer.zone || "all";
    const zone =
      rawZone === "all" && Array.isArray(layer.excludeZones) && layer.excludeZones.length > 0
        ? "excl:" + layer.excludeZones.join(",")
        : rawZone;
    const wholeStroke = !(options && options.wholeStroke === false);
    const isGenPattern =
      layer.pattern === "hilorama" ||
      layer.pattern === "tsp_one_line" ||
      layer.pattern === "voronoi_net" ||
      layer.pattern === "scribble_walk" ||
      layer.pattern === "hilbert_peano";
    const usesFullField =
      !isGenPattern && (
        wholeStroke ||
        layer.pattern === "edges" ||
        layer.pattern === "contours" ||
        layer.pattern === "ink_ridges" ||
        layer.pattern === "ink_intaglio"
      );
    const layerDf = !usesFullField ? createZoneScopedDf(df, zone) : df;

    let polylines;
    switch (layer.pattern) {
      case "hilorama": polylines = global.GenerativeEngine ? global.GenerativeEngine.genHilorama(layerDf, effectiveLayer, draftMult) : []; break;
      case "tsp_one_line": polylines = global.GenerativeEngine ? global.GenerativeEngine.genTspOneLine(layerDf, effectiveLayer, draftMult) : []; break;
      case "voronoi_net": polylines = global.GenerativeEngine ? global.GenerativeEngine.genVoronoiNet(layerDf, effectiveLayer, draftMult) : []; break;
      case "scribble_walk": polylines = global.GenerativeEngine ? global.GenerativeEngine.genScribbleWalk(layerDf, effectiveLayer, draftMult) : []; break;
      case "hilbert_peano": polylines = global.GenerativeEngine ? global.GenerativeEngine.genHilbertAdaptive(layerDf, effectiveLayer, draftMult) : []; break;
      case "ink_intaglio": polylines = genInkIntaglio(layerDf, effectiveLayer, draftMult); break;
      case "laser_dots": polylines = genLaserDots(layerDf, effectiveLayer, draftMult); break;
      case "ink_ridges": polylines = genInkRidges(layerDf, effectiveLayer); break;
      case "bluenoise": polylines = genBlueNoiseStipple(layerDf, effectiveLayer); break;
      case "variable_engraving": polylines = genVariableEngraving(layerDf, effectiveLayer, draftMult); break;
      case "cross_adaptive": polylines = genCrossAdaptive(layerDf, effectiveLayer, draftMult); break;
      case "etching": polylines = genHandEtching(layerDf, layer, draftMult); break;
      case "aquatint": polylines = genAquatint(layerDf, effectiveLayer); break;
      case "edges": polylines = genNeedleEdges(layerDf, effectiveLayer); break;
      case "multiring": polylines = genMultiRingCircles(layerDf, effectiveLayer); break;
      case "cellspiral": polylines = genCellSpirals(layerDf, effectiveLayer); break;
      case "circles": polylines = genConcentricCircles(layerDf, effectiveLayer); break;
      case "spiral": polylines = genSpiral(layerDf, effectiveLayer); break;
      case "flow": polylines = genFlowField(layerDf, effectiveLayer); break;
      case "guilloche": polylines = genModulatedGuilloche(layerDf, effectiveLayer); break;
      case "mezzotint": polylines = genMezzotint(layerDf, effectiveLayer); break;
      case "waves": polylines = genWaves(layerDf, effectiveLayer); break;
      case "contours": polylines = genContours(layerDf, effectiveLayer); break;
      case "lines":
      default:
        polylines = genParallelLines(layerDf, layer, draftMult); break;
    }

    if (zone !== "all" && df.hasZones) {
      if (wholeStroke) {
        polylines = filterWholePolylinesByZone(polylines, df, zone, options && options.wholeRule ? options.wholeRule : "majority");
      } else {
        polylines = clipPolylinesToZone(polylines, df, zone);
      }
    }

    // V3 Ramer-Douglas-Peucker node reduction (shrinks SVG size 30-45% for RPi3 without losing curve fidelity)
    const rawRdp = options && typeof options.rdpTolerance === "number" ? options.rdpTolerance : 0.035;
    const rdpTol =
      layer.pattern === "variable_engraving" ? Math.min(rawRdp, 0.012) :
      layer.pattern === "ink_intaglio" ? Math.min(rawRdp, 0.018) :
      rawRdp;
    if (
      rdpTol > 0 &&
      polylines.length > 0 &&
      layer.pattern !== "bluenoise" &&
      layer.pattern !== "aquatint" &&
      layer.pattern !== "laser_dots" &&
      layer.pattern !== "hilorama" &&
      layer.pattern !== "voronoi_net" &&
      layer.pattern !== "hilbert_peano"
    ) {
      const simplified = new Array(polylines.length);
      for (let i = 0; i < polylines.length; i++) {
        simplified[i] = polylines[i].length > 3 ? simplifyPolyline(polylines[i], rdpTol) : polylines[i];
      }
      polylines = simplified;
    }

    // IMPORTANT PERFORMANCE WIN:
    // Only run O(N^2) nearest-neighbor laser path sorting on EXPORT (never during live preview!)
    if (optimizeForExport && polylines.length > 2) {
      polylines = optimizePolylines(polylines);
    }

    const passes = Math.max(1, Math.min(5, parseInt(layer.passes, 10) || 1));
    const rad = ((layer.angle || 0) * Math.PI) / 180;
    const nx = -Math.sin(rad), ny = Math.cos(rad);
    let finalPolylines = polylines;

    if (passes > 1 && polylines.length > 0) {
      finalPolylines = [];
      for (let p = 0; p < passes; p++) {
        const shiftAmt = (p - (passes - 1) * 0.5) * 0.045;
        const ox = layer.pattern === "lines" || layer.pattern === "etching" ? nx * shiftAmt : 0;
        const oy = layer.pattern === "lines" || layer.pattern === "etching" ? ny * shiftAmt : 0;
        if (p % 2 === 0) {
          for (const pl of polylines) finalPolylines.push(shiftPolyline(pl, ox, oy));
        } else {
          for (let i = polylines.length - 1; i >= 0; i--) {
            finalPolylines.push(shiftPolyline(polylines[i].slice().reverse(), ox, oy));
          }
        }
      }
    }

    const dec =
      layer.spacing < 0.65 ||
      layer.pattern === "contours" ||
      layer.pattern === "edges" ||
      layer.pattern === "ink_ridges" ||
      layer.pattern === "variable_engraving" ||
      layer.pattern === "bluenoise" ||
      layer.pattern === "multiring" ||
      layer.pattern === "cellspiral"
        ? 2
        : 1;
    let nodes = 0;
    let lengthMm = 0;
    for (let i = 0; i < finalPolylines.length; i++) {
      const pl = finalPolylines[i];
      nodes += pl.length;
      for (let j = 1; j < pl.length; j++) {
        lengthMm += Math.hypot(pl[j][0] - pl[j - 1][0], pl[j][1] - pl[j - 1][1]);
      }
    }

    // LAZY SVG SERIALIZATION: do NOT allocate multi-MB pathD strings during live preview!
    // Estimate exact bytes cleanly (~11.5 bytes per node at 1 dec, ~13.5 at 2 dec)
    const estBytes = Math.round(nodes * (dec === 2 ? 13.2 : 11.2)) + 520;

    return {
      polylines: finalPolylines,
      pathD: null,
      dec,
      draft,
      optimized: !!optimizeForExport,
      pathCount: finalPolylines.length,
      nodes,
      lengthMm,
      estBytes,
    };
  }

  function getPathD(result, widthMm, flipHorizontalForExport) {
    if (!flipHorizontalForExport && result.pathD) return result.pathD;
    const dStr = polylinesToPathD(result.polylines, widthMm, !!flipHorizontalForExport, result.dec);
    if (!flipHorizontalForExport) result.pathD = dStr;
    return dStr;
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sanitizeFilename(str) {
    return String(str)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "capa";
  }

  function buildSingleLayerSVG(layer, result, widthMm, heightMm, includeRegBorder, flipHorizontalForExport) {
    const dStr = getPathD(result, widthMm, flipHorizontalForExport);
    const mirrorNote = flipHorizontalForExport ? " [ESPEJADO PARA TORCULO]" : "";

    const regBlock = includeRegBorder
      ? `  <g inkscape:groupmode="layer" inkscape:label="00 Registro exterior ${widthMm}x${heightMm}mm" id="registro_exterior">\n` +
        `    <rect x="0" y="0" width="${widthMm}" height="${heightMm}" fill="none" stroke="#ff00ff" stroke-width="0.15" />\n` +
        `  </g>\n`
      : "";

    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n` +
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" ` +
      `width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${widthMm} ${heightMm}" version="1.1">\n` +
      `  <title>${escapeXml(layer.name)}${mirrorNote} — 100% Vector fill=none (${widthMm}x${heightMm} mm)</title>\n` +
      regBlock +
      `  <g inkscape:groupmode="layer" inkscape:label="${escapeXml(layer.name)}" id="capa_${sanitizeFilename(layer.name)}">\n` +
      `    <path d="${dStr}" fill="none" stroke="${layer.color}" stroke-width="0.15" stroke-linecap="round" stroke-linejoin="round" />\n` +
      `  </g>\n` +
      `</svg>\n`
    );
  }

  function buildMasterSVG(activePairs, widthMm, heightMm, includeRegBorder, flipHorizontalForExport) {
    const mirrorNote = flipHorizontalForExport ? " [ESPEJADO PARA TORCULO]" : "";
    const regBlock = includeRegBorder
      ? `  <g inkscape:groupmode="layer" inkscape:label="00 Registro exterior ${widthMm}x${heightMm}mm" id="registro_exterior">\n` +
        `    <rect x="0" y="0" width="${widthMm}" height="${heightMm}" fill="none" stroke="#ff00ff" stroke-width="0.15" />\n` +
        `  </g>\n`
      : "";

    const body = activePairs
      .map(({ layer, result }, idx) => {
        const lid = `capa_${String(idx + 1).padStart(2, "0")}_${sanitizeFilename(layer.name)}`;
        const dStr = getPathD(result, widthMm, flipHorizontalForExport);
        return (
          `  <g inkscape:groupmode="layer" inkscape:label="${escapeXml(layer.name)}" id="${lid}">\n` +
          `    <path d="${dStr}" fill="none" stroke="${layer.color}" stroke-width="0.15" stroke-linecap="round" stroke-linejoin="round" />\n` +
          `  </g>`
        );
      })
      .join("\n");

    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n` +
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" ` +
      `width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${widthMm} ${heightMm}" version="1.1">\n` +
      `  <title>GrabadoLaser V4 Maestro${mirrorNote} — ${activePairs.length} capas (${widthMm}x${heightMm} mm)</title>\n` +
      regBlock +
      body +
      `\n</svg>\n`
    );
  }

  // --- ZERO-DEPENDENCY STORE-MODE ZIP BUILDER ---
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipBlob(files) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = encoder.encode(file.content);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lh = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      new Uint8Array(lh, 30).set(nameBytes);
      localParts.push(new Uint8Array(lh), dataBytes);

      const ch = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(ch, 46).set(nameBytes);
      centralParts.push(new Uint8Array(ch));
      offset += 30 + nameBytes.length + size;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], {
      type: "application/zip",
    });
  }

  global.VectorEngine = {
    computeImageFields,
    generateLayerResult,
    buildSingleLayerSVG,
    buildMasterSVG,
    buildZipBlob,
    sanitizeFilename,
  };
})(window);
