// Pure client-side ISO/IEC 18004 QR Code (v1-v15 EC Level M) and ISO/IEC 15417 Code 128B/C encoder.
// Zero external network requests — runs 100% inside browser memory.

// ==================== QR CODE ENGINE ====================

interface QrVersionSpec {
  version: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocksG1: number;
  dataG1: number;
  blocksG2: number;
  dataG2: number;
  alignCoords: number[];
}

// Verified ISO/IEC 18004 Level M specs (Versions 1..15, Byte Mode supports up to ~412 UTF-8 bytes)
const QR_LEVEL_M_SPECS: QrVersionSpec[] = [
  { version: 1, dataCodewords: 16, ecPerBlock: 10, blocksG1: 1, dataG1: 16, blocksG2: 0, dataG2: 0, alignCoords: [] },
  { version: 2, dataCodewords: 28, ecPerBlock: 16, blocksG1: 1, dataG1: 28, blocksG2: 0, dataG2: 0, alignCoords: [6, 18] },
  { version: 3, dataCodewords: 44, ecPerBlock: 26, blocksG1: 1, dataG1: 44, blocksG2: 0, dataG2: 0, alignCoords: [6, 22] },
  { version: 4, dataCodewords: 64, ecPerBlock: 18, blocksG1: 2, dataG1: 32, blocksG2: 0, dataG2: 0, alignCoords: [6, 26] },
  { version: 5, dataCodewords: 86, ecPerBlock: 24, blocksG1: 2, dataG1: 43, blocksG2: 0, dataG2: 0, alignCoords: [6, 30] },
  { version: 6, dataCodewords: 108, ecPerBlock: 16, blocksG1: 4, dataG1: 27, blocksG2: 0, dataG2: 0, alignCoords: [6, 34] },
  { version: 7, dataCodewords: 124, ecPerBlock: 18, blocksG1: 4, dataG1: 31, blocksG2: 0, dataG2: 0, alignCoords: [6, 22, 38] },
  { version: 8, dataCodewords: 154, ecPerBlock: 22, blocksG1: 2, dataG1: 38, blocksG2: 2, dataG2: 39, alignCoords: [6, 24, 42] },
  { version: 9, dataCodewords: 182, ecPerBlock: 22, blocksG1: 3, dataG1: 36, blocksG2: 2, dataG2: 37, alignCoords: [6, 26, 46] },
  { version: 10, dataCodewords: 216, ecPerBlock: 26, blocksG1: 4, dataG1: 43, blocksG2: 1, dataG2: 44, alignCoords: [6, 28, 50] },
  { version: 11, dataCodewords: 254, ecPerBlock: 30, blocksG1: 1, dataG1: 50, blocksG2: 4, dataG2: 51, alignCoords: [6, 30, 54] },
  { version: 12, dataCodewords: 290, ecPerBlock: 22, blocksG1: 6, dataG1: 36, blocksG2: 2, dataG2: 37, alignCoords: [6, 32, 58] },
  { version: 13, dataCodewords: 334, ecPerBlock: 22, blocksG1: 8, dataG1: 37, blocksG2: 1, dataG2: 38, alignCoords: [6, 34, 62] },
  { version: 14, dataCodewords: 365, ecPerBlock: 24, blocksG1: 4, dataG1: 40, blocksG2: 5, dataG2: 41, alignCoords: [6, 26, 46, 66] },
  { version: 15, dataCodewords: 415, ecPerBlock: 24, blocksG1: 5, dataG1: 41, blocksG2: 5, dataG2: 42, alignCoords: [6, 26, 48, 70] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_EXP[i + 255] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(ecCount: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecCount; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildRsGenerator(ecCount);
  const work = new Uint8Array(data.length + ecCount);
  work.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = work[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        work[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return work.subarray(data.length);
}

function encodeQrPayloadCodewords(utf8: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const countBits = spec.version >= 10 ? 16 : 8;
  const totalBits = spec.dataCodewords * 8;
  const bits: number[] = [];

  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode indicator 0100 (Byte mode)
  pushBits(0b0100, 4);
  pushBits(utf8.length, countBits);
  for (const b of utf8) pushBits(b, 8);

  // Terminator up to 4 zero bits
  const term = Math.min(4, totalBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);

  // Align to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) {
      byte = (byte << 1) | bits[i * 8 + b];
    }
    codewords[i] = byte;
  }

  let padToggle = 0;
  for (let i = bits.length / 8; i < spec.dataCodewords; i++) {
    codewords[i] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }

  // Split into RS blocks & interleave
  const blocks: { data: Uint8Array; ec: Uint8Array }[] = [];
  let cursor = 0;
  for (let i = 0; i < spec.blocksG1; i++) {
    const slice = codewords.subarray(cursor, cursor + spec.dataG1);
    blocks.push({ data: slice, ec: computeRsRemainder(slice, spec.ecPerBlock) });
    cursor += spec.dataG1;
  }
  for (let i = 0; i < spec.blocksG2; i++) {
    const slice = codewords.subarray(cursor, cursor + spec.dataG2);
    blocks.push({ data: slice, ec: computeRsRemainder(slice, spec.ecPerBlock) });
    cursor += spec.dataG2;
  }

  const maxDataLen = Math.max(spec.dataG1, spec.dataG2);
  const totalBytes =
    spec.dataCodewords + (spec.blocksG1 + spec.blocksG2) * spec.ecPerBlock;
  const interleaved = new Uint8Array(totalBytes);
  let outIdx = 0;

  for (let col = 0; col < maxDataLen; col++) {
    for (const blk of blocks) {
      if (col < blk.data.length) interleaved[outIdx++] = blk.data[col];
    }
  }
  for (let col = 0; col < spec.ecPerBlock; col++) {
    for (const blk of blocks) {
      interleaved[outIdx++] = blk.ec[col];
    }
  }

  return interleaved;
}

function bchFormatBits(ecBits: number, maskId: number): number {
  const payload = ((ecBits & 0b11) << 3) | (maskId & 0b111);
  let rem = payload << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((payload << 10) | rem) ^ 0x5412;
}

function bchVersionBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function scoreMaskPenalty(modules: Uint8Array, size: number): number {
  const at = (r: number, c: number) => modules[r * size + c];
  let penalty = 0;

  // Rule 1: horizontal and vertical runs >= 5
  for (let r = 0; r < size; r++) {
    let runVal = at(r, 0);
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      const v = at(r, c);
      if (v === runVal) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runVal = v;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runVal = at(0, c);
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      const v = at(r, c);
      if (v === runVal) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runVal = v;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 uniform blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const sum = at(r, c) + at(r, c + 1) + at(r + 1, c) + at(r + 1, c + 1);
      if (sum === 0 || sum === 4) penalty += 3;
    }
  }

  // Rule 3: 1:1:3:1:1 patterns preceded/followed by 4 light modules
  const matchPattern = (arr: number[], start: number, pat: number[]) =>
    pat.every((v, i) => arr[start + i] === v);
  const pA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const pB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let r = 0; r < size; r++) {
    const row = Array.from({ length: size }, (_, c) => at(r, c));
    for (let c = 0; c <= size - 11; c++) {
      if (matchPattern(row, c, pA) || matchPattern(row, c, pB)) penalty += 40;
    }
  }
  for (let c = 0; c < size; c++) {
    const col = Array.from({ length: size }, (_, r) => at(r, c));
    for (let r = 0; r <= size - 11; r++) {
      if (matchPattern(col, r, pA) || matchPattern(col, r, pB)) penalty += 40;
    }
  }

  // Rule 4: dark module ratio deviation
  let darkCount = 0;
  for (let i = 0; i < modules.length; i++) darkCount += modules[i];
  const pct = (darkCount * 100) / (size * size);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function generateQrMatrix(text: string): {
  size: number;
  modules: Uint8Array;
  version: number;
} {
  const input = text || "https://www.resizertools.com";
  const utf8 = new TextEncoder().encode(input);

  const spec = QR_LEVEL_M_SPECS.find((s) => {
    const overheadBits = 4 + (s.version >= 10 ? 16 : 8);
    const availableDataBytes = Math.floor((s.dataCodewords * 8 - overheadBits) / 8);
    return utf8.length <= availableDataBytes;
  });

  if (!spec) {
    throw new Error(
      `Payload is too long (${utf8.length} bytes). Maximum offline QR capacity is 412 bytes.`
    );
  }

  const size = spec.version * 4 + 17;
  const baseModules = new Uint8Array(size * size);
  const reserved = new Uint8Array(size * size);

  const setFn = (r: number, c: number, val: 0 | 1) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    baseModules[r * size + c] = val;
    reserved[r * size + c] = 1;
  };

  // Finder patterns + 1px white separator
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          setFn(r, c, 0);
        } else {
          const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFn(r, c, isBorder || isCenter ? 1 : 0);
        }
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const coords = spec.alignCoords;
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      const cy = coords[i];
      const cx = coords[j];
      const overlapsFinder =
        (cy === 6 && cx === 6) ||
        (cy === 6 && cx >= size - 8) ||
        (cy >= size - 8 && cx === 6);
      if (overlapsFinder) continue;

      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFn(cy + dr, cx + dc, dist === 2 || dist === 0 ? 1 : 0);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6 * size + i]) setFn(6, i, i % 2 === 0 ? 1 : 0);
    if (!reserved[i * size + 6]) setFn(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Dark module
  setFn(4 * spec.version + 9, 8, 1);

  // Reserve format info cells (set filled cleanly per mask)
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFn(8, i, 0);
      setFn(i, 8, 0);
    }
    if (i < 8) setFn(8, size - 1 - i, 0);
    if (i < 7) setFn(size - 1 - i, 8, 0);
  }

  // Version information for v >= 7
  if (spec.version >= 7) {
    const vBits = bchVersionBits(spec.version);
    for (let k = 0; k < 18; k++) {
      const bit = ((vBits >>> k) & 1) as 0 | 1;
      const r = Math.floor(k / 3);
      const c = size - 11 + (k % 3);
      setFn(r, c, bit);
      setFn(c, r, bit);
    }
  }

  // Place interleaved data + EC codewords in zigzag scan
  const interleaved = encodeQrPayloadCodewords(utf8, spec);
  const totalPayloadBits = interleaved.length * 8;
  let bitIdx = 0;
  let dirUp = true;

  for (let rightCol = size - 1; rightCol > 0; rightCol -= 2) {
    if (rightCol === 6) rightCol--;
    for (let step = 0; step < size; step++) {
      const r = dirUp ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = rightCol - dc;
        if (!reserved[r * size + c]) {
          let bit: 0 | 1 = 0;
          if (bitIdx < totalPayloadBits) {
            const byte = interleaved[bitIdx >>> 3];
            bit = ((byte >>> (7 - (bitIdx & 7))) & 1) as 0 | 1;
            bitIdx++;
          }
          baseModules[r * size + c] = bit;
        }
      }
    }
    dirUp = !dirUp;
  }

  // Evaluate all 8 masks & pick lowest penalty score
  const maskPredicate = (maskId: number, r: number, c: number): boolean => {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  };

  let bestModules = baseModules;
  let bestPenalty = Infinity;

  for (let maskId = 0; maskId < 8; maskId++) {
    const candidate = new Uint8Array(baseModules);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r * size + c] && maskPredicate(maskId, r, c)) {
          candidate[r * size + c] ^= 1;
        }
      }
    }

    // Write Format Information (Level M = 0b00)
    const fmt = bchFormatBits(0b00, maskId);
    const fmtCoordsA: [number, number][] = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    const fmtCoordsB: [number, number][] = [
      [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8],
      [size - 5, 8], [size - 6, 8], [size - 7, 8],
      [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5],
      [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1],
    ];
    for (let k = 0; k < 15; k++) {
      const bit = ((fmt >>> (14 - k)) & 1) as 0 | 1;
      const [ra, ca] = fmtCoordsA[k];
      const [rb, cb] = fmtCoordsB[k];
      candidate[ra * size + ca] = bit;
      candidate[rb * size + cb] = bit;
    }

    const penalty = scoreMaskPenalty(candidate, size);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestModules = candidate;
    }
  }

  return { size, modules: bestModules, version: spec.version };
}

export function renderQrToDataUrl(
  text: string,
  options?: { fg?: string; bg?: string; pxSize?: number }
): string {
  const { size, modules } = generateQrMatrix(text);
  const quietZone = 4;
  const targetPx = options?.pxSize ?? 512;
  const modulePx = Math.max(4, Math.floor(targetPx / (size + quietZone * 2)));
  const canvasSize = (size + quietZone * 2) * modulePx;

  const canvas = document.createElement("canvas");
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = options?.bg ?? "#FFFFFF";
  ctx.fillRect(0, 0, canvasSize, canvasSize);

  ctx.fillStyle = options?.fg ?? "#000000";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r * size + c]) {
        ctx.fillRect(
          (c + quietZone) * modulePx,
          (r + quietZone) * modulePx,
          modulePx,
          modulePx
        );
      }
    }
  }

  return canvas.toDataURL("image/png");
}

export function renderQrToSvg(
  text: string,
  fg = "#000000",
  bg = "#FFFFFF"
): string {
  const { size, modules } = generateQrMatrix(text);
  const q = 4;
  const viewSize = size + q * 2;
  const rects: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r * size + c]) {
        rects.push(`<rect x="${c + q}" y="${r + q}" width="1" height="1"/>`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="${bg}"/><g fill="${fg}">${rects.join("")}</g></svg>`;
}

// ==================== CODE 128 BARCODE ENGINE ====================

// Official ISO/IEC 15417 Code 128 Element Width Table (Values 0..106)
const CODE128_PATTERNS: readonly string[] = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213", // 0-9
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132", // 10-19
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211", // 20-29
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313", // 30-39
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331", // 40-49
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111", // 50-59
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214", // 60-69
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111", // 70-79
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141", // 80-89
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141", // 90-99
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112", // 100-106 (103=StartA, 104=StartB, 105=StartC, 106=Stop)
];

export interface EncodedBarcode {
  bars: string;
  values: number[];
  mode: "Code 128B" | "Code 128C";
  displayText: string;
}

export function encodeCode128(rawInput: string): EncodedBarcode {
  const cleanText = rawInput.trim() || "RESIZERTOOLS";
  // Use Code Set C when strictly even digits of length >= 4 for maximum density
  const useSetC = /^\d{4,}$/.test(cleanText) && cleanText.length % 2 === 0;
  const values: number[] = [useSetC ? 105 : 104];

  if (useSetC) {
    for (let i = 0; i < cleanText.length; i += 2) {
      values.push(parseInt(cleanText.slice(i, i + 2), 10));
    }
  } else {
    for (let i = 0; i < cleanText.length; i++) {
      const code = cleanText.charCodeAt(i);
      // Code 128 Subset B encodes ASCII 32..126 -> value = code - 32 (fallback space if outside ASCII)
      const val = code >= 32 && code <= 126 ? code - 32 : 0;
      values.push(val);
    }
  }

  let checksum = values[0];
  for (let i = 1; i < values.length; i++) {
    checksum += values[i] * i;
  }
  const checkDigit = checksum % 103;
  values.push(checkDigit);
  values.push(106); // Stop

  const bars = values.map((v) => CODE128_PATTERNS[v]).join("");
  return {
    bars,
    values,
    mode: useSetC ? "Code 128C" : "Code 128B",
    displayText: cleanText,
  };
}

export function renderCode128ToDataUrl(rawInput: string): {
  dataUrl: string;
  mode: string;
  width: number;
  height: number;
} {
  const encoded = encodeCode128(rawInput);
  const totalModules = Array.from(encoded.bars).reduce((s, d) => s + Number(d), 0);
  const quietModules = 10;
  const moduleWidth = totalModules > 180 ? 2 : 3;
  const canvasWidth = (totalModules + quietModules * 2) * moduleWidth;
  const barHeight = 130;
  const canvasHeight = 190;

  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { dataUrl: "", mode: encoded.mode, width: canvasWidth, height: canvasHeight };
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  ctx.fillStyle = "#000000";
  let cursorX = quietModules * moduleWidth;
  for (let i = 0; i < encoded.bars.length; i++) {
    const w = Number(encoded.bars[i]) * moduleWidth;
    if (i % 2 === 0) {
      ctx.fillRect(cursorX, 20, w, barHeight);
    }
    cursorX += w;
  }

  ctx.font = "bold 18px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(encoded.displayText, canvasWidth / 2, 158);

  return {
    dataUrl: canvas.toDataURL("image/png"),
    mode: encoded.mode,
    width: canvasWidth,
    height: canvasHeight,
  };
}

export function renderCode128ToSvg(rawInput: string): {
  svg: string;
  mode: string;
  width: number;
  height: number;
} {
  const encoded = encodeCode128(rawInput);
  const totalModules = Array.from(encoded.bars).reduce((s, d) => s + Number(d), 0);
  const quietModules = 10;
  const moduleWidth = totalModules > 180 ? 2 : 3;
  const width = (totalModules + quietModules * 2) * moduleWidth;
  const barHeight = 120;
  const height = 175;

  const rects: string[] = [];
  let cursorX = quietModules * moduleWidth;
  for (let i = 0; i < encoded.bars.length; i++) {
    const w = Number(encoded.bars[i]) * moduleWidth;
    if (i % 2 === 0) {
      rects.push(`<rect x="${cursorX}" y="18" width="${w}" height="${barHeight}"/>`);
    }
    cursorX += w;
  }

  const safeText = encoded.displayText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="crispEdges"><rect width="${width}" height="${height}" fill="#FFFFFF"/><g fill="#000000">${rects.join("")}</g><text x="${width / 2}" y="158" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="bold" fill="#000000">${safeText}</text></svg>`;
  return { svg, mode: encoded.mode, width, height };
}
