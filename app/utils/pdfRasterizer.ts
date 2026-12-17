import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
} from "pdf-lib";
import {
  FontDecoder,
  IDENTITY_MATRIX,
  Matrix6,
  PdfToken,
  buildFontDecoder,
  decodePdfBytesWithFont,
  docLookupDict,
  getPageNormalizedGeometry,
  multiplyMatrix,
  safeDecodeStream,
  tokenizeContentStream,
} from "./pdfContentParser";

export interface RasterizedPageResult {
  blob: Blob;
  dataUrl: string;
  widthPx: number;
  heightPx: number;
  pageCount: number;
  pageIndex: number;
  warnings: string[];
}

interface GraphicsState {
  ctm: Matrix6;
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
}

function clamp255(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbCss(r: number, g: number, b: number): string {
  return `rgb(${clamp255(r * 255)}, ${clamp255(g * 255)}, ${clamp255(b * 255)})`;
}

function cmykCss(c: number, m: number, y: number, k: number): string {
  const r = (1 - c) * (1 - k);
  const g = (1 - m) * (1 - k);
  const b = (1 - y) * (1 - k);
  return rgbCss(r, g, b);
}

function applyPngPredictor(
  raw: Uint8Array,
  columns: number,
  colors: number,
  bpc: number,
  predictor: number
): Uint8Array {
  if (predictor < 10) return raw;
  const bpp = Math.max(1, Math.ceil((colors * bpc) / 8));
  const rowBytes = Math.ceil((columns * colors * bpc) / 8);
  const stride = rowBytes + 1; // leading filter type byte per row
  const numRows = Math.floor(raw.length / stride);
  const out = new Uint8Array(numRows * rowBytes);

  for (let r = 0; r < numRows; r++) {
    const srcStart = r * stride;
    const dstStart = r * rowBytes;
    const filterType = raw[srcStart];

    for (let i = 0; i < rowBytes; i++) {
      const cur = raw[srcStart + 1 + i];
      const left = i >= bpp ? out[dstStart + i - bpp] : 0;
      const up = r > 0 ? out[(r - 1) * rowBytes + i] : 0;
      const upLeft = r > 0 && i >= bpp ? out[(r - 1) * rowBytes + i - bpp] : 0;

      let val = cur;
      if (filterType === 1) {
        val = (cur + left) & 0xff;
      } else if (filterType === 2) {
        val = (cur + up) & 0xff;
      } else if (filterType === 3) {
        val = (cur + ((left + up) >> 1)) & 0xff;
      } else if (filterType === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        const pr = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        val = (cur + pr) & 0xff;
      }
      out[dstStart + i] = val;
    }
  }

  return out;
}

function getFilterNames(dict: PDFDict): string[] {
  const filter = dict.lookup(PDFName.of("Filter"));
  if (filter instanceof PDFName) return [filter.asString()];
  if (filter instanceof PDFArray) {
    const names: string[] = [];
    for (let i = 0; i < filter.size(); i++) {
      const item = filter.lookupMaybe(i, PDFName);
      if (item) names.push(item.asString());
    }
    return names;
  }
  return [];
}

async function decodeImageXObject(
  stream: PDFRawStream,
  pdf: PDFDocument,
  warnings: string[]
): Promise<HTMLCanvasElement | ImageBitmap | null> {
  const dict = stream.dict;
  const filters = getFilterNames(dict);
  const lastFilter = filters[filters.length - 1] ?? "";

  // 1. Direct JPEG (/DCTDecode)
  if (lastFilter === "/DCTDecode") {
    try {
      let jpegBytes = stream.contents;
      if (filters.length > 1) {
        // e.g. [/ASCII85Decode /DCTDecode] — skip DCT itself if nested, rarely used
        const decoded = safeDecodeStream(stream);
        if (decoded) jpegBytes = decoded;
      }
      const blob = new Blob([jpegBytes as BlobPart], { type: "image/jpeg" });
      return await createImageBitmap(blob);
    } catch {
      return null;
    }
  }

  if (
    lastFilter === "/JPXDecode" ||
    lastFilter === "/JBIG2Decode" ||
    lastFilter === "/CCITTFaxDecode"
  ) {
    warnings.push(
      `Some embedded scan images use ${lastFilter.slice(1)} compression and could not be decoded natively.`
    );
    return null;
  }

  // 2. Decoded pixel buffer (Flate, LZW, ASCII85, uncompressed)
  const decoded = safeDecodeStream(stream);
  if (!decoded) return null;

  const width = dict.lookupMaybe(PDFName.of("Width"), PDFNumber)?.asNumber() ?? 0;
  const height = dict.lookupMaybe(PDFName.of("Height"), PDFNumber)?.asNumber() ?? 0;
  if (width <= 0 || height <= 0 || width > 8000 || height > 8000) return null;

  const bpc = dict.lookupMaybe(PDFName.of("BitsPerComponent"), PDFNumber)?.asNumber() ?? 8;

  // ColorSpace resolution
  let colors = 3;
  let csName = "/DeviceRGB";
  let paletteBytes: Uint8Array | null = null;
  const csObj = pdf.context.lookup(dict.get(PDFName.of("ColorSpace")));
  if (csObj instanceof PDFName) {
    csName = csObj.asString();
    if (csName === "/DeviceGray" || csName === "/CalGray") colors = 1;
    else if (csName === "/DeviceCMYK") colors = 4;
  } else if (csObj instanceof PDFArray) {
    const firstCs = csObj.lookupMaybe(0, PDFName)?.asString() ?? "";
    if (firstCs === "/Indexed") {
      csName = "/Indexed";
      colors = 1;
      const lookupObj = pdf.context.lookup(csObj.get(3));
      if (lookupObj instanceof PDFRawStream) {
        paletteBytes = safeDecodeStream(lookupObj);
      } else if (lookupObj && "asBytes" in lookupObj && typeof lookupObj.asBytes === "function") {
        paletteBytes = (lookupObj as { asBytes: () => Uint8Array }).asBytes();
      }
    } else if (firstCs === "/ICCBased") {
      const profileStream = pdf.context.lookup(csObj.get(1));
      if (profileStream instanceof PDFRawStream) {
        const n = profileStream.dict.lookupMaybe(PDFName.of("N"), PDFNumber)?.asNumber() ?? 3;
        colors = n;
        csName = n === 1 ? "/DeviceGray" : n === 4 ? "/DeviceCMYK" : "/DeviceRGB";
      }
    }
  }

  // Handle PNG / DecodeParms Predictor
  const decodeParms = dict.lookupMaybe(PDFName.of("DecodeParms"), PDFDict);
  const predictor =
    decodeParms?.lookupMaybe(PDFName.of("Predictor"), PDFNumber)?.asNumber() ?? 1;
  const predColors =
    decodeParms?.lookupMaybe(PDFName.of("Colors"), PDFNumber)?.asNumber() ?? colors;
  const predColumns =
    decodeParms?.lookupMaybe(PDFName.of("Columns"), PDFNumber)?.asNumber() ?? width;

  const pixels =
    predictor >= 10
      ? applyPngPredictor(decoded, predColumns, predColors, bpc, predictor)
      : decoded;

  // Optional soft mask alpha channel
  let smaskPixels: Uint8Array | null = null;
  const smaskObj = pdf.context.lookup(dict.get(PDFName.of("SMask")));
  if (smaskObj instanceof PDFRawStream) {
    const smRaw = safeDecodeStream(smaskObj);
    if (smRaw) {
      const smParms = smaskObj.dict.lookupMaybe(PDFName.of("DecodeParms"), PDFDict);
      const smPred =
        smParms?.lookupMaybe(PDFName.of("Predictor"), PDFNumber)?.asNumber() ?? 1;
      smaskPixels =
        smPred >= 10 ? applyPngPredictor(smRaw, width, 1, 8, smPred) : smRaw;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const imgData = ctx.createImageData(width, height);
  const rgba = imgData.data;
  const totalPixels = width * height;

  if (bpc === 1 && colors === 1) {
    const bytesPerRow = Math.ceil(width / 8);
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        const byteVal = pixels[r * bytesPerRow + (c >> 3)] ?? 0;
        const bit = (byteVal >> (7 - (c & 7))) & 1;
        const v = bit ? 255 : 0;
        const dst = (r * width + c) * 4;
        rgba[dst] = v;
        rgba[dst + 1] = v;
        rgba[dst + 2] = v;
        rgba[dst + 3] = smaskPixels ? smaskPixels[r * width + c] ?? 255 : 255;
      }
    }
  } else {
    for (let p = 0; p < totalPixels; p++) {
      const dst = p * 4;
      const alpha = smaskPixels ? smaskPixels[p] ?? 255 : 255;

      if (csName === "/Indexed" && paletteBytes) {
        const idx = pixels[p] ?? 0;
        const pOff = idx * 3;
        rgba[dst] = paletteBytes[pOff] ?? 0;
        rgba[dst + 1] = paletteBytes[pOff + 1] ?? 0;
        rgba[dst + 2] = paletteBytes[pOff + 2] ?? 0;
        rgba[dst + 3] = alpha;
      } else if (colors === 1) {
        const g = pixels[p] ?? 255;
        rgba[dst] = g;
        rgba[dst + 1] = g;
        rgba[dst + 2] = g;
        rgba[dst + 3] = alpha;
      } else if (colors === 4) {
        const src = p * 4;
        const c = (pixels[src] ?? 0) / 255;
        const m = (pixels[src + 1] ?? 0) / 255;
        const y = (pixels[src + 2] ?? 0) / 255;
        const k = (pixels[src + 3] ?? 0) / 255;
        rgba[dst] = clamp255((1 - c) * (1 - k) * 255);
        rgba[dst + 1] = clamp255((1 - m) * (1 - k) * 255);
        rgba[dst + 2] = clamp255((1 - y) * (1 - k) * 255);
        rgba[dst + 3] = alpha;
      } else {
        const src = p * 3;
        rgba[dst] = pixels[src] ?? 0;
        rgba[dst + 1] = pixels[src + 1] ?? 0;
        rgba[dst + 2] = pixels[src + 2] ?? 0;
        rgba[dst + 3] = alpha;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export async function renderPdfPageToImage(
  fileBytes: ArrayBuffer | Uint8Array,
  pageNumber = 1,
  options: {
    format?: "image/png" | "image/jpeg";
    scale?: number;
    quality?: number;
  } = {}
): Promise<RasterizedPageResult> {
  const warnings: string[] = [];
  const format = options.format ?? "image/png";
  const quality = options.quality ?? 0.92;
  const pdf = await PDFDocument.load(fileBytes, { ignoreEncryption: true });

  if (pdf.isEncrypted) {
    throw new Error(
      "This PDF is password-encrypted. Please unlock it first using the Unlock PDF tool before converting pages to images."
    );
  }

  const pageCount = pdf.getPageCount();
  const safeIndex = Math.max(0, Math.min(pageNumber - 1, pageCount - 1));
  const page = pdf.getPages()[safeIndex];
  const geom = getPageNormalizedGeometry(page);

  const requestedScale = options.scale ?? 2;
  // Cap canvas dimensions cleanly to avoid browser memory errors on huge engineering sheets
  const maxDim = 3200;
  const clampedScale = Math.min(
    requestedScale,
    maxDim / Math.max(geom.width, geom.height, 1)
  );
  const scale = Math.max(0.5, clampedScale);

  const widthPx = Math.max(1, Math.round(geom.width * scale));
  const heightPx = Math.max(1, Math.round(geom.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize HTML5 Canvas 2D rendering context.");
  }

  // White paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Base PDF User Space -> Canvas Matrix
  let baseCanvasMat: Matrix6;
  switch (geom.rotate) {
    case 90:
      baseCanvasMat = [
        0,
        scale,
        scale,
        0,
        -geom.mediaY * scale,
        -geom.mediaX * scale,
      ];
      break;
    case 180:
      baseCanvasMat = [
        -scale,
        0,
        0,
        scale,
        (geom.rawWidth + geom.mediaX) * scale,
        -geom.mediaY * scale,
      ];
      break;
    case 270:
      baseCanvasMat = [
        0,
        -scale,
        -scale,
        0,
        (geom.rawHeight + geom.mediaY) * scale,
        (geom.rawWidth + geom.mediaX) * scale,
      ];
      break;
    default:
      baseCanvasMat = [
        scale,
        0,
        0,
        -scale,
        -geom.mediaX * scale,
        (geom.rawHeight + geom.mediaY) * scale,
      ];
      break;
  }

  const fontCache = new Map<string, FontDecoder>();
  const getDecoder = (resources: PDFDict | undefined, fontKey: string): FontDecoder | undefined => {
    if (!resources || !fontKey) return undefined;
    const fontDicts = resources.lookupMaybe(PDFName.of("Font"), PDFDict);
    if (!fontDicts) return undefined;
    const clean = fontKey.startsWith("/") ? fontKey.slice(1) : fontKey;
    const entry = fontDicts.get(PDFName.of(clean));
    if (!entry) return undefined;
    const cacheId = entry instanceof PDFRef ? entry.toString() : clean;
    if (entry instanceof PDFRef && fontCache.has(cacheId)) return fontCache.get(cacheId);
    const resolved = docLookupDict(pdf, entry);
    if (!resolved) return undefined;
    const dec = buildFontDecoder(resolved, pdf);
    if (entry instanceof PDFRef) fontCache.set(cacheId, dec);
    return dec;
  };

  const applyCtmToCtx = (ctm: Matrix6) => {
    const m = multiplyMatrix(ctm, baseCanvasMat);
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
  };

  const renderContentStream = async (
    bytes: Uint8Array,
    initialState: GraphicsState,
    resources: PDFDict | undefined,
    depth: number
  ) => {
    if (depth > 8) return;
    const tokens = tokenizeContentStream(bytes);
    const operands: PdfToken[] = [];
    const stack: GraphicsState[] = [];
    let state: GraphicsState = {
      ...initialState,
      ctm: [...initialState.ctm],
    };

    let tm: Matrix6 = [...IDENTITY_MATRIX];
    let tlm: Matrix6 = [...IDENTITY_MATRIX];
    let tl = 0;
    let fontKey = "";
    let fontSize = 12;
    let tz = 100;
    let inText = false;
    let hasOpenPath = false;
    let curX = 0;
    let curY = 0;

    applyCtmToCtx(state.ctm);

    const drawTextBytes = (strBytes: Uint8Array) => {
      const decoder = getDecoder(resources, fontKey);
      const { text, widthUnits } = decodePdfBytesWithFont(strBytes, decoder);
      const scaleH = (tz / 100) * fontSize;
      const advance = (widthUnits / 1000) * scaleH;

      if (text) {
        const fontWeight = decoder?.isBold ? "bold" : "normal";
        const fontStyle = decoder?.isItalic ? "italic" : "normal";
        const fontFamily = decoder?.isMono
          ? "'Courier New', monospace"
          : "-apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";

        const fullMat = multiplyMatrix(tm, multiplyMatrix(state.ctm, baseCanvasMat));
        ctx.save();
        // Flip local Y orientation back upright for HTML5 canvas fillText
        ctx.setTransform(
          fullMat[0],
          fullMat[1],
          -fullMat[2],
          -fullMat[3],
          fullMat[4],
          fullMat[5]
        );
        ctx.fillStyle = state.fillStyle;
        ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left";
        ctx.fillText(text, 0, 0);
        ctx.restore();
        applyCtmToCtx(state.ctm);
      }

      tm = multiplyMatrix([1, 0, 0, 1, advance, 0], tm);
    };

    for (const tok of tokens) {
      if (tok.type !== "op") {
        operands.push(tok);
        continue;
      }

      const op = tok.value;
      const num = (idxFromEnd: number) => {
        const t = operands[operands.length - idxFromEnd];
        return t && t.type === "number" ? t.value : 0;
      };

      switch (op) {
        case "q":
          stack.push({ ...state, ctm: [...state.ctm] });
          break;
        case "Q":
          state = stack.pop() ?? { ...initialState, ctm: [...initialState.ctm] };
          applyCtmToCtx(state.ctm);
          break;
        case "cm":
          if (operands.length >= 6) {
            const m: Matrix6 = [num(6), num(5), num(4), num(3), num(2), num(1)];
            state.ctm = multiplyMatrix(m, state.ctm);
            applyCtmToCtx(state.ctm);
          }
          break;
        case "w":
          if (operands.length >= 1) state.lineWidth = Math.max(0.25, num(1));
          break;
        case "J":
          if (operands.length >= 1) {
            const c = num(1);
            state.lineCap = c === 1 ? "round" : c === 2 ? "square" : "butt";
          }
          break;
        case "j":
          if (operands.length >= 1) {
            const j = num(1);
            state.lineJoin = j === 1 ? "round" : j === 2 ? "bevel" : "miter";
          }
          break;
        case "rg":
          if (operands.length >= 3) state.fillStyle = rgbCss(num(3), num(2), num(1));
          break;
        case "RG":
          if (operands.length >= 3) state.strokeStyle = rgbCss(num(3), num(2), num(1));
          break;
        case "g":
          if (operands.length >= 1) {
            const v = num(1);
            state.fillStyle = rgbCss(v, v, v);
          }
          break;
        case "G":
          if (operands.length >= 1) {
            const v = num(1);
            state.strokeStyle = rgbCss(v, v, v);
          }
          break;
        case "k":
          if (operands.length >= 4) state.fillStyle = cmykCss(num(4), num(3), num(2), num(1));
          break;
        case "K":
          if (operands.length >= 4) state.strokeStyle = cmykCss(num(4), num(3), num(2), num(1));
          break;

        // Path construction
        case "m":
          if (operands.length >= 2) {
            if (!hasOpenPath) {
              ctx.beginPath();
              hasOpenPath = true;
            }
            curX = num(2);
            curY = num(1);
            ctx.moveTo(curX, curY);
          }
          break;
        case "l":
          if (operands.length >= 2) {
            curX = num(2);
            curY = num(1);
            ctx.lineTo(curX, curY);
          }
          break;
        case "c":
          if (operands.length >= 6) {
            curX = num(2);
            curY = num(1);
            ctx.bezierCurveTo(num(6), num(5), num(4), num(3), curX, curY);
          }
          break;
        case "v":
          if (operands.length >= 4) {
            const x3 = num(2);
            const y3 = num(1);
            ctx.bezierCurveTo(curX, curY, num(4), num(3), x3, y3);
            curX = x3;
            curY = y3;
          }
          break;
        case "y":
          if (operands.length >= 4) {
            const x3 = num(2);
            const y3 = num(1);
            ctx.bezierCurveTo(num(4), num(3), x3, y3, x3, y3);
            curX = x3;
            curY = y3;
          }
          break;
        case "h":
          ctx.closePath();
          break;
        case "re":
          if (operands.length >= 4) {
            if (!hasOpenPath) {
              ctx.beginPath();
              hasOpenPath = true;
            }
            ctx.rect(num(4), num(3), num(2), num(1));
          }
          break;

        // Path painting
        case "S":
        case "s":
          if (op === "s") ctx.closePath();
          ctx.strokeStyle = state.strokeStyle;
          ctx.lineWidth = state.lineWidth;
          ctx.lineCap = state.lineCap;
          ctx.lineJoin = state.lineJoin;
          ctx.stroke();
          hasOpenPath = false;
          break;
        case "f":
        case "F":
          ctx.fillStyle = state.fillStyle;
          ctx.fill("nonzero");
          hasOpenPath = false;
          break;
        case "f*":
          ctx.fillStyle = state.fillStyle;
          ctx.fill("evenodd");
          hasOpenPath = false;
          break;
        case "B":
        case "B*":
        case "b":
        case "b*":
          if (op === "b" || op === "b*") ctx.closePath();
          ctx.fillStyle = state.fillStyle;
          ctx.fill(op.includes("*") ? "evenodd" : "nonzero");
          ctx.strokeStyle = state.strokeStyle;
          ctx.lineWidth = state.lineWidth;
          ctx.stroke();
          hasOpenPath = false;
          break;
        case "n":
          ctx.beginPath();
          hasOpenPath = false;
          break;

        // Text operators
        case "BT":
          inText = true;
          tm = [...IDENTITY_MATRIX];
          tlm = [...IDENTITY_MATRIX];
          break;
        case "ET":
          inText = false;
          break;
        case "Tf":
          if (operands.length >= 2) {
            const fTok = operands[operands.length - 2];
            if (fTok.type === "name") fontKey = fTok.value;
            fontSize = Math.abs(num(1)) || 12;
          }
          break;
        case "TL":
          if (operands.length >= 1) tl = num(1);
          break;
        case "Tz":
          if (operands.length >= 1) tz = num(1) || 100;
          break;
        case "Tm":
          if (operands.length >= 6) {
            const m: Matrix6 = [num(6), num(5), num(4), num(3), num(2), num(1)];
            tm = m;
            tlm = [...m];
          }
          break;
        case "Td":
          if (operands.length >= 2) {
            tlm = multiplyMatrix([1, 0, 0, 1, num(2), num(1)], tlm);
            tm = [...tlm];
          }
          break;
        case "TD":
          if (operands.length >= 2) {
            const ty = num(1);
            tl = -ty;
            tlm = multiplyMatrix([1, 0, 0, 1, num(2), ty], tlm);
            tm = [...tlm];
          }
          break;
        case "T*":
          tlm = multiplyMatrix([1, 0, 0, 1, 0, -tl], tlm);
          tm = [...tlm];
          break;
        case "Tj":
          if (inText && operands.length >= 1) {
            const s = operands[operands.length - 1];
            if (s.type === "string") drawTextBytes(s.bytes);
          }
          break;
        case "TJ":
          if (inText && operands.length >= 1) {
            const arr = operands[operands.length - 1];
            if (arr.type === "array") {
              for (const item of arr.items) {
                if (item.type === "string") {
                  drawTextBytes(item.bytes);
                } else if (item.type === "number") {
                  const dx = -(item.value / 1000) * fontSize * (tz / 100);
                  tm = multiplyMatrix([1, 0, 0, 1, dx, 0], tm);
                }
              }
            }
          }
          break;
        case "'":
        case '"':
          if (inText && operands.length >= 1) {
            const s = operands[operands.length - 1];
            tlm = multiplyMatrix([1, 0, 0, 1, 0, -tl], tlm);
            tm = [...tlm];
            if (s.type === "string") drawTextBytes(s.bytes);
          }
          break;

        // XObject (Image or Form)
        case "Do":
          if (operands.length >= 1) {
            const nTok = operands[operands.length - 1];
            if (nTok.type === "name") {
              const xName = nTok.value.replace(/^\//, "");
              const xObjs = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
              const xRef = xObjs?.get(PDFName.of(xName));
              const xStream = pdf.context.lookup(xRef);
              if (xStream instanceof PDFRawStream) {
                const sub = xStream.dict.lookupMaybe(PDFName.of("Subtype"), PDFName);
                if (sub === PDFName.of("Image")) {
                  const drawable = await decodeImageXObject(xStream, pdf, warnings);
                  if (drawable) {
                    ctx.save();
                    applyCtmToCtx(state.ctm);
                    // PDF images occupy [0..1, 0..1] bottom-up; flip vertically onto Canvas
                    ctx.translate(0, 1);
                    ctx.scale(1, -1);
                    ctx.drawImage(drawable, 0, 0, 1, 1);
                    ctx.restore();
                    applyCtmToCtx(state.ctm);
                  }
                } else if (sub === PDFName.of("Form")) {
                  const fBytes = safeDecodeStream(xStream);
                  if (fBytes) {
                    const matArr = xStream.dict.lookupMaybe(PDFName.of("Matrix"), PDFArray);
                    let fCtm: Matrix6 = [...state.ctm];
                    if (matArr && matArr.size() === 6) {
                      const vals: Matrix6 = [
                        matArr.lookupMaybe(0, PDFNumber)?.asNumber() ?? 1,
                        matArr.lookupMaybe(1, PDFNumber)?.asNumber() ?? 0,
                        matArr.lookupMaybe(2, PDFNumber)?.asNumber() ?? 0,
                        matArr.lookupMaybe(3, PDFNumber)?.asNumber() ?? 1,
                        matArr.lookupMaybe(4, PDFNumber)?.asNumber() ?? 0,
                        matArr.lookupMaybe(5, PDFNumber)?.asNumber() ?? 0,
                      ];
                      fCtm = multiplyMatrix(vals, state.ctm);
                    }
                    const fRes =
                      xStream.dict.lookupMaybe(PDFName.of("Resources"), PDFDict) || resources;
                    await renderContentStream(
                      fBytes,
                      { ...state, ctm: fCtm },
                      fRes,
                      depth + 1
                    );
                    applyCtmToCtx(state.ctm);
                  }
                }
              }
            }
          }
          break;
      }

      operands.length = 0;
    }
  };

  const pageResources = page.node.Resources();
  const contentsObj = page.node.Contents();
  const chunks: Uint8Array[] = [];

  if (contentsObj instanceof PDFArray) {
    for (let i = 0; i < contentsObj.size(); i++) {
      const ref = pdf.context.lookup(contentsObj.get(i));
      const dec = safeDecodeStream(ref);
      if (dec) chunks.push(dec);
    }
  } else if (contentsObj) {
    const resolved = pdf.context.lookup(contentsObj);
    const dec = safeDecodeStream(resolved);
    if (dec) chunks.push(dec);
  }

  if (chunks.length > 0) {
    const totalLen = chunks.reduce((s, c) => s + c.length + 1, 0);
    const merged = new Uint8Array(totalLen);
    let pos = 0;
    for (const c of chunks) {
      merged.set(c, pos);
      pos += c.length;
      merged[pos++] = 10;
    }
    await renderContentStream(
      merged,
      {
        ctm: [...IDENTITY_MATRIX],
        fillStyle: "#000000",
        strokeStyle: "#000000",
        lineWidth: 1,
        lineCap: "butt",
        lineJoin: "miter",
      },
      pageResources,
      0
    );
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas image encoding failed."))),
      format,
      format === "image/jpeg" ? quality : undefined
    );
  });

  const dataUrl = URL.createObjectURL(blob);
  return {
    blob,
    dataUrl,
    widthPx,
    heightPx,
    pageCount,
    pageIndex: safeIndex + 1,
    warnings: Array.from(new Set(warnings)),
  };
}
