import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  decodePDFRawStream,
} from "pdf-lib";

export interface ExtractedTextSpan {
  text: string;
  x: number;
  y: number; // normalized distance from TOP of page (pt)
  width: number;
  fontSize: number;
  pageIndex: number;
}

export interface ExtractedPageLine {
  y: number;
  text: string;
  maxFontSize: number;
  cells: {
    x: number;
    width: number;
    text: string;
    fontSize: number;
  }[];
}

export interface ExtractedPageData {
  pageIndex: number; // 1-based
  width: number;
  height: number;
  spans: ExtractedTextSpan[];
  lines: ExtractedPageLine[];
  tableRows: string[][];
  plainText: string;
}

export interface ExtractedPdfResult {
  pageCount: number;
  isEncrypted: boolean;
  hasText: boolean;
  pages: ExtractedPageData[];
  fullPlainText: string;
  unifiedTableRows: string[][];
  warnings: string[];
}

export type Matrix6 = [number, number, number, number, number, number];

export type PdfToken =
  | { type: "number"; value: number }
  | { type: "name"; value: string }
  | { type: "string"; bytes: Uint8Array }
  | { type: "op"; value: string }
  | { type: "array"; items: PdfToken[] }
  | { type: "dict" };

export interface FontDecoder {
  codeLengths: number[];
  toUnicode: Map<number, string>;
  singleByteMap: string[] | null;
  widths: Map<number, number>;
  defaultWidth: number;
  isBold?: boolean;
  isItalic?: boolean;
  isMono?: boolean;
}

export const IDENTITY_MATRIX: Matrix6 = [1, 0, 0, 1, 0, 0];

const GLYPH_NAME_MAP: Record<string, string> = {
  space: " ",
  exclam: "!",
  quotedbl: '"',
  numbersign: "#",
  dollar: "$",
  percent: "%",
  ampersand: "&",
  quotesingle: "'",
  parenleft: "(",
  parenright: ")",
  asterisk: "*",
  plus: "+",
  comma: ",",
  hyphen: "-",
  minus: "-",
  period: ".",
  slash: "/",
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  colon: ":",
  semicolon: ";",
  less: "<",
  equal: "=",
  greater: ">",
  question: "?",
  at: "@",
  bracketleft: "[",
  backslash: "\\",
  bracketright: "]",
  asciicircum: "^",
  underscore: "_",
  grave: "`",
  braceleft: "{",
  bar: "|",
  braceright: "}",
  asciitilde: "~",
  bullet: "•",
  endash: "–",
  emdash: "—",
  quotedblleft: "“",
  quotedblright: "”",
  quoteleft: "‘",
  quoteright: "’",
  Euro: "€",
  sterling: "£",
  yen: "¥",
  cent: "¢",
  currency: "¤",
  rupee: "₹",
  IndianRupee: "₹",
  degree: "°",
  plusminus: "±",
  multiply: "×",
  divide: "÷",
  section: "§",
  copyright: "©",
  registered: "®",
  trademark: "™",
  fi: "fi",
  fl: "fl",
  ff: "ff",
  ffi: "ffi",
  ffl: "ffl",
  nonbreakingspace: " ",
};

const WIN_ANSI_EXT: Record<number, string> = {
  0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†", 0x87: "‡",
  0x88: "ˆ", 0x89: "‰", 0x8a: "Š", 0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž",
  0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—",
  0x98: "˜", 0x99: "™", 0x9a: "š", 0x9b: "›", 0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ",
};

function buildWinAnsiMap(): string[] {
  const arr = new Array<string>(256);
  for (let i = 0; i < 256; i++) {
    if (WIN_ANSI_EXT[i]) {
      arr[i] = WIN_ANSI_EXT[i];
    } else if (i >= 0x20) {
      arr[i] = String.fromCharCode(i);
    } else {
      arr[i] = "";
    }
  }
  return arr;
}

const DEFAULT_WIN_ANSI = buildWinAnsiMap();

export function sanitizePdfWinAnsiText(input: string): string {
  return input
    .replace(/\u20B9/g, "Rs.")
    .replace(/\u20AC/g, "EUR")
    .replace(/\u00A3/g, "GBP")
    .replace(/\u2192/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "*")
    .replace(/\u00A0/g, " ")
    .replace(/\t/g, "    ")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, " ");
}

export function multiplyMatrix(m1: Matrix6, m2: Matrix6): Matrix6 {
  return [
    m1[0] * m2[0] + m1[1] * m2[2],
    m1[0] * m2[1] + m1[1] * m2[3],
    m1[2] * m2[0] + m1[3] * m2[2],
    m1[2] * m2[1] + m1[3] * m2[3],
    m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
    m1[4] * m2[1] + m1[5] * m2[3] + m2[5],
  ];
}

function transformPoint(m: Matrix6, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function bytesToLatin1(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const chunkSize = 0x4000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    chunks.push(String.fromCharCode(...slice));
  }
  return chunks.join("");
}

function hexStringToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, "");
  const padded = clean.length % 2 === 1 ? `${clean}0` : clean;
  const out = new Uint8Array(padded.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(padded.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function utf16BeBytesToString(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  if (bytes.length === 1) {
    return String.fromCharCode(bytes[0]);
  }
  let out = "";
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = (bytes[i] << 8) | bytes[i + 1];
    if (code !== 0) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

export function safeDecodeStream(streamObj: unknown): Uint8Array | null {
  try {
    if (streamObj instanceof PDFRawStream) {
      return decodePDFRawStream(streamObj).decode();
    }
    if (streamObj && typeof (streamObj as PDFStream).getContents === "function") {
      return (streamObj as PDFStream).getContents();
    }
  } catch {
    return null;
  }
  return null;
}

function parseCMapStream(cmapText: string): {
  codeLengths: number[];
  toUnicode: Map<number, string>;
} {
  const toUnicode = new Map<number, string>();
  const lenSet = new Set<number>();

  // Parse codespacerange to know byte lengths (usually 1 or 2)
  const csBlocks = cmapText.matchAll(/begincodespacerange([\s\S]*?)endcodespacerange/g);
  for (const match of csBlocks) {
    const hexPairs = [...match[1].matchAll(/<([0-9a-fA-F]+)>/g)];
    for (const h of hexPairs) {
      const byteLen = Math.max(1, Math.ceil(h[1].length / 2));
      lenSet.add(byteLen);
    }
  }

  // Parse beginbfchar
  const bfCharBlocks = cmapText.matchAll(/beginbfchar([\s\S]*?)endbfchar/g);
  for (const match of bfCharBlocks) {
    const lineMatches = match[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g);
    for (const m of lineMatches) {
      const srcCode = parseInt(m[1], 16);
      const byteLen = Math.max(1, Math.ceil(m[1].length / 2));
      lenSet.add(byteLen);
      const dstBytes = hexStringToBytes(m[2]);
      const decoded = utf16BeBytesToString(dstBytes);
      if (!Number.isNaN(srcCode) && decoded) {
        toUnicode.set((byteLen << 24) | srcCode, decoded);
      }
    }
  }

  // Parse beginbfrange
  const bfRangeBlocks = cmapText.matchAll(/beginbfrange([\s\S]*?)endbfrange/g);
  for (const match of bfRangeBlocks) {
    const body = match[1];
    const tokens = [...body.matchAll(/<([0-9a-fA-F]+)>|\[([^\]]+)\]/g)];
    let idx = 0;
    while (idx + 2 < tokens.length) {
      const startTok = tokens[idx];
      const endTok = tokens[idx + 1];
      const dstTok = tokens[idx + 2];
      idx += 3;

      if (!startTok[1] || !endTok[1]) continue;
      const byteLen = Math.max(1, Math.ceil(startTok[1].length / 2));
      lenSet.add(byteLen);

      const startCode = parseInt(startTok[1], 16);
      const endCode = parseInt(endTok[1], 16);
      if (Number.isNaN(startCode) || Number.isNaN(endCode) || endCode < startCode) continue;

      const count = Math.min(endCode - startCode + 1, 2048);
      if (dstTok[1]) {
        // Sequential increment
        const dstBytes = hexStringToBytes(dstTok[1]);
        if (dstBytes.length >= 2) {
          const baseChar = (dstBytes[dstBytes.length - 2] << 8) | dstBytes[dstBytes.length - 1];
          const prefix =
            dstBytes.length > 2 ? utf16BeBytesToString(dstBytes.subarray(0, dstBytes.length - 2)) : "";
          for (let offset = 0; offset < count; offset++) {
            const code = startCode + offset;
            toUnicode.set((byteLen << 24) | code, prefix + String.fromCharCode(baseChar + offset));
          }
        } else if (dstBytes.length === 1) {
          const baseChar = dstBytes[0];
          for (let offset = 0; offset < count; offset++) {
            const code = startCode + offset;
            toUnicode.set((byteLen << 24) | code, String.fromCharCode(baseChar + offset));
          }
        }
      } else if (dstTok[2]) {
        // Explicit array mapping
        const innerHexes = [...dstTok[2].matchAll(/<([0-9a-fA-F]+)>/g)];
        for (let offset = 0; offset < Math.min(count, innerHexes.length); offset++) {
          const code = startCode + offset;
          const decoded = utf16BeBytesToString(hexStringToBytes(innerHexes[offset][1]));
          if (decoded) {
            toUnicode.set((byteLen << 24) | code, decoded);
          }
        }
      }
    }
  }

  const codeLengths = Array.from(lenSet).sort((a, b) => b - a);
  if (codeLengths.length === 0) codeLengths.push(1);
  return { codeLengths, toUnicode };
}

function glyphNameToChar(name: string): string {
  const clean = name.replace(/^\//, "");
  if (GLYPH_NAME_MAP[clean]) return GLYPH_NAME_MAP[clean];
  if (clean.length === 1) return clean;
  const uniMatch = clean.match(/^uni([0-9a-fA-F]{4})$/);
  if (uniMatch) return String.fromCharCode(parseInt(uniMatch[1], 16));
  const uMatch = clean.match(/^u([0-9a-fA-F]{4,6})$/);
  if (uMatch) return String.fromCodePoint(parseInt(uMatch[1], 16));
  return "";
}

export function buildFontDecoder(fontDict: PDFDict, doc: PDFDocument): FontDecoder {
  const widths = new Map<number, number>();
  let defaultWidth = 520;
  let codeLengths: number[] = [1];
  let toUnicode = new Map<number, string>();
  let singleByteMap: string[] | null = DEFAULT_WIN_ANSI;
  let isBold = false;
  let isItalic = false;
  let isMono = false;

  try {
    const baseFont = fontDict.lookupMaybe(PDFName.of("BaseFont"), PDFName)?.asString() ?? "";
    isBold = /bold|black|heavy|semibold/i.test(baseFont);
    isItalic = /italic|oblique/i.test(baseFont);
    isMono = /courier|mono|consolas/i.test(baseFont);
    // 1. Check /ToUnicode stream
    const toUniRef = fontDict.get(PDFName.of("ToUnicode"));
    const toUniStream = doc.context.lookup(toUniRef);
    const toUniBytes = safeDecodeStream(toUniStream);
    if (toUniBytes && toUniBytes.length > 0) {
      const parsed = parseCMapStream(bytesToLatin1(toUniBytes));
      codeLengths = parsed.codeLengths;
      toUnicode = parsed.toUnicode;
      singleByteMap = null;
    }

    // 2. Check Subtype & Encoding if ToUnicode absent
    const subtype = fontDict.lookupMaybe(PDFName.of("Subtype"), PDFName);
    const isType0 = subtype === PDFName.of("Type0");
    if (isType0 && toUnicode.size === 0) {
      codeLengths = [2];
      singleByteMap = null;
    }

    const encObj = fontDict.get(PDFName.of("Encoding"));
    const resolvedEnc = doc.context.lookup(encObj);
    if (!isType0 && toUnicode.size === 0) {
      const map = [...DEFAULT_WIN_ANSI];
      if (resolvedEnc instanceof PDFDict) {
        const diffs = resolvedEnc.lookupMaybe(PDFName.of("Differences"), PDFArray);
        if (diffs) {
          let codeIdx = 0;
          for (let i = 0; i < diffs.size(); i++) {
            const item = doc.context.lookup(diffs.get(i));
            if (item instanceof PDFNumber) {
              codeIdx = item.asNumber();
            } else if (item instanceof PDFName && codeIdx >= 0 && codeIdx < 256) {
              const ch = glyphNameToChar(item.asString());
              if (ch) map[codeIdx] = ch;
              codeIdx++;
            }
          }
        }
      }
      singleByteMap = map;
    }

    // 3. Widths
    const firstChar = fontDict.lookupMaybe(PDFName.of("FirstChar"), PDFNumber)?.asNumber() ?? 0;
    const widthArr = fontDict.lookupMaybe(PDFName.of("Widths"), PDFArray);
    if (widthArr) {
      for (let i = 0; i < widthArr.size(); i++) {
        const num = widthArr.lookupMaybe(i, PDFNumber);
        if (num) widths.set(firstChar + i, num.asNumber());
      }
    }

    const dw = fontDict.lookupMaybe(PDFName.of("DW"), PDFNumber);
    if (dw) {
      defaultWidth = dw.asNumber();
    } else if (isType0) {
      const descendants = fontDict.lookupMaybe(PDFName.of("DescendantFonts"), PDFArray);
      const firstDesc = descendants ? docLookupDict(doc, descendants.get(0)) : undefined;
      const descDw = firstDesc?.lookupMaybe(PDFName.of("DW"), PDFNumber);
      if (descDw) defaultWidth = descDw.asNumber();
    }
  } catch {
    // fallback cleanly
  }

  return {
    codeLengths,
    toUnicode,
    singleByteMap,
    widths,
    defaultWidth,
    isBold,
    isItalic,
    isMono,
  };
}

export function decodePdfBytesWithFont(
  bytes: Uint8Array,
  decoder: FontDecoder | undefined
): { text: string; widthUnits: number } {
  if (bytes.length === 0) return { text: "", widthUnits: 0 };

  let out = "";
  let totalWidth = 0;

  if (!decoder) {
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      out += DEFAULT_WIN_ANSI[b] ?? "";
      totalWidth += b === 32 ? 280 : 520;
    }
    return { text: out, widthUnits: totalWidth };
  }

  if (decoder.toUnicode.size > 0) {
    let i = 0;
    while (i < bytes.length) {
      let matched = false;
      for (const len of decoder.codeLengths) {
        if (i + len <= bytes.length) {
          let code = 0;
          for (let k = 0; k < len; k++) {
            code = (code << 8) | bytes[i + k];
          }
          const hit = decoder.toUnicode.get((len << 24) | code);
          if (hit !== undefined) {
            out += hit;
            totalWidth += decoder.widths.get(code) ?? (hit === " " ? 280 : decoder.defaultWidth);
            i += len;
            matched = true;
            break;
          }
        }
      }
      if (!matched) {
        const step = decoder.codeLengths.includes(2) && i + 1 < bytes.length && decoder.codeLengths[0] === 2 ? 2 : 1;
        const b = bytes[i];
        if (step === 1 && b >= 0x20 && b <= 0x7e) {
          out += String.fromCharCode(b);
        }
        totalWidth += step === 2 ? decoder.defaultWidth : 500;
        i += step;
      }
    }
    return { text: out, widthUnits: totalWidth };
  }

  if (decoder.singleByteMap) {
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      out += decoder.singleByteMap[b] ?? (b >= 32 && b <= 126 ? String.fromCharCode(b) : "");
      totalWidth += decoder.widths.get(b) ?? (b === 32 ? 280 : decoder.defaultWidth);
    }
    return { text: out, widthUnits: totalWidth };
  }

  // Fallback for Identity-H CID without ToUnicode: try UTF-16BE pairs or printable ASCII
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = (bytes[i] << 8) | bytes[i + 1];
    if (code >= 0x20 && code <= 0x7e) {
      out += String.fromCharCode(code);
    }
    totalWidth += decoder.defaultWidth;
  }
  return { text: out, widthUnits: totalWidth };
}

function isWhitespace(ch: number): boolean {
  return ch === 0 || ch === 9 || ch === 10 || ch === 12 || ch === 13 || ch === 32;
}

function isDelimiter(ch: number): boolean {
  return (
    ch === 40 || // (
    ch === 41 || // )
    ch === 60 || // <
    ch === 62 || // >
    ch === 91 || // [
    ch === 93 || // ]
    ch === 123 || // {
    ch === 125 || // }
    ch === 47 || // /
    ch === 37 // %
  );
}

export function tokenizeContentStream(bytes: Uint8Array): PdfToken[] {
  const tokens: PdfToken[] = [];
  const stackArrays: PdfToken[][] = [];
  let i = 0;
  const n = bytes.length;

  const pushToken = (tok: PdfToken) => {
    if (stackArrays.length > 0) {
      stackArrays[stackArrays.length - 1].push(tok);
    } else {
      tokens.push(tok);
    }
  };

  while (i < n) {
    const c = bytes[i];

    // Skip whitespace
    if (isWhitespace(c)) {
      i++;
      continue;
    }

    // Comment % ...
    if (c === 37) {
      while (i < n && bytes[i] !== 10 && bytes[i] !== 13) i++;
      continue;
    }

    // Literal string (...)
    if (c === 40) {
      i++;
      let depth = 1;
      const out: number[] = [];
      while (i < n && depth > 0) {
        const ch = bytes[i];
        if (ch === 92) {
          // Backslash escape
          i++;
          if (i >= n) break;
          const esc = bytes[i];
          if (esc === 110) out.push(10); // \n
          else if (esc === 114) out.push(13); // \r
          else if (esc === 116) out.push(9); // \t
          else if (esc === 98) out.push(8); // \b
          else if (esc === 102) out.push(12); // \f
          else if (esc === 40 || esc === 41 || esc === 92) out.push(esc);
          else if (esc === 13) {
            if (i + 1 < n && bytes[i + 1] === 10) i++;
          } else if (esc === 10) {
            // line continuation
          } else if (esc >= 48 && esc <= 55) {
            // Octal \ddd
            let oct = esc - 48;
            let digits = 1;
            while (digits < 3 && i + 1 < n && bytes[i + 1] >= 48 && bytes[i + 1] <= 55) {
              i++;
              oct = oct * 8 + (bytes[i] - 48);
              digits++;
            }
            out.push(oct & 0xff);
          } else {
            out.push(esc);
          }
          i++;
        } else if (ch === 40) {
          depth++;
          out.push(ch);
          i++;
        } else if (ch === 41) {
          depth--;
          if (depth > 0) out.push(ch);
          i++;
        } else {
          out.push(ch);
          i++;
        }
      }
      pushToken({ type: "string", bytes: new Uint8Array(out) });
      continue;
    }

    // Dict << ... >> or Hex string <...>
    if (c === 60) {
      if (i + 1 < n && bytes[i + 1] === 60) {
        // Inline dict << ... >> - skip nested dict safely
        i += 2;
        let dictDepth = 1;
        while (i < n && dictDepth > 0) {
          if (bytes[i] === 60 && i + 1 < n && bytes[i + 1] === 60) {
            dictDepth++;
            i += 2;
          } else if (bytes[i] === 62 && i + 1 < n && bytes[i + 1] === 62) {
            dictDepth--;
            i += 2;
          } else if (bytes[i] === 40) {
            // Skip literal string inside dict
            i++;
            let sDepth = 1;
            while (i < n && sDepth > 0) {
              if (bytes[i] === 92) i += 2;
              else if (bytes[i] === 40) { sDepth++; i++; }
              else if (bytes[i] === 41) { sDepth--; i++; }
              else i++;
            }
          } else {
            i++;
          }
        }
        pushToken({ type: "dict" });
        continue;
      }

      // Hex string <...>
      i++;
      let hexStr = "";
      while (i < n && bytes[i] !== 62) {
        const ch = bytes[i];
        if (!isWhitespace(ch)) hexStr += String.fromCharCode(ch);
        i++;
      }
      if (i < n && bytes[i] === 62) i++;
      pushToken({ type: "string", bytes: hexStringToBytes(hexStr) });
      continue;
    }

    // Stray >
    if (c === 62) {
      i++;
      continue;
    }

    // Array [ ... ]
    if (c === 91) {
      stackArrays.push([]);
      i++;
      continue;
    }
    if (c === 93) {
      const items = stackArrays.pop();
      if (items) pushToken({ type: "array", items });
      i++;
      continue;
    }

    // Name /Foo
    if (c === 47) {
      i++;
      let name = "/";
      while (i < n && !isWhitespace(bytes[i]) && !isDelimiter(bytes[i])) {
        name += String.fromCharCode(bytes[i]);
        i++;
      }
      pushToken({ type: "name", value: name });
      continue;
    }

    // Keyword or number
    let word = "";
    while (i < n && !isWhitespace(bytes[i]) && !isDelimiter(bytes[i])) {
      word += String.fromCharCode(bytes[i]);
      i++;
    }
    if (!word) {
      i++;
      continue;
    }

    // Inline image BI ... ID ... EI handling
    if (word === "BI" && stackArrays.length === 0) {
      // Advance until "ID" operator
      while (i + 2 < n) {
        if (
          isWhitespace(bytes[i]) &&
          bytes[i + 1] === 73 && // I
          bytes[i + 2] === 68 && // D
          (i + 3 >= n || isWhitespace(bytes[i + 3]))
        ) {
          i += 4;
          break;
        }
        i++;
      }
      // Advance until whitespace + "EI" + whitespace/EOF
      while (i + 2 < n) {
        if (
          isWhitespace(bytes[i]) &&
          bytes[i + 1] === 69 && // E
          bytes[i + 2] === 73 && // I
          (i + 3 >= n || isWhitespace(bytes[i + 3]))
        ) {
          i += 3;
          break;
        }
        i++;
      }
      continue;
    }

    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) {
      pushToken({ type: "number", value: parseFloat(word) });
    } else {
      pushToken({ type: "op", value: word });
    }
  }

  return tokens;
}

export function getPageNormalizedGeometry(page: ReturnType<PDFDocument["getPages"]>[number]): {
  width: number;
  height: number;
  mediaX: number;
  mediaY: number;
  rawWidth: number;
  rawHeight: number;
  rotate: number;
} {
  const { width: rawW, height: rawH } = page.getSize();
  const box = page.getCropBox() || page.getMediaBox();
  const mediaX = box?.x ?? 0;
  const mediaY = box?.y ?? 0;
  const bw = box?.width ?? rawW;
  const bh = box?.height ?? rawH;
  const rotate = ((page.getRotation().angle % 360) + 360) % 360;

  if (rotate === 90 || rotate === 270) {
    return { width: bh, height: bw, mediaX, mediaY, rawWidth: bw, rawHeight: bh, rotate };
  }
  return { width: bw, height: bh, mediaX, mediaY, rawWidth: bw, rawHeight: bh, rotate };
}

function mapPageCoord(
  rawX: number,
  rawY: number,
  geom: ReturnType<typeof getPageNormalizedGeometry>
): { x: number; y: number } {
  const relX = rawX - geom.mediaX;
  const relY = rawY - geom.mediaY;

  switch (geom.rotate) {
    case 90:
      return { x: relY, y: relX };
    case 180:
      return { x: geom.rawWidth - relX, y: relY };
    case 270:
      return { x: geom.rawHeight - relY, y: geom.rawWidth - relX };
    default:
      return { x: relX, y: geom.rawHeight - relY };
  }
}

export async function extractPdfDocumentData(
  fileBytes: ArrayBuffer | Uint8Array
): Promise<ExtractedPdfResult> {
  const warnings: string[] = [];
  const pdf = await PDFDocument.load(fileBytes, { ignoreEncryption: true });

  if (pdf.isEncrypted) {
    return {
      pageCount: pdf.getPageCount(),
      isEncrypted: true,
      hasText: false,
      pages: [],
      fullPlainText: "",
      unifiedTableRows: [],
      warnings: [
        "This PDF is password-encrypted. Please unlock it first using the Unlock PDF tool before extracting text or Excel tables.",
      ],
    };
  }

  const fontDecoderCache = new Map<string, FontDecoder>();

  const getDecoderForResources = (
    resources: PDFDict | undefined,
    fontKey: string
  ): FontDecoder | undefined => {
    if (!resources || !fontKey) return undefined;
    const fontDicts = resources.lookupMaybe(PDFName.of("Font"), PDFDict);
    if (!fontDicts) return undefined;
    const cleanName = fontKey.startsWith("/") ? fontKey.slice(1) : fontKey;
    const rawEntry = fontDicts.get(PDFName.of(cleanName));
    if (!rawEntry) return undefined;

    const cacheId = rawEntry instanceof PDFRef ? rawEntry.toString() : cleanName;
    if (rawEntry instanceof PDFRef && fontDecoderCache.has(cacheId)) {
      return fontDecoderCache.get(cacheId);
    }

    const resolvedFont = docLookupDict(pdf, rawEntry);
    if (!resolvedFont) return undefined;

    const decoder = buildFontDecoder(resolvedFont, pdf);
    if (rawEntry instanceof PDFRef) {
      fontDecoderCache.set(cacheId, decoder);
    }
    return decoder;
  };

  const pages = pdf.getPages();
  const extractedPages: ExtractedPageData[] = [];

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const page = pages[pIdx];
    const geom = getPageNormalizedGeometry(page);
    const spans: ExtractedTextSpan[] = [];

    const pageResources = page.node.Resources();
    const contentsObj = page.node.Contents();
    const streamByteChunks: Uint8Array[] = [];

    if (contentsObj instanceof PDFArray) {
      for (let i = 0; i < contentsObj.size(); i++) {
        const refOrStream = pdf.context.lookup(contentsObj.get(i));
        const decoded = safeDecodeStream(refOrStream);
        if (decoded) streamByteChunks.push(decoded);
      }
    } else if (contentsObj) {
      const resolved = pdf.context.lookup(contentsObj);
      const decoded = safeDecodeStream(resolved);
      if (decoded) streamByteChunks.push(decoded);
    }

    const parseStreamTokens = (
      bytes: Uint8Array,
      initialCtm: Matrix6,
      resources: PDFDict | undefined,
      depth: number
    ) => {
      if (depth > 8) return;
      const tokens = tokenizeContentStream(bytes);
      const operands: PdfToken[] = [];
      const gStack: Matrix6[] = [];
      let ctm: Matrix6 = [...initialCtm];

      let tm: Matrix6 = [...IDENTITY_MATRIX];
      let tlm: Matrix6 = [...IDENTITY_MATRIX];
      let tl = 0;
      let fontKey = "";
      let fontSize = 12;
      let tz = 100;
      let inText = false;

      const emitStringBytes = (strBytes: Uint8Array) => {
        const decoder = getDecoderForResources(resources, fontKey);
        const { text, widthUnits } = decodePdfBytesWithFont(strBytes, decoder);
        const clean = text.replace(/\u0000/g, "");
        const scaleH = (tz / 100) * fontSize;
        const textAdvanceX = (widthUnits / 1000) * scaleH;

        if (clean.trim().length > 0 || clean === " ") {
          const fullMat = multiplyMatrix(tm, ctm);
          const [rawX, rawY] = transformPoint(fullMat, 0, 0);
          const effFontSize = Math.max(
            4,
            Math.hypot(fullMat[0], fullMat[1]) || Math.hypot(fullMat[2], fullMat[3]) || fontSize
          );
          const effWidth =
            Math.max(0.5, (widthUnits / 1000) * effFontSize * (tz / 100));

          const mapped = mapPageCoord(rawX, rawY, geom);
          spans.push({
            text: clean,
            x: mapped.x,
            y: mapped.y,
            width: effWidth,
            fontSize: effFontSize,
            pageIndex: pIdx + 1,
          });
        }

        // Advance text matrix horizontally
        tm = multiplyMatrix([1, 0, 0, 1, textAdvanceX, 0], tm);
      };

      const processShowArray = (items: PdfToken[]) => {
        for (const item of items) {
          if (item.type === "string") {
            emitStringBytes(item.bytes);
          } else if (item.type === "number") {
            // Kerning shift in thousandths of a unit of text space
            const dx = -(item.value / 1000) * fontSize * (tz / 100);
            if (item.value < -180 && item.value > -900 && spans.length > 0) {
              // Word boundary spacing hint without breaking cell coherence
              const last = spans[spans.length - 1];
              if (last.pageIndex === pIdx + 1 && !last.text.endsWith(" ")) {
                last.text += " ";
              }
            }
            tm = multiplyMatrix([1, 0, 0, 1, dx, 0], tm);
          }
        }
      };

      for (const tok of tokens) {
        if (tok.type !== "op") {
          operands.push(tok);
          continue;
        }

        const op = tok.value;
        switch (op) {
          case "q":
            gStack.push([...ctm]);
            break;
          case "Q":
            ctm = gStack.pop() ?? [...IDENTITY_MATRIX];
            break;
          case "cm":
            if (operands.length >= 6) {
              const vals = operands.slice(-6).map((t) => (t.type === "number" ? t.value : 0));
              ctm = multiplyMatrix(vals as Matrix6, ctm);
            }
            break;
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
              const sTok = operands[operands.length - 1];
              if (fTok.type === "name") fontKey = fTok.value;
              if (sTok.type === "number") fontSize = Math.abs(sTok.value) || 12;
            }
            break;
          case "TL":
            if (operands.length >= 1 && operands[operands.length - 1].type === "number") {
              tl = (operands[operands.length - 1] as { type: "number"; value: number }).value;
            }
            break;
          case "Tz":
            if (operands.length >= 1 && operands[operands.length - 1].type === "number") {
              tz = (operands[operands.length - 1] as { type: "number"; value: number }).value || 100;
            }
            break;
          case "Tm":
            if (operands.length >= 6) {
              const vals = operands.slice(-6).map((t) => (t.type === "number" ? t.value : 0));
              tm = vals as Matrix6;
              tlm = vals as Matrix6;
            }
            break;
          case "Td":
            if (operands.length >= 2) {
              const tx = operands[operands.length - 2].type === "number" ? (operands[operands.length - 2] as { value: number }).value : 0;
              const ty = operands[operands.length - 1].type === "number" ? (operands[operands.length - 1] as { value: number }).value : 0;
              tlm = multiplyMatrix([1, 0, 0, 1, tx, ty], tlm);
              tm = [...tlm];
            }
            break;
          case "TD":
            if (operands.length >= 2) {
              const tx = operands[operands.length - 2].type === "number" ? (operands[operands.length - 2] as { value: number }).value : 0;
              const ty = operands[operands.length - 1].type === "number" ? (operands[operands.length - 1] as { value: number }).value : 0;
              tl = -ty;
              tlm = multiplyMatrix([1, 0, 0, 1, tx, ty], tlm);
              tm = [...tlm];
            }
            break;
          case "T*":
            tlm = multiplyMatrix([1, 0, 0, 1, 0, -tl], tlm);
            tm = [...tlm];
            break;
          case "Tj":
            if (inText && operands.length >= 1 && operands[operands.length - 1].type === "string") {
              emitStringBytes((operands[operands.length - 1] as { type: "string"; bytes: Uint8Array }).bytes);
            }
            break;
          case "TJ":
            if (inText && operands.length >= 1 && operands[operands.length - 1].type === "array") {
              processShowArray((operands[operands.length - 1] as { type: "array"; items: PdfToken[] }).items);
            }
            break;
          case "'":
            if (inText && operands.length >= 1 && operands[operands.length - 1].type === "string") {
              tlm = multiplyMatrix([1, 0, 0, 1, 0, -tl], tlm);
              tm = [...tlm];
              emitStringBytes((operands[operands.length - 1] as { type: "string"; bytes: Uint8Array }).bytes);
            }
            break;
          case '"':
            if (inText && operands.length >= 3 && operands[operands.length - 1].type === "string") {
              tlm = multiplyMatrix([1, 0, 0, 1, 0, -tl], tlm);
              tm = [...tlm];
              emitStringBytes((operands[operands.length - 1] as { type: "string"; bytes: Uint8Array }).bytes);
            }
            break;
          case "Do":
            if (operands.length >= 1 && operands[operands.length - 1].type === "name") {
              const xObjName = (operands[operands.length - 1] as { type: "name"; value: string }).value.replace(/^\//, "");
              const xObjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
              const xObjRef = xObjects?.get(PDFName.of(xObjName));
              const xObjStream = pdf.context.lookup(xObjRef);
              if (xObjStream instanceof PDFRawStream) {
                const sub = xObjStream.dict.lookupMaybe(PDFName.of("Subtype"), PDFName);
                if (sub === PDFName.of("Form")) {
                  const formBytes = safeDecodeStream(xObjStream);
                  if (formBytes) {
                    const formMatrixArr = xObjStream.dict.lookupMaybe(PDFName.of("Matrix"), PDFArray);
                    let formCtm = [...ctm] as Matrix6;
                    if (formMatrixArr && formMatrixArr.size() === 6) {
                      const vals: Matrix6 = [
                        formMatrixArr.lookupMaybe(0, PDFNumber)?.asNumber() ?? 1,
                        formMatrixArr.lookupMaybe(1, PDFNumber)?.asNumber() ?? 0,
                        formMatrixArr.lookupMaybe(2, PDFNumber)?.asNumber() ?? 0,
                        formMatrixArr.lookupMaybe(3, PDFNumber)?.asNumber() ?? 1,
                        formMatrixArr.lookupMaybe(4, PDFNumber)?.asNumber() ?? 0,
                        formMatrixArr.lookupMaybe(5, PDFNumber)?.asNumber() ?? 0,
                      ];
                      formCtm = multiplyMatrix(vals, ctm);
                    }
                    const formRes = xObjStream.dict.lookupMaybe(PDFName.of("Resources"), PDFDict) || resources;
                    parseStreamTokens(formBytes, formCtm, formRes, depth + 1);
                  }
                }
              }
            }
            break;
        }
        operands.length = 0;
      }
    };

    if (streamByteChunks.length > 0) {
      const totalLen = streamByteChunks.reduce((acc, c) => acc + c.length + 1, 0);
      const merged = new Uint8Array(totalLen);
      let pos = 0;
      for (const chunk of streamByteChunks) {
        merged.set(chunk, pos);
        pos += chunk.length;
        merged[pos++] = 10; // newline separator
      }
      parseStreamTokens(merged, IDENTITY_MATRIX, pageResources, 0);
    }

    const { lines, tableRows, plainText } = structurePageSpans(spans);
    extractedPages.push({
      pageIndex: pIdx + 1,
      width: geom.width,
      height: geom.height,
      spans,
      lines,
      tableRows,
      plainText,
    });
  }

  const allPlainParts = extractedPages
    .map((p) => (p.plainText ? `--- Page ${p.pageIndex} ---\n${p.plainText}` : ""))
    .filter(Boolean);

  const fullPlainText = allPlainParts.join("\n\n");
  const hasText = fullPlainText.trim().length > 0;

  if (!hasText) {
    warnings.push(
      "No selectable text layer was found inside this PDF. It appears to be a scanned image-only PDF. Text/Excel extraction requires embedded text."
    );
  }

  const unifiedTableRows = normalizeTableMatrix(
    extractedPages.flatMap((p) => p.tableRows)
  );

  return {
    pageCount: pages.length,
    isEncrypted: false,
    hasText,
    pages: extractedPages,
    fullPlainText,
    unifiedTableRows,
    warnings,
  };
}

export function docLookupDict(pdf: PDFDocument, obj: unknown): PDFDict | undefined {
  const resolved = obj instanceof PDFRef ? pdf.context.lookup(obj) : obj;
  return resolved instanceof PDFDict ? resolved : undefined;
}

function structurePageSpans(spans: ExtractedTextSpan[]): {
  lines: ExtractedPageLine[];
  tableRows: string[][];
  plainText: string;
} {
  if (spans.length === 0) {
    return { lines: [], tableRows: [], plainText: "" };
  }

  // Group into horizontal lines by normalized Y
  const sorted = [...spans].sort((a, b) => a.y - b.y || a.x - b.x);
  const rawLines: { y: number; items: ExtractedTextSpan[] }[] = [];

  for (const sp of sorted) {
    if (!sp.text.trim()) continue;
    const tol = Math.max(2.5, sp.fontSize * 0.45);
    const existing = rawLines.find((ln) => Math.abs(ln.y - sp.y) <= tol);
    if (existing) {
      existing.items.push(sp);
    } else {
      rawLines.push({ y: sp.y, items: [sp] });
    }
  }

  rawLines.sort((a, b) => a.y - b.y);

  const lines: ExtractedPageLine[] = [];

  for (const ln of rawLines) {
    const items = [...ln.items].sort((a, b) => a.x - b.x);
    const mergedCells: { x: number; endX: number; text: string; fontSize: number }[] = [];
    let maxFontSize = 10;

    for (const item of items) {
      if (item.fontSize > maxFontSize) maxFontSize = item.fontSize;
      const itemText = item.text.replace(/\s+/g, " ").trim();
      if (!itemText) continue;

      const prev = mergedCells[mergedCells.length - 1];
      if (prev) {
        const gap = item.x - prev.endX;
        const cellGapThreshold = Math.max(item.fontSize * 0.9, 9);
        if (gap < cellGapThreshold) {
          const needsSpace = gap > item.fontSize * 0.14 && !prev.text.endsWith(" ");
          prev.text = `${prev.text}${needsSpace ? " " : ""}${itemText}`;
          prev.endX = Math.max(prev.endX, item.x + item.width);
          prev.fontSize = Math.max(prev.fontSize, item.fontSize);
          continue;
        }
      }

      mergedCells.push({
        x: item.x,
        endX: item.x + item.width,
        text: itemText,
        fontSize: item.fontSize,
      });
    }

    if (mergedCells.length > 0) {
      const cells = mergedCells.map((c) => ({
        x: c.x,
        width: Math.max(2, c.endX - c.x),
        text: c.text,
        fontSize: c.fontSize,
      }));
      lines.push({
        y: ln.y,
        text: cells.map((c) => c.text).join("  "),
        maxFontSize,
        cells,
      });
    }
  }

  // Reconstruct column bands using X-axis occupancy density so single spanning titles don't collapse columns
  const multiCellLines = lines.filter((l) => l.cells.length > 1);
  const referenceLines = multiCellLines.length >= 1 ? multiCellLines : lines;

  const colBands: { start: number; end: number; center: number }[] = [];
  if (multiCellLines.length >= 1) {
    const maxEnd = Math.ceil(
      referenceLines.reduce(
        (m, l) => Math.max(m, ...l.cells.map((c) => c.x + c.width)),
        0
      )
    );
    const maxHist = Math.min(Math.max(maxEnd + 4, 1), 4000);
    const hits = new Uint16Array(maxHist);
    for (const ln of referenceLines) {
      for (const c of ln.cells) {
        const s = Math.max(0, Math.floor(c.x));
        const e = Math.min(maxHist - 1, Math.ceil(c.x + c.width));
        for (let px = s; px <= e; px++) hits[px]++;
      }
    }
    const noiseFloor = referenceLines.length >= 5 ? 1 : 0;
    let inBand = false;
    let bandStart = 0;
    for (let px = 0; px < maxHist; px++) {
      if (hits[px] > noiseFloor) {
        if (!inBand) {
          inBand = true;
          bandStart = px;
        }
      } else if (inBand) {
        // Merge tiny gaps (<= 3pt) inside words, keep column gutters (> 3pt)
        let lookahead = px;
        while (lookahead < maxHist && lookahead <= px + 3 && hits[lookahead] <= noiseFloor) {
          lookahead++;
        }
        if (lookahead <= px + 3 && lookahead < maxHist && hits[lookahead] > noiseFloor) {
          continue;
        }
        colBands.push({
          start: bandStart,
          end: px - 1,
          center: (bandStart + (px - 1)) / 2,
        });
        inBand = false;
      }
    }
    if (inBand) {
      colBands.push({
        start: bandStart,
        end: maxHist - 1,
        center: (bandStart + maxHist - 1) / 2,
      });
    }
  }

  const tableRows: string[][] = lines.map((line) => {
    if (colBands.length <= 1) {
      return line.cells.length > 1
        ? line.cells.map((c) => c.text)
        : [line.cells.map((c) => c.text).join(" ")];
    }

    if (line.cells.length === 1) {
      // Preserve single-line headers/notes cleanly; align to matching column if indented far right
      const single = line.cells[0];
      if (single.x > colBands[0].end + 25) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let colIdx = 0; colIdx < colBands.length; colIdx++) {
          const dist = Math.abs(single.x - colBands[colIdx].start);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = colIdx;
          }
        }
        const row = new Array<string>(bestIdx + 1).fill("");
        row[bestIdx] = single.text;
        return row;
      }
      return [single.text];
    }

    const rowSlots = new Array<string>(colBands.length).fill("");
    let minSlot = 0;

    for (const cell of line.cells) {
      const cellMid = cell.x + cell.width / 2;
      let bestIdx = minSlot;
      let bestScore = Infinity;
      for (let colIdx = minSlot; colIdx < colBands.length; colIdx++) {
        const band = colBands[colIdx];
        const overlaps = cell.x <= band.end + 4 && cell.x + cell.width >= band.start - 4;
        const score = overlaps
          ? Math.abs(cellMid - band.center) * 0.25
          : Math.abs(cellMid - band.center) + 1000;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = colIdx;
        }
      }
      rowSlots[bestIdx] = rowSlots[bestIdx] ? `${rowSlots[bestIdx]} ${cell.text}` : cell.text;
      minSlot = Math.min(colBands.length - 1, bestIdx + 1);
    }

    let lastNonEmpty = rowSlots.length - 1;
    while (lastNonEmpty > 0 && rowSlots[lastNonEmpty] === "") {
      lastNonEmpty--;
    }
    return rowSlots.slice(0, lastNonEmpty + 1);
  });

  // Drop empty trailing/completely-blank columns across the table
  const plainText = lines.map((l) => l.text).join("\n");
  return { lines, tableRows: compactEmptyColumns(tableRows), plainText };
}

function compactEmptyColumns(rows: string[][]): string[][] {
  if (rows.length === 0) return [];
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const keepCols: boolean[] = [];
  for (let c = 0; c < maxCols; c++) {
    keepCols.push(rows.some((r) => (r[c] ?? "").trim().length > 0));
  }
  return rows.map((row) => {
    const filtered: string[] = [];
    for (let c = 0; c < row.length; c++) {
      if (keepCols[c]) filtered.push(row[c] ?? "");
    }
    return filtered;
  });
}

function normalizeTableMatrix(rows: string[][]): string[][] {
  const compacted = compactEmptyColumns(rows);
  const maxCols = compacted.reduce((m, r) => Math.max(m, r.length), 1);
  return compacted.map((row) => {
    const padded = [...row];
    while (padded.length < maxCols) padded.push("");
    return padded;
  });
}

export function buildCsvFromTableRows(rows: string[][]): string {
  const escapeCsv = (val: string) => {
    const safe = val.replace(/\r?\n/g, " ").trim();
    if (safe.includes(",") || safe.includes('"') || safe.includes("\n")) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };
  return "\uFEFF" + rows.map((r) => r.map(escapeCsv).join(",")).join("\r\n");
}
