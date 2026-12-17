import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { ExtractedPageData, sanitizePdfWinAnsiText } from "./pdfContentParser";

export interface DocBlock {
  type: "heading" | "paragraph" | "table";
  level?: 1 | 2;
  text?: string;
  rows?: string[][];
}

export interface ParsedWordResult {
  formatLabel: string;
  blocks: DocBlock[];
  plainText: string;
  wordCount: number;
  paragraphCount: number;
  warnings: string[];
}

export interface ParsedSheet {
  name: string;
  rows: string[][];
}

export interface ParsedSpreadsheetResult {
  formatLabel: string;
  sheets: ParsedSheet[];
  totalRows: number;
  maxCols: number;
  warnings: string[];
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeSheetName(raw: string, fallback: string): string {
  const clean = raw.replace(/[:\\/?*\[\]]/g, " ").trim().slice(0, 31);
  return clean || fallback;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error(
      "Your browser does not support native DecompressionStream for reading compressed DOCX/XLSX ZIP archives."
    );
  }
  const stream = new Blob([compressed as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

export async function readZipEntries(
  buffer: ArrayBuffer | Uint8Array
): Promise<Map<string, Uint8Array>> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = new Map<string, Uint8Array>();

  // Locate End of Central Directory (PK\x05\x06)
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new Error("Invalid ZIP archive: End of Central Directory not found.");
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  let cursor = cdOffset;
  const decoder = new TextDecoder("utf-8");

  for (let i = 0; i < totalEntries && cursor + 46 <= bytes.length; i++) {
    const sig = view.getUint32(cursor, true);
    if (sig !== 0x02014b50) break;

    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const fileName = decoder.decode(
      bytes.subarray(cursor + 46, cursor + 46 + nameLen)
    );
    cursor += 46 + nameLen + extraLen + commentLen;

    if (fileName.endsWith("/") || localHeaderOffset + 30 > bytes.length) continue;

    const localSig = view.getUint32(localHeaderOffset, true);
    if (localSig !== 0x04034b50) continue;

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = Math.min(bytes.length, dataStart + compressedSize);
    const rawSlice = bytes.subarray(dataStart, dataEnd);

    if (method === 0) {
      entries.set(fileName, rawSlice);
    } else if (method === 8) {
      const inflated = await inflateRawBytes(rawSlice);
      entries.set(fileName, inflated);
    }
  }

  return entries;
}

export function createStoreZip(
  files: { name: string; data: Uint8Array }[]
): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = file.data;
    const crc = crc32(data);

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE method 0
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central directory header (46 bytes + name)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdHeader.set(nameBytes, 46);

    cdParts.push(cdHeader);
    offset += localHeader.length + data.length;
  }

  const cdSize = cdParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + cdSize + eocd.length;
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) {
    result.set(p, pos);
    pos += p.length;
  }
  for (const p of cdParts) {
    result.set(p, pos);
    pos += p.length;
  }
  result.set(eocd, pos);
  return result;
}

function columnIndexToLetter(colIdx: number): string {
  let col = colIdx + 1;
  let letters = "";
  while (col > 0) {
    const mod = (col - 1) % 26;
    letters = String.fromCharCode(65 + mod) + letters;
    col = Math.floor((col - 1) / 26);
  }
  return letters;
}

function letterToColumnIndex(ref: string): number {
  const letters = ref.replace(/[0-9]/g, "").toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function buildWorksheetXml(rows: string[][]): string {
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 1);
  const colWidths: number[] = new Array(maxCols).fill(14);
  for (const r of rows) {
    for (let c = 0; c < r.length; c++) {
      colWidths[c] = Math.min(48, Math.max(colWidths[c], (r[c]?.length ?? 0) + 3));
    }
  }

  const colsXml = colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join("");

  const rowsXml = rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 1;
      const cellsXml = row
        .map((val, cIdx) => {
          const cleanVal = (val ?? "").trim();
          if (!cleanVal) return "";
          const cellRef = `${columnIndexToLetter(cIdx)}${rowNum}`;
          const styleAttr = rIdx === 0 ? ` s="1"` : "";
          // Preserve pure numeric values as numeric Excel cells; keep currency/symbols as text
          const isNumeric =
            /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(cleanVal) &&
            cleanVal.length <= 15;
          if (isNumeric) {
            return `<c r="${cellRef}"${styleAttr}><v>${cleanVal}</v></c>`;
          }
          return `<c r="${cellRef}" t="inlineStr"${styleAttr}><is><t xml:space="preserve">${escapeXml(
            cleanVal
          )}</t></is></c>`;
        })
        .filter(Boolean)
        .join("");
      return `<row r="${rowNum}">${cellsXml}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;
}

export function buildXlsxFromPages(
  pages: ExtractedPageData[],
  unifiedRows: string[][]
): Uint8Array {
  const encoder = new TextEncoder();
  const sheets: { name: string; rows: string[][] }[] = [];

  if (unifiedRows.length > 0) {
    sheets.push({ name: "All_Extracted_Data", rows: unifiedRows });
  }

  for (const page of pages.slice(0, 20)) {
    if (page.tableRows.length > 0) {
      sheets.push({
        name: sanitizeSheetName(`Page_${page.pageIndex}`, `Page_${page.pageIndex}`),
        rows: page.tableRows,
      });
    }
  }

  if (sheets.length === 0) {
    sheets.push({
      name: "Sheet1",
      rows: [["Notice"], ["No selectable text or table rows detected in this PDF."]],
    });
  }

  const contentTypeOverrides = sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join("\n  ");

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${contentTypeOverrides}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookRels = sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join("\n  ");

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  ${workbookRels}
</Relationships>`;

  const sheetsDecl = sheets
    .map(
      (s, i) =>
        `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    )
    .join("\n    ");

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheetsDecl}
  </sheets>
</workbook>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`;

  const files: { name: string; data: Uint8Array }[] = [
    { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml) },
    { name: "_rels/.rels", data: encoder.encode(rootRelsXml) },
    { name: "xl/workbook.xml", data: encoder.encode(workbookXml) },
    { name: "xl/_rels/workbook.xml.rels", data: encoder.encode(workbookRelsXml) },
    { name: "xl/styles.xml", data: encoder.encode(stylesXml) },
  ];

  sheets.forEach((s, i) => {
    files.push({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: encoder.encode(buildWorksheetXml(s.rows)),
    });
  });

  return createStoreZip(files);
}

export function buildDocxFromPdfPages(
  title: string,
  pages: ExtractedPageData[]
): Uint8Array {
  const encoder = new TextEncoder();

  // Compute typical body font size across all pages
  const fontSizes: number[] = [];
  for (const p of pages) {
    for (const l of p.lines) fontSizes.push(l.maxFontSize);
  }
  fontSizes.sort((a, b) => a - b);
  const medianFont =
    fontSizes.length > 0 ? fontSizes[Math.floor(fontSizes.length / 2)] : 11;

  const bodyElements: string[] = [];

  bodyElements.push(`<w:p>
    <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
    <w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t xml:space="preserve">${escapeXml(
      title
    )}</w:t></w:r>
  </w:p>`);

  pages.forEach((page, pIndex) => {
    if (pIndex > 0) {
      bodyElements.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
    }

    if (page.lines.length === 0) {
      bodyElements.push(
        `<w:p><w:r><w:t>[Page ${page.pageIndex}: No selectable text]</w:t></w:r></w:p>`
      );
      return;
    }

    let i = 0;
    while (i < page.lines.length) {
      const line = page.lines[i];
      // Group consecutive multi-column lines into a real Word table
      if (line.cells.length >= 2) {
        const tableLines: string[][] = [];
        while (i < page.lines.length && page.lines[i].cells.length >= 2) {
          tableLines.push(page.tableRows[i] || page.lines[i].cells.map((c) => c.text));
          i++;
        }
        const maxCols = tableLines.reduce((m, r) => Math.max(m, r.length), 1);
        const trs = tableLines
          .map((row) => {
            const cells = Array.from({ length: maxCols }, (_, cIdx) => {
              const txt = row[cIdx] ?? "";
              return `<w:tc><w:p><w:r><w:t xml:space="preserve">${escapeXml(
                txt
              )}</w:t></w:r></w:p></w:tc>`;
            }).join("");
            return `<w:tr>${cells}</w:tr>`;
          })
          .join("");
        bodyElements.push(
          `<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>${trs}</w:tbl>`
        );
        continue;
      }

      const text = line.cells.map((c) => c.text).join(" ").trim();
      if (text) {
        const isHeading = line.maxFontSize >= medianFont * 1.25 && text.length < 120;
        if (isHeading) {
          bodyElements.push(`<w:p>
            <w:pPr><w:pStyle w:val="Heading2"/></w:pPr>
            <w:r><w:rPr><w:b/><w:sz w:val="26"/></w:rPr><w:t xml:space="preserve">${escapeXml(
              text
            )}</w:t></w:r>
          </w:p>`);
        } else {
          bodyElements.push(
            `<w:p><w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`
          );
        }
      }
      i++;
    }
  });

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyElements.join("\n    ")}
    <w:sectPr/>
  </w:body>
</w:document>`;

  return createStoreZip([
    { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml) },
    { name: "_rels/.rels", data: encoder.encode(rootRelsXml) },
    { name: "word/document.xml", data: encoder.encode(documentXml) },
  ]);
}

function stripRtfControlWords(rtf: string): string {
  let out = "";
  let skipGroupDepth = 0;
  let depth = 0;
  let i = 0;
  while (i < rtf.length) {
    const ch = rtf[i];
    if (ch === "{") {
      depth++;
      const ahead = rtf.slice(i + 1, i + 20);
      if (
        skipGroupDepth === 0 &&
        /^\\(?:fonttbl|colortbl|stylesheet|info|pict|object|header|footer|\*)/.test(ahead)
      ) {
        skipGroupDepth = depth;
      }
      i++;
    } else if (ch === "}") {
      if (skipGroupDepth === depth) skipGroupDepth = 0;
      depth = Math.max(0, depth - 1);
      i++;
    } else if (skipGroupDepth > 0) {
      i++;
    } else if (ch === "\\") {
      i++;
      if (i >= rtf.length) break;
      const next = rtf[i];
      if (next === "\\" || next === "{" || next === "}") {
        out += next;
        i++;
      } else if (next === "'") {
        const hex = rtf.slice(i + 1, i + 3);
        const code = parseInt(hex, 16);
        if (!Number.isNaN(code)) out += String.fromCharCode(code);
        i += 3;
      } else if (next === "~") {
        out += " ";
        i++;
      } else {
        let word = "";
        while (i < rtf.length && /[a-zA-Z]/.test(rtf[i])) {
          word += rtf[i++];
        }
        while (i < rtf.length && /[-0-9]/.test(rtf[i])) i++;
        if (i < rtf.length && rtf[i] === " ") i++;
        if (word === "par" || word === "line") out += "\n";
        else if (word === "tab") out += "  ";
      }
    } else if (ch !== "\r" && ch !== "\n") {
      out += ch;
      i++;
    } else {
      i++;
    }
  }
  return out.trim();
}

export async function parseWordDocument(file: File): Promise<ParsedWordResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const warnings: string[] = [];
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  // Check ZIP header PK\x03\x04 -> DOCX
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const entries = await readZipEntries(bytes);
    const docBytes = entries.get("word/document.xml");
    if (!docBytes) {
      throw new Error(
        "This ZIP/DOCX file does not contain a readable word/document.xml body."
      );
    }

    const xmlText = new TextDecoder("utf-8").decode(docBytes);
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, "application/xml");
    const body =
      doc.getElementsByTagName("w:body")[0] ||
      doc.getElementsByTagName("body")[0] ||
      doc.documentElement;

    const blocks: DocBlock[] = [];
    const textChunks: string[] = [];

    const extractParagraphText = (pEl: Element): { text: string; styleVal: string } => {
      let styleVal = "";
      const pStyle =
        pEl.getElementsByTagName("w:pStyle")[0] ||
        pEl.getElementsByTagName("pStyle")[0];
      if (pStyle) {
        styleVal =
          pStyle.getAttribute("w:val") || pStyle.getAttribute("val") || "";
      }

      const pieces: string[] = [];
      const walk = (node: Node) => {
        if (node.nodeType === 1) {
          const el = node as Element;
          const tag = el.localName || el.tagName;
          if (tag === "t") {
            pieces.push(el.textContent ?? "");
            return;
          }
          if (tag === "tab") {
            pieces.push("    ");
            return;
          }
          if (tag === "br" || tag === "cr") {
            pieces.push("\n");
            return;
          }
        }
        for (let i = 0; i < node.childNodes.length; i++) {
          walk(node.childNodes[i]);
        }
      };
      walk(pEl);
      return { text: pieces.join("").trim(), styleVal };
    };

    for (let i = 0; i < body.children.length; i++) {
      const child = body.children[i];
      const tag = child.localName || child.tagName;
      if (tag === "p") {
        const { text, styleVal } = extractParagraphText(child);
        if (text) {
          const lowerStyle = styleVal.toLowerCase();
          if (lowerStyle.includes("heading") || lowerStyle === "title") {
            const level: 1 | 2 = lowerStyle.includes("1") || lowerStyle === "title" ? 1 : 2;
            blocks.push({ type: "heading", level, text });
          } else {
            blocks.push({ type: "paragraph", text });
          }
          textChunks.push(text);
        }
      } else if (tag === "tbl") {
        const rows: string[][] = [];
        const trEls = Array.from(child.children).filter(
          (c) => (c.localName || c.tagName) === "tr"
        );
        for (const tr of trEls) {
          const rowCells: string[] = [];
          const tcEls = Array.from(tr.children).filter(
            (c) => (c.localName || c.tagName) === "tc"
          );
          for (const tc of tcEls) {
            const pEls = Array.from(tc.children).filter(
              (c) => (c.localName || c.tagName) === "p"
            );
            const cellText = pEls
              .map((p) => extractParagraphText(p).text)
              .filter(Boolean)
              .join(" ");
            rowCells.push(cellText);
          }
          if (rowCells.some((c) => c.length > 0)) rows.push(rowCells);
        }
        if (rows.length > 0) {
          blocks.push({ type: "table", rows });
          textChunks.push(rows.map((r) => r.join(" | ")).join("\n"));
        }
      }
    }

    const plainText = textChunks.join("\n\n");
    const words = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;
    return {
      formatLabel: "DOCX OpenXML",
      blocks,
      plainText,
      wordCount: words,
      paragraphCount: blocks.length,
      warnings,
    };
  }

  // Legacy OLE2 binary .doc (D0 CF 11 E0)
  if (
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    throw new Error(
      "Legacy binary Word 97-2003 (.doc) files use an encrypted/proprietary binary container. Please Save As .docx, .rtf, or .txt in Word and upload again."
    );
  }

  const rawText = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  let extracted = rawText;
  let formatLabel = "Plain Text / Markdown";

  if (ext === "rtf" || rawText.trimStart().startsWith("{\\rtf")) {
    formatLabel = "RTF Document";
    extracted = stripRtfControlWords(rawText);
  } else if (
    rawText.includes("<html") ||
    rawText.includes("<body") ||
    rawText.includes("<p>")
  ) {
    formatLabel = "HTML Word Document";
    const doc = new DOMParser().parseFromString(rawText, "text/html");
    extracted = doc.body?.innerText || doc.body?.textContent || rawText;
  }

  const paragraphs = extracted
    .split(/\r?\n\r?\n|\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const blocks: DocBlock[] = paragraphs.map((p, idx) =>
    idx === 0 && p.length < 90
      ? { type: "heading", level: 1, text: p }
      : { type: "paragraph", text: p }
  );

  const plainText = paragraphs.join("\n\n");
  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;

  return {
    formatLabel,
    blocks,
    plainText,
    wordCount,
    paragraphCount: blocks.length,
    warnings,
  };
}

export async function renderWordBlocksToPdf(
  title: string,
  blocks: DocBlock[]
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 52;
  const maxLineWidth = pageWidth - margin * 2;

  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 16) {
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const wrapAndDrawText = (
    rawText: string,
    fontSize: number,
    isBold: boolean,
    color = rgb(0.12, 0.14, 0.18),
    extraAfter = 8
  ) => {
    const safe = sanitizePdfWinAnsiText(rawText);
    const font = isBold ? boldFont : regularFont;
    const lineHeight = fontSize * 1.42;

    const paragraphs = safe.split(/\r?\n/);
    for (const para of paragraphs) {
      if (!para.trim()) {
        y -= lineHeight * 0.6;
        continue;
      }
      const words = para.split(/\s+/);
      let current = "";
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, fontSize) <= maxLineWidth) {
          current = candidate;
        } else {
          if (current) {
            ensureSpace(lineHeight);
            page.drawText(current, { x: margin, y, size: fontSize, font, color });
            y -= lineHeight;
          }
          // Handle super-long single tokens
          let remaining = word;
          while (font.widthOfTextAtSize(remaining, fontSize) > maxLineWidth && remaining.length > 1) {
            let cut = remaining.length - 1;
            while (cut > 1 && font.widthOfTextAtSize(remaining.slice(0, cut), fontSize) > maxLineWidth) {
              cut--;
            }
            ensureSpace(lineHeight);
            page.drawText(remaining.slice(0, cut), { x: margin, y, size: fontSize, font, color });
            y -= lineHeight;
            remaining = remaining.slice(cut);
          }
          current = remaining;
        }
      }
      if (current) {
        ensureSpace(lineHeight);
        page.drawText(current, { x: margin, y, size: fontSize, font, color });
        y -= lineHeight;
      }
    }
    y -= extraAfter;
  };

  // Document title banner if first block isn't already title
  wrapAndDrawText(title.replace(/\.[^.]+$/, ""), 16, true, rgb(0.06, 0.09, 0.14), 6);
  page.drawLine({
    start: { x: margin, y: y + 2 },
    end: { x: pageWidth - margin, y: y + 2 },
    thickness: 1,
    color: rgb(0.83, 0.69, 0.22),
  });
  y -= 14;

  for (const block of blocks) {
    if (block.type === "heading" && block.text) {
      const size = block.level === 1 ? 15 : 13;
      ensureSpace(size * 2.2);
      wrapAndDrawText(block.text, size, true, rgb(0.08, 0.1, 0.14), 6);
    } else if (block.type === "paragraph" && block.text) {
      wrapAndDrawText(block.text, 10.5, false, rgb(0.16, 0.18, 0.22), 7);
    } else if (block.type === "table" && block.rows && block.rows.length > 0) {
      const maxCols = block.rows.reduce((m, r) => Math.max(m, r.length), 1);
      const colW = maxLineWidth / maxCols;
      const rowH = 18;
      for (let rIdx = 0; rIdx < block.rows.length; rIdx++) {
        ensureSpace(rowH + 4);
        const row = block.rows[rIdx];
        const isHeader = rIdx === 0;
        page.drawRectangle({
          x: margin,
          y: y - rowH + 5,
          width: maxLineWidth,
          height: rowH,
          color: isHeader
            ? rgb(0.12, 0.14, 0.18)
            : rIdx % 2 === 1
            ? rgb(0.96, 0.97, 0.98)
            : rgb(1, 1, 1),
          borderColor: rgb(0.84, 0.86, 0.9),
          borderWidth: 0.5,
        });
        for (let c = 0; c < maxCols; c++) {
          let cellTxt = sanitizePdfWinAnsiText(row[c] ?? "");
          const font = isHeader ? boldFont : regularFont;
          while (cellTxt.length > 1 && font.widthOfTextAtSize(cellTxt, 8.5) > colW - 8) {
            cellTxt = cellTxt.slice(0, -1);
          }
          page.drawText(cellTxt, {
            x: margin + c * colW + 4,
            y: y - 8,
            size: 8.5,
            font,
            color: isHeader ? rgb(0.95, 0.82, 0.35) : rgb(0.15, 0.17, 0.2),
          });
        }
        y -= rowH;
      }
      y -= 10;
    }
  }

  // Footer page numbering
  const allPages = pdf.getPages();
  allPages.forEach((p, idx) => {
    const footerTxt = `Page ${idx + 1} of ${allPages.length}`;
    p.drawText(footerTxt, {
      x: pageWidth / 2 - regularFont.widthOfTextAtSize(footerTxt, 8) / 2,
      y: 26,
      size: 8,
      font: regularFont,
      color: rgb(0.45, 0.48, 0.52),
    });
  });

  return pdf.save();
}

export function parseCsvText(text: string, delimiter = ","): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField.trim());
        currentField = "";
      } else if (ch === "\r" && next === "\n") {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  return rows.filter((r) => r.some((c) => c.length > 0));
}

export async function parseSpreadsheetFile(
  file: File
): Promise<ParsedSpreadsheetResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const warnings: string[] = [];
  const sheets: ParsedSheet[] = [];

  // PKZIP -> .xlsx
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const entries = await readZipEntries(bytes);
    const parser = new DOMParser();

    // Load shared strings
    const sharedStrings: string[] = [];
    const ssBytes = entries.get("xl/sharedStrings.xml");
    if (ssBytes) {
      const ssXml = new TextDecoder("utf-8").decode(ssBytes);
      const ssDoc = parser.parseFromString(ssXml, "application/xml");
      const siList = ssDoc.getElementsByTagName("si");
      for (let i = 0; i < siList.length; i++) {
        const tNodes = siList[i].getElementsByTagName("t");
        let combined = "";
        for (let k = 0; k < tNodes.length; k++) {
          combined += tNodes[k].textContent ?? "";
        }
        sharedStrings.push(combined);
      }
    }

    // Discover ordered sheet names & paths
    const sheetMeta: { name: string; target: string }[] = [];
    const wbBytes = entries.get("xl/workbook.xml");
    const relsBytes = entries.get("xl/_rels/workbook.xml.rels");
    const relMap = new Map<string, string>();
    if (relsBytes) {
      const relDoc = parser.parseFromString(
        new TextDecoder("utf-8").decode(relsBytes),
        "application/xml"
      );
      const rels = relDoc.getElementsByTagName("Relationship");
      for (let i = 0; i < rels.length; i++) {
        const id = rels[i].getAttribute("Id") ?? "";
        const target = rels[i].getAttribute("Target") ?? "";
        if (id && target) {
          relMap.set(
            id,
            target.startsWith("/") ? target.slice(1) : target.startsWith("xl/") ? target : `xl/${target}`
          );
        }
      }
    }

    if (wbBytes) {
      const wbDoc = parser.parseFromString(
        new TextDecoder("utf-8").decode(wbBytes),
        "application/xml"
      );
      const sheetNodes = wbDoc.getElementsByTagName("sheet");
      for (let i = 0; i < sheetNodes.length; i++) {
        const name = sheetNodes[i].getAttribute("name") || `Sheet ${i + 1}`;
        const rId =
          sheetNodes[i].getAttribute("r:id") ||
          sheetNodes[i].getAttributeNS(
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
            "id"
          ) ||
          "";
        const target = relMap.get(rId) || `xl/worksheets/sheet${i + 1}.xml`;
        sheetMeta.push({ name, target });
      }
    }

    if (sheetMeta.length === 0) {
      for (const key of Array.from(entries.keys()).sort()) {
        if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(key)) {
          sheetMeta.push({
            name: key.split("/").pop()?.replace(".xml", "") || "Sheet",
            target: key,
          });
        }
      }
    }

    for (const meta of sheetMeta) {
      const sheetBytes = entries.get(meta.target);
      if (!sheetBytes) continue;
      const sheetDoc = parser.parseFromString(
        new TextDecoder("utf-8").decode(sheetBytes),
        "application/xml"
      );
      const rowNodes = sheetDoc.getElementsByTagName("row");
      const rows: string[][] = [];

      for (let r = 0; r < rowNodes.length; r++) {
        const cellNodes = rowNodes[r].getElementsByTagName("c");
        const rowArr: string[] = [];
        let fallbackCol = 0;

        for (let c = 0; c < cellNodes.length; c++) {
          const cell = cellNodes[c];
          const ref = cell.getAttribute("r");
          const colIdx = ref ? letterToColumnIndex(ref) : fallbackCol;
          fallbackCol = colIdx + 1;

          while (rowArr.length <= colIdx) rowArr.push("");

          const tAttr = cell.getAttribute("t") ?? "";
          let val = "";
          if (tAttr === "s") {
            const vNode = cell.getElementsByTagName("v")[0];
            const idx = parseInt(vNode?.textContent ?? "", 10);
            val = Number.isNaN(idx) ? "" : sharedStrings[idx] ?? "";
          } else if (tAttr === "inlineStr") {
            const tNodes = cell.getElementsByTagName("t");
            for (let k = 0; k < tNodes.length; k++) {
              val += tNodes[k].textContent ?? "";
            }
          } else if (tAttr === "b") {
            const vNode = cell.getElementsByTagName("v")[0];
            val = vNode?.textContent === "1" ? "TRUE" : "FALSE";
          } else {
            const vNode = cell.getElementsByTagName("v")[0];
            val = vNode?.textContent ?? "";
          }
          rowArr[colIdx] = val.trim();
        }
        if (rowArr.some((x) => x.length > 0)) rows.push(rowArr);
      }
      if (rows.length > 0) sheets.push({ name: meta.name, rows });
    }

    const maxCols = sheets.reduce(
      (m, s) => Math.max(m, ...s.rows.map((r) => r.length)),
      0
    );
    const totalRows = sheets.reduce((sum, s) => sum + s.rows.length, 0);
    return { formatLabel: "Excel (.xlsx)", sheets, totalRows, maxCols, warnings };
  }

  // Legacy binary BIFF8 .xls
  if (
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    throw new Error(
      "Legacy binary Excel 97-2003 (.xls) files use a proprietary binary format. Please export as .xlsx or .csv from Excel and upload again."
    );
  }

  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  // XML SpreadsheetML 2003 (.xls XML)
  if (text.includes("<Workbook") || text.includes("urn:schemas-microsoft-com:office:spreadsheet")) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(text, "application/xml");
    const wsNodes = xmlDoc.getElementsByTagName("Worksheet");
    for (let i = 0; i < wsNodes.length; i++) {
      const wsName = wsNodes[i].getAttribute("ss:Name") || wsNodes[i].getAttribute("Name") || `Sheet ${i + 1}`;
      const rowEls = wsNodes[i].getElementsByTagName("Row");
      const rows: string[][] = [];
      for (let r = 0; r < rowEls.length; r++) {
        const cellEls = rowEls[r].getElementsByTagName("Cell");
        const row: string[] = [];
        for (let c = 0; c < cellEls.length; c++) {
          const dataEl = cellEls[c].getElementsByTagName("Data")[0];
          row.push((dataEl?.textContent ?? "").trim());
        }
        if (row.some((v) => v.length > 0)) rows.push(row);
      }
      if (rows.length > 0) sheets.push({ name: wsName, rows });
    }
    const maxCols = sheets.reduce(
      (m, s) => Math.max(m, ...s.rows.map((r) => r.length)),
      0
    );
    return {
      formatLabel: "Excel XML Spreadsheet",
      sheets,
      totalRows: sheets.reduce((sum, s) => sum + s.rows.length, 0),
      maxCols,
      warnings,
    };
  }

  // CSV / TSV
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const firstLine = text.split(/\r?\n/)[0] ?? "";
  const delimiter =
    ext === "tsv" || (!firstLine.includes(",") && firstLine.includes("\t"))
      ? "\t"
      : firstLine.split(";").length > firstLine.split(",").length + 1
      ? ";"
      : ",";

  const rows = parseCsvText(text, delimiter);
  const sheetName = file.name.replace(/\.[^.]+$/, "") || "Sheet1";
  sheets.push({ name: sheetName, rows });
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);

  return {
    formatLabel: delimiter === "\t" ? "TSV Spreadsheet" : "CSV Spreadsheet",
    sheets,
    totalRows: rows.length,
    maxCols,
    warnings,
  };
}

export async function renderSpreadsheetToPdf(
  title: string,
  sheets: ParsedSheet[]
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);

  const globalMaxCols = sheets.reduce(
    (m, s) => Math.max(m, ...s.rows.map((r) => r.length)),
    1
  );
  // Switch to Landscape automatically for wide tables (5+ columns)
  const useLandscape = globalMaxCols >= 5;
  const pageWidth = useLandscape ? 841.89 : 595.28;
  const pageHeight = useLandscape ? 595.28 : 841.89;
  const margin = 36;
  const tableWidth = pageWidth - margin * 2;

  for (let sIdx = 0; sIdx < sheets.length; sIdx++) {
    const sheet = sheets[sIdx];
    const colCount = Math.max(
      1,
      sheet.rows.reduce((m, r) => Math.max(m, r.length), 1)
    );

    // Proportional column widths based on sampled content lengths
    const sampleLengths = new Array<number>(colCount).fill(6);
    for (const row of sheet.rows.slice(0, 100)) {
      for (let c = 0; c < colCount; c++) {
        sampleLengths[c] = Math.min(34, Math.max(sampleLengths[c], (row[c] ?? "").length + 2));
      }
    }
    const totalWeight = sampleLengths.reduce((a, b) => a + b, 0);
    const colWidths = sampleLengths.map((w) => Math.max(40, (w / totalWeight) * tableWidth));
    const colSum = colWidths.reduce((a, b) => a + b, 0);
    const normalizedColWidths = colWidths.map((w) => (w / colSum) * tableWidth);

    let page = pdf.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;

    const drawSheetHeader = (continued: boolean) => {
      const heading = sanitizePdfWinAnsiText(
        `${title.replace(/\.[^.]+$/, "")} - ${sheet.name}${continued ? " (cont.)" : ""}`
      );
      page.drawText(heading, {
        x: margin,
        y: y - 4,
        size: 13,
        font: boldFont,
        color: rgb(0.08, 0.1, 0.15),
      });
      y -= 24;
    };

    const headerRow = sheet.rows[0] ?? [];
    const fontSize = colCount >= 8 ? 7.5 : colCount >= 6 ? 8.5 : 9.5;
    const rowHeight = fontSize * 2.2;

    const drawRowAt = (row: string[], isHeader: boolean, zebra: boolean) => {
      page.drawRectangle({
        x: margin,
        y: y - rowHeight + 4,
        width: tableWidth,
        height: rowHeight,
        color: isHeader
          ? rgb(0.09, 0.11, 0.15)
          : zebra
          ? rgb(0.96, 0.97, 0.98)
          : rgb(1, 1, 1),
        borderColor: rgb(0.84, 0.86, 0.9),
        borderWidth: 0.5,
      });

      let cursorX = margin;
      for (let c = 0; c < colCount; c++) {
        const w = normalizedColWidths[c];
        let txt = sanitizePdfWinAnsiText(row[c] ?? "");
        const font = isHeader ? boldFont : regularFont;
        const maxCellW = Math.max(12, w - 8);
        if (font.widthOfTextAtSize(txt, fontSize) > maxCellW) {
          while (
            txt.length > 1 &&
            font.widthOfTextAtSize(`${txt}...`, fontSize) > maxCellW
          ) {
            txt = txt.slice(0, -1);
          }
          txt = txt.length > 1 ? `${txt}...` : txt;
        }
        page.drawText(txt, {
          x: cursorX + 4,
          y: y - rowHeight * 0.45,
          size: fontSize,
          font,
          color: isHeader ? rgb(0.95, 0.82, 0.35) : rgb(0.14, 0.16, 0.2),
        });
        cursorX += w;
      }
      y -= rowHeight;
    };

    drawSheetHeader(false);

    for (let rIdx = 0; rIdx < sheet.rows.length; rIdx++) {
      if (y - rowHeight < margin + 18) {
        page = pdf.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
        drawSheetHeader(true);
        if (rIdx > 0 && headerRow.length > 0) {
          drawRowAt(headerRow, true, false);
        }
      }
      drawRowAt(sheet.rows[rIdx], rIdx === 0, rIdx % 2 === 1);
    }
  }

  const allPages = pdf.getPages();
  allPages.forEach((p, idx) => {
    const label = `Page ${idx + 1} of ${allPages.length}`;
    p.drawText(label, {
      x: pageWidth / 2 - regularFont.widthOfTextAtSize(label, 8) / 2,
      y: 18,
      size: 8,
      font: regularFont,
      color: rgb(0.45, 0.48, 0.52),
    });
  });

  return pdf.save();
}
