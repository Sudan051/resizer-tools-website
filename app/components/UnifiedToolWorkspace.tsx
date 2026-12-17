"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Copy as CopyIcon,
  Cpu,
  Download,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { encryptPDF } from "@pdfsmaller/pdf-encrypt-lite";
import { decryptPDF } from "@pdfsmaller/pdf-decrypt-lite";
import WebHardwareTools from "./WebHardwareTools";
import {
  ImageAssetMeta,
  ImageBeforeAfter,
  PdfBeforeAfter,
  TableDataPreview,
  TextContentPreview,
  formatBytes,
} from "./BeforeAfterPreview";
import {
  ExtractedPdfResult,
  buildCsvFromTableRows,
  extractPdfDocumentData,
  sanitizePdfWinAnsiText,
} from "../utils/pdfContentParser";
import {
  ParsedSpreadsheetResult,
  ParsedWordResult,
  buildDocxFromPdfPages,
  buildXlsxFromPages,
  createStoreZip,
  parseSpreadsheetFile,
  parseWordDocument,
  renderSpreadsheetToPdf,
  renderWordBlocksToPdf,
} from "../utils/officeFileParser";
import {
  renderCode128ToDataUrl,
  renderCode128ToSvg,
  renderQrToDataUrl,
  renderQrToSvg,
} from "../utils/clientBarcodeQr";
import { renderPdfPageToImage } from "../utils/pdfRasterizer";

export interface WorkspaceToolRef {
  id: string;
  title: string;
  subtitle?: string;
  isAppDownload?: boolean;
}

const TOOL_ID_ALIASES: Record<string, string> = {
  "img-comp": "img_comp",
  "compress-image": "img_comp",
  "img-res": "img_res",
  "image-resizer": "img_res",
  "crop-image": "crp_img",
  "jpg-png": "jpg_png",
  "jpg-to-png": "jpg_png",
  "png-jpg": "png_jpg",
  "png-to-jpg": "png_jpg",
  "webp-jpg": "webp_jpg",
  "webp-to-jpg": "webp_jpg",
  "webp-png": "webp_png",
  "webp-to-png": "webp_png",
  "img-pdf": "img_pdf",
  "image-to-pdf": "img_pdf",
  "img-conv": "img_conv",
  "image-converter": "img_conv",
  "prnt-sheet": "prnt_sheet",
  "print-photo-sheet": "prnt_sheet",
  "id-photo-camera": "id_cam",
  "mrg-pdf": "mrg_pdf",
  "merge-pdf": "mrg_pdf",
  "spl-pdf": "spl_pdf",
  "split-pdf": "spl_pdf",
  "red-pdf": "red_pdf",
  "pdf-reducer": "red_pdf",
  "pdf-word": "pdf_word",
  "pdf-to-word": "pdf_word",
  "pdf-excel": "pdf_excel",
  "pdf-to-excel": "pdf_excel",
  "word-pdf": "word_pdf",
  "word-to-pdf": "word_pdf",
  "excel-pdf": "excel_pdf",
  "excel-to-pdf": "excel_pdf",
  "pdf-to-text": "pdf_txt",
  "text-to-pdf": "txt_pdf",
  "pdf-imgs": "pdf_imgs",
  "pdf-images": "pdf_imgs",
  "mk-pdf": "mk_pdf",
  "pdf-maker": "mk_pdf",
  "del-pdf": "del_pdf",
  "delete-pdf-pages": "del_pdf",
  "ext-pdf": "ext_pdf",
  "extract-pdf-pages": "ext_pdf",
  "ord-pdf": "ord_pdf",
  "reorder-pdf-pages": "ord_pdf",
  "rot-pdf": "rot_pdf",
  "rotate-pdf-pages": "rot_pdf",
  "sgn-pdf": "sgn_pdf",
  "sign-pdf": "sgn_pdf",
  "wtrmk-pdf": "wtrmk_pdf",
  "pdf-watermark": "wtrmk_pdf",
  "prt-pdf": "prt_pdf",
  "protect-pdf": "prt_pdf",
  "unl-pdf": "unl_pdf",
  "unlock-pdf": "unl_pdf",
  "num-pdf": "num_pdf",
  "pdf-page-numbers": "num_pdf",
  "qr-gen": "qr_gen",
  "qr-code-generator": "qr_gen",
  "bar-gen": "bar_gen",
  "barcode-generator": "bar_gen",
  "pwd-gen": "pwd_gen",
  "password-generator": "pwd_gen",
  "sig-cr": "sig_cr",
  "signature-creator": "sig_cr",
  "inv-mk": "inv_mk",
  "invoice-maker": "inv_mk",
  "res-make": "res_make",
  "resume-builder": "res_make",
  "shot-gen": "shot_gen",
  "screenshot-generator": "shot_gen",
  "qr-scanner": "qr_scan",
  "doc-scan": "doc_scan",
  "document-scanner": "doc_scan",
  "nfc-tools": "nfc_tl",
};

const KNOWN_WEB_TOOL_IDS = new Set<string>([
  "img_comp",
  "img_res",
  "crp_img",
  "jpg_png",
  "png_jpg",
  "webp_jpg",
  "webp_png",
  "img_pdf",
  "img_conv",
  "prnt_sheet",
  "id_cam",
  "mrg_pdf",
  "spl_pdf",
  "red_pdf",
  "pdf_word",
  "pdf_excel",
  "word_pdf",
  "excel_pdf",
  "pdf_txt",
  "txt_pdf",
  "pdf_imgs",
  "mk_pdf",
  "del_pdf",
  "ext_pdf",
  "ord_pdf",
  "rot_pdf",
  "sgn_pdf",
  "wtrmk_pdf",
  "prt_pdf",
  "unl_pdf",
  "num_pdf",
  "qr_gen",
  "bar_gen",
  "pwd_gen",
  "sig_cr",
  "inv_mk",
  "res_make",
  "shot_gen",
  "qr_scan",
  "doc_scan",
  "nfc_tl",
]);

function normalizeToolId(rawId: string): string {
  return TOOL_ID_ALIASES[rawId] ?? rawId;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image file."));
    img.src = src;
  });
}

async function fileToImageMeta(file: File, url: string): Promise<ImageAssetMeta> {
  const img = await loadImageElement(url);
  const ext = file.name.split(".").pop()?.toUpperCase() || file.type.replace("image/", "").toUpperCase() || "IMG";
  return {
    url,
    sizeBytes: file.size,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    format: ext,
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Browser failed to encode canvas output."))),
      mime,
      quality
    );
  });
}

function parseHexToRgbNormalized(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [0.83, 0.69, 0.22];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function parsePageIndices(raw: string, maxPages: number): number[] {
  const indices: number[] = [];
  const parts = raw.split(/[\s,;]+/).filter(Boolean);
  for (const part of parts) {
    const range = part.match(/^(\d+)-(\d+)$/);
    if (range) {
      const start = Math.max(1, parseInt(range[1], 10));
      const end = Math.min(maxPages, parseInt(range[2], 10));
      if (start <= end) {
        for (let p = start; p <= end; p++) indices.push(p - 1);
      } else {
        for (let p = start; p >= end; p--) indices.push(p - 1);
      }
    } else if (/^\d+$/.test(part)) {
      const p = parseInt(part, 10);
      if (p >= 1 && p <= maxPages) indices.push(p - 1);
    }
  }
  return indices;
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

interface UnifiedToolWorkspaceProps {
  tool: WorkspaceToolRef;
}

export default function UnifiedToolWorkspace({ tool }: UnifiedToolWorkspaceProps) {
  const toolId = normalizeToolId(tool.id);

  // Track created ObjectURLs for leak-free cleanup
  const blobUrlsRef = useRef<string[]>([]);
  const trackBlobUrl = useCallback((blob: Blob): string => {
    const url = URL.createObjectURL(blob);
    blobUrlsRef.current.push(url);
    return url;
  }, []);

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Shared core upload / output / error state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Before / After visual & binary metadata states
  const [beforeImg, setBeforeImg] = useState<ImageAssetMeta | null>(null);
  const [afterImg, setAfterImg] = useState<ImageAssetMeta | null>(null);
  const [beforePdfUrl, setBeforePdfUrl] = useState<string | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState<number>(0);
  const [afterPdfUrl, setAfterPdfUrl] = useState<string | null>(null);
  const [afterPdfMeta, setAfterPdfMeta] = useState<string>("");
  const [afterPdfBytes, setAfterPdfBytes] = useState<number>(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadFilename, setDownloadFilename] = useState<string>("output");
  const [secondaryDownloadUrl, setSecondaryDownloadUrl] = useState<string | null>(null);
  const [secondaryFilename, setSecondaryFilename] = useState<string>("");

  // Image Compressor / Resizer / Cropper / Converter / Scanner
  const [imgQuality, setImgQuality] = useState<number>(75);
  const [compFormat, setCompFormat] = useState<"image/jpeg" | "image/webp">("image/jpeg");
  const [resizeWidth, setResizeWidth] = useState<number>(800);
  const [resizeHeight, setResizeHeight] = useState<number>(600);
  const [maintainAspect, setMaintainAspect] = useState<boolean>(true);
  const [cropAspect, setCropAspect] = useState<string>("1:1");
  const [targetImageFormat, setTargetImageFormat] = useState<string>("image/png");
  const [docContrast, setDocContrast] = useState<number>(150);
  const [docBrightness, setDocBrightness] = useState<number>(105);
  const [docGrayscale, setDocGrayscale] = useState<boolean>(true);
  const [photoSheetRows, setPhotoSheetRows] = useState<number>(3);
  const [photoSheetCols, setPhotoSheetCols] = useState<number>(4);
  const [imageThumbs, setImageThumbs] = useState<{ name: string; url: string; size: number }[]>([]);

  // PDF Tools
  const [splitStart, setSplitStart] = useState<number>(1);
  const [splitEnd, setSplitEnd] = useState<number>(1);
  const [pdfRotation, setPdfRotation] = useState<number>(90);
  const [watermarkText, setWatermarkText] = useState<string>("CONFIDENTIAL");
  const [watermarkColor, setWatermarkColor] = useState<string>("#D4AF37");
  const [deletePagesInput, setDeletePagesInput] = useState<string>("");
  const [extractPagesInput, setExtractPagesInput] = useState<string>("");
  const [reorderPagesInput, setReorderPagesInput] = useState<string>("");
  const [reduceMode, setReduceMode] = useState<"structure" | "raster">("structure");
  const [pdfPassword, setPdfPassword] = useState<string>("");
  const [unlockPassword, setUnlockPassword] = useState<string>("");
  const [targetPageImageIndex, setTargetPageImageIndex] = useState<number>(1);
  const [pdfImgFormat, setPdfImgFormat] = useState<"image/png" | "image/jpeg">("image/png");
  const [pdfImgScale, setPdfImgScale] = useState<number>(2);
  const [multiPageImagePreviews, setMultiPageImagePreviews] = useState<
    { page: number; url: string; width: number; height: number; size: number }[]
  >([]);

  // Merge queue summary
  const [mergeFileInfos, setMergeFileInfos] = useState<
    { name: string; pages: number; size: number }[]
  >([]);

  // Signature Creator & Sign PDF
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [sigColor, setSigColor] = useState<string>("#FFFFFF");
  const [sigPreviewUrl, setSigPreviewUrl] = useState<string | null>(null);
  const [signatureImageFile, setSignatureImageFile] = useState<File | null>(null);
  const [signPageNum, setSignPageNum] = useState<number>(1);
  const [signPosition, setSignPosition] = useState<"bottom-right" | "bottom-left" | "center">(
    "bottom-right"
  );

  // Parsed Office / PDF Extract results for live Preview before Download
  const [extractedPdf, setExtractedPdf] = useState<ExtractedPdfResult | null>(null);
  const [parsedWord, setParsedWord] = useState<ParsedWordResult | null>(null);
  const [parsedSheet, setParsedSheet] = useState<ParsedSpreadsheetResult | null>(null);
  const [activeSheetPreviewIdx, setActiveSheetPreviewIdx] = useState<number>(0);

  // Text / Markdown PDF makers
  const [textToPdfInput, setTextToPdfInput] = useState<string>(
    "Document Title\n\nPaste or type your notes, articles, or reports here to generate a cleanly paginated A4 PDF locally inside your browser."
  );
  const [pdfMakerText, setPdfMakerText] = useState<string>(
    "Project Proposal & Architecture Overview\n\nPrepared locally in your browser with zero server uploads.\n\n1. Executive Summary\nAll calculations and document formatting stay strictly on your device."
  );

  // QR, Barcode & Password Generators
  const [qrText, setQrText] = useState<string>("https://www.resizertools.com");
  const [qrFg, setQrFg] = useState<string>("#000000");
  const [barcodeText, setBarcodeText] = useState<string>("123456789012");

  const [pwdLength, setPwdLength] = useState<number>(16);
  const [pwdUpper, setPwdUpper] = useState<boolean>(true);
  const [pwdNumbers, setPwdNumbers] = useState<boolean>(true);
  const [pwdSymbols, setPwdSymbols] = useState<boolean>(true);
  const [generatedPwd, setGeneratedPwd] = useState<string>("");
  const [pwdCopied, setPwdCopied] = useState<boolean>(false);

  // Invoice Maker
  const [senderName, setSenderName] = useState("Your Company");
  const [senderEmail, setSenderEmail] = useState("billing@company.com");
  const [clientName, setClientName] = useState("Client Company");
  const [clientEmail, setClientEmail] = useState("info@client.com");
  const [invoiceNum, setInvoiceNum] = useState("INV-001");
  const [invoiceCurrency, setInvoiceCurrency] = useState("INR");
  const [invoiceItems, setInvoiceItems] = useState<
    { id: number; desc: string; qty: number; price: number }[]
  >([{ id: 1, desc: "Design & Consulting Service", qty: 1, price: 999 }]);
  const [invoiceTax, setInvoiceTax] = useState(18);

  // ATS Resume Builder
  const [resName, setResName] = useState("Saurabh Kumar Sharma");
  const [resRole, setResRole] = useState("Senior iOS & Full-Stack Engineer");
  const [resEmail, setResEmail] = useState("saurabh@example.com");
  const [resPhone, setResPhone] = useState("+91 9876543210");
  const [resLocation, setResLocation] = useState("Haridwar, India");
  const [resSummary, setResSummary] = useState(
    "Results-driven engineer building fast, privacy-first web utilities and mobile applications with clean architecture."
  );
  const [resSkills, setResSkills] = useState(
    "Swift, SwiftUI, React, Next.js, TypeScript, Canvas API, PDF-lib, Node.js"
  );
  const [resCompany, setResCompany] = useState("Resizer Tools Studio");
  const [resExpTitle, setResExpTitle] = useState("Lead Developer");
  const [resExpDates, setResExpDates] = useState("2022 - Present");
  const [resExpDesc, setResExpDesc] = useState(
    "Built 41 browser-native offline PDF, image, and developer utilities with client-side processing."
  );
  const [resDegree, setResDegree] = useState("Bachelor of Technology (Computer Science)");
  const [resSchool, setResSchool] = useState("Uttarakhand Technical University");
  const [resEduDates, setResEduDates] = useState("2018 - 2022");

  // Live SSR-safe SVG previews for QR & Code 128 Barcode (no setState inside useEffect)
  const qrPreview = useMemo(() => {
    if (toolId !== "qr_gen") return null;
    try {
      const payload = qrText || "https://www.resizertools.com";
      const svg = renderQrToSvg(payload, qrFg, "#FFFFFF");
      const svgDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      const byteLen = new TextEncoder().encode(payload).length;
      return { svgDataUri, byteLen, error: null as string | null };
    } catch (err) {
      return { svgDataUri: "", byteLen: 0, error: (err as Error).message };
    }
  }, [toolId, qrText, qrFg]);

  const barcodeSvgPreview = useMemo(() => {
    if (toolId !== "bar_gen") return null;
    const res = renderCode128ToSvg(barcodeText || "123456789012");
    const svgDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(res.svg)}`;
    return { ...res, svgDataUri };
  }, [toolId, barcodeText]);

  const resetOutputs = () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setAfterImg(null);
    setAfterPdfUrl(null);
    setAfterPdfMeta("");
    setAfterPdfBytes(0);
    setDownloadUrl(null);
    setSecondaryDownloadUrl(null);
    setExtractedPdf(null);
    setParsedWord(null);
    setParsedSheet(null);
    setMultiPageImagePreviews([]);
  };

  // Single file upload handler across Image / PDF / Word / Excel
  const handleSingleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    resetOutputs();
    setUploadFile(file);
    setBeforeImg(null);
    setBeforePdfUrl(null);
    setPdfPageCount(0);

    try {
      if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name)) {
        const url = trackBlobUrl(file);
        const meta = await fileToImageMeta(file, url);
        setBeforeImg(meta);
        setResizeWidth(meta.width || 800);
        setResizeHeight(meta.height || 600);
        return;
      }

      if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        const pdfUrl = trackBlobUrl(file);
        setBeforePdfUrl(pdfUrl);
        const bytes = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const count = pdfDoc.getPageCount();
        setPdfPageCount(count);
        setSplitStart(1);
        setSplitEnd(count);
        setTargetPageImageIndex(1);
        setSignPageNum(1);
        if (pdfDoc.isEncrypted && toolId !== "unl_pdf") {
          setNoticeMsg("Note: This PDF appears password-encrypted. Use Unlock PDF first if processing fails.");
        }
        return;
      }

      // Auto-parse Word or Excel files right on upload for instant Before Preview!
      if (toolId === "word_pdf") {
        setIsLoading(true);
        const parsed = await parseWordDocument(file);
        setParsedWord(parsed);
        if (!parsed.plainText.trim()) {
          setErrorMsg("No readable text blocks were found inside this file.");
        }
      } else if (toolId === "excel_pdf") {
        setIsLoading(true);
        const parsed = await parseSpreadsheetFile(file);
        setParsedSheet(parsed);
        setActiveSheetPreviewIdx(0);
        if (parsed.totalRows === 0) {
          setErrorMsg("No non-empty rows found in this spreadsheet.");
        }
      }
    } catch (err) {
      setErrorMsg((err as Error).message || "Could not inspect uploaded file.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleMultiFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    resetOutputs();
    setUploadFiles(files);

    if (toolId === "mrg_pdf") {
      const infos: { name: string; pages: number; size: number }[] = [];
      for (const f of files) {
        try {
          const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
          infos.push({ name: f.name, pages: doc.getPageCount(), size: f.size });
        } catch {
          infos.push({ name: f.name, pages: 0, size: f.size });
        }
      }
      setMergeFileInfos(infos);
    } else if (toolId === "img_pdf") {
      setImageThumbs(files.map((f) => ({ name: f.name, url: trackBlobUrl(f), size: f.size })));
    }
  };

  // ==================== IMAGE PROCESSING HANDLERS ====================

  const runImageTransform = async (
    targetWidth: number,
    targetHeight: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    mime: string,
    quality?: number,
    filter?: string,
    fillWhiteForAlpha = false,
    outFilename = "output.png"
  ) => {
    if (!uploadFile || !beforeImg) return;
    setIsLoading(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const img = await loadImageElement(beforeImg.url);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(targetWidth));
      canvas.height = Math.max(1, Math.round(targetHeight));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");

      if (fillWhiteForAlpha || mime === "image/jpeg") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      if (filter) ctx.filter = filter;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      const blob = await canvasToBlob(canvas, mime, quality);
      const url = trackBlobUrl(blob);
      const fmtLabel = mime.replace("image/", "").toUpperCase();
      setAfterImg({
        url,
        sizeBytes: blob.size,
        width: canvas.width,
        height: canvas.height,
        format: fmtLabel,
      });
      setDownloadUrl(url);
      setDownloadFilename(outFilename);
      return { blob, url, width: canvas.width, height: canvas.height };
    } catch (err) {
      setErrorMsg((err as Error).message);
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompressImage = async () => {
    if (!uploadFile || !beforeImg) return;
    const ext = compFormat === "image/webp" ? "webp" : "jpg";
    const baseName = uploadFile.name.replace(/\.[^.]+$/, "");
    const res = await runImageTransform(
      beforeImg.width,
      beforeImg.height,
      0,
      0,
      beforeImg.width,
      beforeImg.height,
      compFormat,
      imgQuality / 100,
      undefined,
      compFormat === "image/jpeg",
      `compressed_${baseName}.${ext}`
    );
    if (res && res.blob.size >= beforeImg.sizeBytes) {
      setNoticeMsg(
        `At ${imgQuality}% quality, ${ext.toUpperCase()} is ${formatBytes(res.blob.size)} vs original ${formatBytes(beforeImg.sizeBytes)}. Lower the quality slider or switch codec to WebP for smaller output.`
      );
    }
  };

  const handleResizeImage = async () => {
    if (!uploadFile || !beforeImg) return;
    const mime = uploadFile.type === "image/png" ? "image/png" : uploadFile.type === "image/webp" ? "image/webp" : "image/jpeg";
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    const baseName = uploadFile.name.replace(/\.[^.]+$/, "");
    await runImageTransform(
      Math.max(1, resizeWidth),
      Math.max(1, resizeHeight),
      0,
      0,
      beforeImg.width,
      beforeImg.height,
      mime,
      0.92,
      undefined,
      mime === "image/jpeg",
      `resized_${Math.round(resizeWidth)}x${Math.round(resizeHeight)}_${baseName}.${ext}`
    );
  };

  const handleCropImage = async () => {
    if (!uploadFile || !beforeImg) return;
    const iw = beforeImg.width;
    const ih = beforeImg.height;
    let cw = iw;
    let ch = ih;

    if (cropAspect === "free") {
      // Gentle 10% uniform margin trim when free crop is selected
      cw = Math.max(1, Math.round(iw * 0.85));
      ch = Math.max(1, Math.round(ih * 0.85));
    } else {
      const [aw, ah] = cropAspect.split(":").map(Number);
      const targetRatio = aw / ah;
      if (iw / ih > targetRatio) {
        cw = Math.round(ih * targetRatio);
        ch = ih;
      } else {
        cw = iw;
        ch = Math.round(iw / targetRatio);
      }
    }

    const sx = Math.round((iw - cw) / 2);
    const sy = Math.round((ih - ch) / 2);
    const mime = uploadFile.type === "image/png" ? "image/png" : "image/jpeg";
    const ext = mime === "image/png" ? "png" : "jpg";
    const baseName = uploadFile.name.replace(/\.[^.]+$/, "");

    await runImageTransform(
      cw,
      ch,
      sx,
      sy,
      cw,
      ch,
      mime,
      0.94,
      undefined,
      mime === "image/jpeg",
      `cropped_${baseName}.${ext}`
    );
  };

  const handleConvertFormat = async (explicitMime?: string) => {
    if (!uploadFile || !beforeImg) return;
    const mime = explicitMime ?? targetImageFormat;
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    const baseName = uploadFile.name.replace(/\.[^.]+$/, "");
    await runImageTransform(
      beforeImg.width,
      beforeImg.height,
      0,
      0,
      beforeImg.width,
      beforeImg.height,
      mime,
      0.93,
      undefined,
      mime === "image/jpeg",
      `${baseName}.${ext}`
    );
  };

  const handleDocumentScan = async () => {
    if (!uploadFile || !beforeImg) return;
    const baseName = uploadFile.name.replace(/\.[^.]+$/, "");
    const filter = `contrast(${docContrast}%) brightness(${docBrightness}%)${
      docGrayscale ? " grayscale(100%)" : ""
    }`;
    const res = await runImageTransform(
      beforeImg.width,
      beforeImg.height,
      0,
      0,
      beforeImg.width,
      beforeImg.height,
      "image/jpeg",
      0.92,
      filter,
      true,
      `scanned_${baseName}.jpg`
    );
    if (res) {
      // Also create a ready-to-download single-page scanned PDF!
      const pdf = await PDFDocument.create();
      const embedded = await pdf.embedJpg(await res.blob.arrayBuffer());
      const page = pdf.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
      const pdfBytes = await pdf.save();
      const pdfUrl = trackBlobUrl(new Blob([pdfBytes as BlobPart], { type: "application/pdf" }));
      setSecondaryDownloadUrl(pdfUrl);
      setSecondaryFilename(`scanned_${baseName}.pdf`);
    }
  };

  const handleGeneratePhotoSheet = async () => {
    if (!uploadFile || !beforeImg) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const img = await loadImageElement(beforeImg.url);
      const canvas = document.createElement("canvas");
      const sheetW = 1200;
      const sheetH = 1600;
      canvas.width = sheetW;
      canvas.height = sheetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, sheetW, sheetH);

      const cols = Math.max(1, Math.min(8, photoSheetCols));
      const rows = Math.max(1, Math.min(8, photoSheetRows));
      const margin = 36;
      const spacing = 16;
      const cellW = (sheetW - margin * 2 - spacing * (cols - 1)) / cols;
      const cellH = (sheetH - margin * 2 - spacing * (rows - 1)) / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = margin + c * (cellW + spacing);
          const y = margin + r * (cellH + spacing);

          // Fit image cleanly centered (cover-style aspect preservation within passport slot)
          const imgRatio = img.width / img.height;
          const cellRatio = cellW / cellH;
          const drawW = cellW;
          const drawH = cellH;
          let sx = 0;
          let sy = 0;
          let sw = img.width;
          let sh = img.height;

          if (imgRatio > cellRatio) {
            sw = img.height * cellRatio;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width / cellRatio;
            sy = (img.height - sh) * 0.25;
          }

          ctx.drawImage(img, sx, sy, sw, sh, x, y, drawW, drawH);
          ctx.strokeStyle = "#CBD5E1";
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, drawW, drawH);
        }
      }

      const jpgBlob = await canvasToBlob(canvas, "image/jpeg", 0.94);
      const jpgUrl = trackBlobUrl(jpgBlob);

      setAfterImg({
        url: jpgUrl,
        sizeBytes: jpgBlob.size,
        width: sheetW,
        height: sheetH,
        format: `JPG (${rows}×${cols} = ${rows * cols} photos)`,
      });
      setDownloadUrl(jpgUrl);
      setDownloadFilename(`photo_sheet_${rows}x${cols}.jpg`);

      // Printable A4 PDF version
      const pdf = await PDFDocument.create();
      const embedded = await pdf.embedJpg(await jpgBlob.arrayBuffer());
      const page = pdf.addPage([595.28, 841.89]);
      page.drawImage(embedded, { x: 18, y: 24, width: 559, height: 745 });
      const pdfBytes = await pdf.save();
      const pdfUrl = trackBlobUrl(new Blob([pdfBytes as BlobPart], { type: "application/pdf" }));
      setSecondaryDownloadUrl(pdfUrl);
      setSecondaryFilename(`photo_sheet_${rows}x${cols}.pdf`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  // ==================== DOCUMENT / PDF EXTRACTION CONVERTERS ====================

  const setOutputPdfPreview = async (
    bytes: Uint8Array,
    filename: string,
    summaryLabel: string
  ) => {
    const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
    const url = trackBlobUrl(blob);
    let pagesLabel = summaryLabel;
    try {
      const checkDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      pagesLabel = `${checkDoc.getPageCount()} pages • ${formatBytes(blob.size)} • ${summaryLabel}`;
    } catch {
      pagesLabel = `${formatBytes(blob.size)} • ${summaryLabel}`;
    }
    setAfterPdfBytes(blob.size);
    setAfterPdfUrl(url);
    setAfterPdfMeta(pagesLabel);
    setDownloadUrl(url);
    setDownloadFilename(filename);
  };

  const handlePdfExtractPipeline = async (mode: "excel" | "word" | "text") => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const bytes = await uploadFile.arrayBuffer();
      const result = await extractPdfDocumentData(bytes);
      setExtractedPdf(result);

      if (result.warnings.length > 0) {
        setNoticeMsg(result.warnings.join(" "));
      }
      if (!result.hasText) {
        return;
      }

      const base = uploadFile.name.replace(/\.pdf$/i, "");

      if (mode === "excel") {
        const xlsxBytes = buildXlsxFromPages(result.pages, result.unifiedTableRows);
        const xlsxBlob = new Blob([xlsxBytes as BlobPart], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        const xlsxUrl = trackBlobUrl(xlsxBlob);
        setDownloadUrl(xlsxUrl);
        setDownloadFilename(`${base}.xlsx`);

        const csvString = buildCsvFromTableRows(result.unifiedTableRows);
        const csvBlob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
        const csvUrl = trackBlobUrl(csvBlob);
        setSecondaryDownloadUrl(csvUrl);
        setSecondaryFilename(`${base}.csv`);
      } else if (mode === "word") {
        const docxBytes = buildDocxFromPdfPages(base, result.pages);
        const docxBlob = new Blob([docxBytes as BlobPart], {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        });
        const docxUrl = trackBlobUrl(docxBlob);
        setDownloadUrl(docxUrl);
        setDownloadFilename(`${base}.docx`);
      } else {
        const txtBlob = new Blob([result.fullPlainText], { type: "text/plain;charset=utf-8;" });
        const txtUrl = trackBlobUrl(txtBlob);
        setDownloadUrl(txtUrl);
        setDownloadFilename(`${base}.txt`);
      }
    } catch (err) {
      setErrorMsg((err as Error).message || "Failed to read PDF structure.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleWordToPdf = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const parsed = parsedWord ?? (await parseWordDocument(uploadFile));
      setParsedWord(parsed);
      if (parsed.blocks.length === 0) {
        throw new Error("No extractable paragraphs or tables found in this document.");
      }
      const pdfBytes = await renderWordBlocksToPdf(uploadFile.name, parsed.blocks);
      const base = uploadFile.name.replace(/\.[^.]+$/, "");
      await setOutputPdfPreview(pdfBytes, `${base}.pdf`, `Converted from ${parsed.formatLabel}`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExcelToPdf = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const parsed = parsedSheet ?? (await parseSpreadsheetFile(uploadFile));
      setParsedSheet(parsed);
      if (parsed.totalRows === 0) {
        throw new Error("No data rows found in this spreadsheet.");
      }
      const pdfBytes = await renderSpreadsheetToPdf(uploadFile.name, parsed.sheets);
      const base = uploadFile.name.replace(/\.[^.]+$/, "");
      await setOutputPdfPreview(
        pdfBytes,
        `${base}.pdf`,
        `${parsed.totalRows} rows rendered (${parsed.formatLabel})`
      );
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePdfToImage = async (exportAll = false) => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    setMultiPageImagePreviews([]);
    try {
      const bytes = await uploadFile.arrayBuffer();
      const base = uploadFile.name.replace(/\.pdf$/i, "");
      const ext = pdfImgFormat === "image/png" ? "png" : "jpg";

      if (!exportAll || pdfPageCount <= 1) {
        const res = await renderPdfPageToImage(bytes, targetPageImageIndex, {
          format: pdfImgFormat,
          scale: pdfImgScale,
        });
        if (res.warnings.length > 0) setNoticeMsg(res.warnings.join(" "));
        setAfterImg({
          url: res.dataUrl,
          sizeBytes: res.blob.size,
          width: res.widthPx,
          height: res.heightPx,
          format: ext.toUpperCase(),
        });
        setDownloadUrl(res.dataUrl);
        setDownloadFilename(`${base}_page_${res.pageIndex}.${ext}`);
      } else {
        const zipFiles: { name: string; data: Uint8Array }[] = [];
        const previews: { page: number; url: string; width: number; height: number; size: number }[] = [];
        const maxBatch = Math.min(pdfPageCount, 30);
        if (pdfPageCount > 30) {
          setNoticeMsg("Batch ZIP export rendered the first 30 pages cleanly to preserve browser memory.");
        }

        for (let p = 1; p <= maxBatch; p++) {
          const res = await renderPdfPageToImage(bytes, p, {
            format: pdfImgFormat,
            scale: Math.min(pdfImgScale, 2),
          });
          previews.push({
            page: p,
            url: res.dataUrl,
            width: res.widthPx,
            height: res.heightPx,
            size: res.blob.size,
          });
          zipFiles.push({
            name: `${base}_page_${String(p).padStart(2, "0")}.${ext}`,
            data: new Uint8Array(await res.blob.arrayBuffer()),
          });
        }
        setMultiPageImagePreviews(previews);
        if (previews[0]) {
          setAfterImg({
            url: previews[0].url,
            sizeBytes: previews[0].size,
            width: previews[0].width,
            height: previews[0].height,
            format: `${ext.toUpperCase()} (${previews.length} pages)`,
          });
        }
        const zipBytes = createStoreZip(zipFiles);
        const zipBlob = new Blob([zipBytes as BlobPart], { type: "application/zip" });
        const zipUrl = trackBlobUrl(zipBlob);
        setDownloadUrl(zipUrl);
        setDownloadFilename(`${base}_images.zip`);
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  // ==================== CORE PDF UTILITIES ====================

  const handleImageToPdf = async () => {
    if (uploadFiles.length === 0) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const pdf = await PDFDocument.create();
      for (const file of uploadFiles) {
        const bytes = await file.arrayBuffer();
        let image;
        if (file.type === "image/png" || /\.png$/i.test(file.name)) {
          image = await pdf.embedPng(bytes);
        } else if (file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name)) {
          image = await pdf.embedJpg(bytes);
        } else {
          // Safely convert WebP / BMP / GIF via offscreen canvas to PNG
          const imgUrl = trackBlobUrl(file);
          const imgEl = await loadImageElement(imgUrl);
          const canvas = document.createElement("canvas");
          canvas.width = imgEl.naturalWidth || imgEl.width;
          canvas.height = imgEl.naturalHeight || imgEl.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas context failed.");
          ctx.drawImage(imgEl, 0, 0);
          const pngBlob = await canvasToBlob(canvas, "image/png");
          image = await pdf.embedPng(await pngBlob.arrayBuffer());
        }
        const page = pdf.addPage([image.width, image.height]);
        page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
      }
      const pdfBytes = await pdf.save();
      await setOutputPdfPreview(pdfBytes, "images_compiled.pdf", `${uploadFiles.length} images combined`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMergePdfs = async () => {
    if (uploadFiles.length === 0) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const merged = await PDFDocument.create();
      for (const file of uploadFiles) {
        const doc = await PDFDocument.load(await file.arrayBuffer());
        const copied = await merged.copyPages(doc, doc.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const pdfBytes = await merged.save();
      await setOutputPdfPreview(pdfBytes, "merged_document.pdf", `${uploadFiles.length} PDFs merged`);
    } catch (err) {
      setErrorMsg((err as Error).message || "Failed to merge one of the PDFs.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSplitPdf = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const src = await PDFDocument.load(await uploadFile.arrayBuffer());
      const s = Math.max(1, Math.min(splitStart, src.getPageCount()));
      const e = Math.max(s, Math.min(splitEnd, src.getPageCount()));
      const out = await PDFDocument.create();
      const range = Array.from({ length: e - s + 1 }, (_, i) => s - 1 + i);
      const copied = await out.copyPages(src, range);
      copied.forEach((p) => out.addPage(p));
      const base = uploadFile.name.replace(/\.pdf$/i, "");
      await setOutputPdfPreview(await out.save(), `split_${s}-${e}_${base}.pdf`, `Pages ${s}-${e}`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeletePages = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const src = await PDFDocument.load(await uploadFile.arrayBuffer());
      const total = src.getPageCount();
      const removeSet = new Set(parsePageIndices(deletePagesInput, total));
      if (removeSet.size === 0) throw new Error("Enter valid page numbers (e.g. 2, 4-5) to delete.");
      const keep = Array.from({ length: total }, (_, i) => i).filter((i) => !removeSet.has(i));
      if (keep.length === 0) throw new Error("Cannot delete all pages from a PDF.");
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, keep);
      copied.forEach((p) => out.addPage(p));
      await setOutputPdfPreview(await out.save(), `trimmed_${uploadFile.name}`, `Removed ${removeSet.size} page(s)`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExtractPages = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const src = await PDFDocument.load(await uploadFile.arrayBuffer());
      const total = src.getPageCount();
      const pick = parsePageIndices(extractPagesInput, total);
      if (pick.length === 0) throw new Error("Enter valid page numbers (e.g. 1, 3-5) to extract.");
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, pick);
      copied.forEach((p) => out.addPage(p));
      await setOutputPdfPreview(await out.save(), `extracted_${uploadFile.name}`, `Extracted ${pick.length} page(s)`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReorderPages = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const src = await PDFDocument.load(await uploadFile.arrayBuffer());
      const total = src.getPageCount();
      const order = parsePageIndices(reorderPagesInput, total);
      if (order.length === 0) throw new Error("Enter valid page order (e.g. 3, 1, 2).");
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, order);
      copied.forEach((p) => out.addPage(p));
      await setOutputPdfPreview(await out.save(), `reordered_${uploadFile.name}`, `Order: ${order.map((i) => i + 1).join(", ")}`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRotatePdf = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const doc = await PDFDocument.load(await uploadFile.arrayBuffer());
      doc.getPages().forEach((page) => {
        const cur = page.getRotation().angle;
        page.setRotation(degrees((cur + pdfRotation) % 360));
      });
      await setOutputPdfPreview(await doc.save(), `rotated_${pdfRotation}_${uploadFile.name}`, `Rotated +${pdfRotation}°`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddPageNumbers = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const doc = await PDFDocument.load(await uploadFile.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      pages.forEach((page, i) => {
        const { width } = page.getSize();
        const label = `${i + 1} / ${pages.length}`;
        const textW = font.widthOfTextAtSize(label, 10);
        page.drawText(label, {
          x: width / 2 - textW / 2,
          y: 22,
          size: 10,
          font,
          color: rgb(0.32, 0.34, 0.38),
        });
      });
      await setOutputPdfPreview(await doc.save(), `numbered_${uploadFile.name}`, "Page numbers stamped");
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddWatermark = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const doc = await PDFDocument.load(await uploadFile.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const [r, g, b] = parseHexToRgbNormalized(watermarkColor);
      const safeText = sanitizePdfWinAnsiText(watermarkText || "CONFIDENTIAL");
      doc.getPages().forEach((page) => {
        const { width, height } = page.getSize();
        const size = Math.min(48, Math.max(24, width / 11));
        const textW = font.widthOfTextAtSize(safeText, size);
        page.drawText(safeText, {
          x: Math.max(30, width / 2 - textW * 0.35),
          y: height / 2 - 20,
          size,
          font,
          color: rgb(r, g, b),
          rotate: degrees(45),
          opacity: 0.28,
        });
      });
      await setOutputPdfPreview(await doc.save(), `watermarked_${uploadFile.name}`, "Watermark stamped");
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReducePdf = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const rawBytes = await uploadFile.arrayBuffer();
      let outputBytes: Uint8Array;

      if (reduceMode === "raster") {
        const srcDoc = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
        if (srcDoc.isEncrypted) throw new Error("Unlock encrypted PDF before compressing.");
        const outDoc = await PDFDocument.create();
        const count = Math.min(srcDoc.getPageCount(), 25);
        if (srcDoc.getPageCount() > 25) {
          setNoticeMsg("Image-recompression capped at 25 pages in browser; extra pages preserved structurally or split first.");
        }
        for (let p = 1; p <= count; p++) {
          const rendered = await renderPdfPageToImage(rawBytes, p, {
            format: "image/jpeg",
            scale: 1.35,
            quality: 0.7,
          });
          const jpg = await outDoc.embedJpg(await rendered.blob.arrayBuffer());
          const srcSize = srcDoc.getPage(p - 1).getSize();
          const newPage = outDoc.addPage([srcSize.width, srcSize.height]);
          newPage.drawImage(jpg, { x: 0, y: 0, width: srcSize.width, height: srcSize.height });
        }
        outputBytes = await outDoc.save({ useObjectStreams: true });
      } else {
        const doc = await PDFDocument.load(rawBytes);
        doc.setTitle("");
        doc.setSubject("");
        doc.setKeywords([]);
        doc.setProducer("Resizer Tools");
        doc.setCreator("Resizer Tools");
        outputBytes = await doc.save({ useObjectStreams: true });
      }

      const pct = ((outputBytes.length - uploadFile.size) / uploadFile.size) * 100;
      if (pct >= 0 && reduceMode === "structure") {
        setNoticeMsg(
          `This PDF's streams are already compact (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%). Switch to "High-Compression Image Re-encode" below to shrink scanned or photo-heavy PDFs by up to 80%.`
        );
      }
      await setOutputPdfPreview(
        outputBytes,
        `compressed_${uploadFile.name}`,
        pct < 0 ? `${Math.abs(pct).toFixed(1)}% smaller` : "Stream optimized"
      );
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleProtectPdf = async () => {
    if (!uploadFile || !pdfPassword) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const inputBytes = new Uint8Array(await uploadFile.arrayBuffer());
      const encrypted = await encryptPDF(inputBytes, pdfPassword, pdfPassword);
      await setOutputPdfPreview(
        encrypted,
        `protected_${uploadFile.name}`,
        "RC4-128 Password Protected"
      );
    } catch (err) {
      setErrorMsg((err as Error).message || "Failed to encrypt PDF.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnlockPdf = async () => {
    if (!uploadFile || !unlockPassword) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const inputBytes = new Uint8Array(await uploadFile.arrayBuffer());
      const decrypted = await decryptPDF(inputBytes, unlockPassword);
      await setOutputPdfPreview(decrypted, `unlocked_${uploadFile.name}`, "Decrypted (Password Stripped)");
    } catch (err) {
      setErrorMsg((err as Error).message || "Incorrect password or unsupported AES-256 PDF cipher.");
    } finally {
      setIsLoading(false);
    }
  };

  // ==================== SIGNATURE & PDF FORM CREATORS ====================

  const getCanvasPoint = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDrawing = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (signatureImageFile) setSignatureImageFile(null);
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.strokeStyle = toolId === "sgn_pdf" && sigColor === "#FFFFFF" ? "#000000" : sigColor;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const drawStroke = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!isDrawing) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const dataUrl = canvas.toDataURL("image/png");
      setSigPreviewUrl(dataUrl);
      if (toolId === "sig_cr") {
        setDownloadUrl(dataUrl);
        setDownloadFilename("signature_transparent.png");
      }
    }
  };

  const clearSignatureCanvas = () => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSigPreviewUrl(null);
    setSignatureImageFile(null);
    if (toolId === "sig_cr") setDownloadUrl(null);
  };

  const handleSignPdf = async () => {
    if (!uploadFile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const doc = await PDFDocument.load(await uploadFile.arrayBuffer());
      let sigBytes: ArrayBuffer;

      if (signatureImageFile) {
        const raw = await signatureImageFile.arrayBuffer();
        if (/\.png$/i.test(signatureImageFile.name) || signatureImageFile.type === "image/png") {
          sigBytes = raw;
        } else {
          const url = trackBlobUrl(signatureImageFile);
          const img = await loadImageElement(url);
          const c = document.createElement("canvas");
          c.width = img.naturalWidth || img.width;
          c.height = img.naturalHeight || img.height;
          c.getContext("2d")?.drawImage(img, 0, 0);
          sigBytes = await (await canvasToBlob(c, "image/png")).arrayBuffer();
        }
      } else if (sigPreviewUrl) {
        const res = await fetch(sigPreviewUrl);
        sigBytes = await res.arrayBuffer();
      } else {
        throw new Error("Please draw your signature or upload a PNG/JPG signature image first.");
      }

      const sigImg = await doc.embedPng(sigBytes);
      const idx = Math.max(0, Math.min(signPageNum - 1, doc.getPageCount() - 1));
      const page = doc.getPage(idx);
      const { width, height } = page.getSize();
      const targetW = 140;
      const targetH = Math.max(28, (sigImg.height / sigImg.width) * targetW);

      let x = width - targetW - 42;
      let y = 42;
      if (signPosition === "bottom-left") {
        x = 42;
        y = 42;
      } else if (signPosition === "center") {
        x = (width - targetW) / 2;
        y = (height - targetH) / 2;
      }

      page.drawImage(sigImg, { x, y, width: targetW, height: targetH });
      await setOutputPdfPreview(await doc.save(), `signed_${uploadFile.name}`, `Signed on Page ${idx + 1}`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompileTextOrCustomPdf = async (sourceText: string, filename: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const pdfBytes = await renderWordBlocksToPdf(filename.replace(/\.pdf$/, ""), [
        { type: "paragraph", text: sourceText || "Empty Document" },
      ]);
      await setOutputPdfPreview(pdfBytes, filename, "Formatted Vector A4 PDF");
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompileInvoice = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const pdf = await PDFDocument.create();
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
      const page = pdf.addPage([595.28, 841.89]);

      page.drawText("INVOICE", { x: 48, y: 780, size: 26, font: bold, color: rgb(0.1, 0.12, 0.16) });
      page.drawText(sanitizePdfWinAnsiText(`# ${invoiceNum}`), { x: 48, y: 756, size: 11, font: bold, color: rgb(0.55, 0.42, 0.08) });

      page.drawText("FROM", { x: 48, y: 716, size: 9, font: bold, color: rgb(0.45, 0.48, 0.52) });
      page.drawText(sanitizePdfWinAnsiText(senderName), { x: 48, y: 700, size: 11, font: bold });
      page.drawText(sanitizePdfWinAnsiText(senderEmail), { x: 48, y: 685, size: 10, font });

      page.drawText("BILL TO", { x: 340, y: 716, size: 9, font: bold, color: rgb(0.45, 0.48, 0.52) });
      page.drawText(sanitizePdfWinAnsiText(clientName), { x: 340, y: 700, size: 11, font: bold });
      page.drawText(sanitizePdfWinAnsiText(clientEmail), { x: 340, y: 685, size: 10, font });

      let y = 635;
      page.drawRectangle({ x: 48, y: y - 6, width: 499, height: 22, color: rgb(0.1, 0.12, 0.16) });
      page.drawText("Description", { x: 56, y, size: 10, font: bold, color: rgb(0.95, 0.82, 0.35) });
      page.drawText("Qty", { x: 340, y, size: 10, font: bold, color: rgb(0.95, 0.82, 0.35) });
      page.drawText("Unit Price", { x: 395, y, size: 10, font: bold, color: rgb(0.95, 0.82, 0.35) });
      page.drawText("Total", { x: 475, y, size: 10, font: bold, color: rgb(0.95, 0.82, 0.35) });
      y -= 26;

      let subtotal = 0;
      for (const item of invoiceItems) {
        const lineTotal = item.qty * item.price;
        subtotal += lineTotal;
        page.drawText(sanitizePdfWinAnsiText(item.desc.slice(0, 46)), { x: 56, y, size: 10, font });
        page.drawText(String(item.qty), { x: 340, y, size: 10, font });
        page.drawText(`${invoiceCurrency} ${item.price.toFixed(2)}`, { x: 395, y, size: 10, font });
        page.drawText(`${invoiceCurrency} ${lineTotal.toFixed(2)}`, { x: 475, y, size: 10, font });
        page.drawLine({ start: { x: 48, y: y - 8 }, end: { x: 547, y: y - 8 }, thickness: 0.5, color: rgb(0.88, 0.9, 0.92) });
        y -= 22;
      }

      const taxAmt = subtotal * (invoiceTax / 100);
      const grandTotal = subtotal + taxAmt;
      y -= 14;
      page.drawText(`Subtotal: ${invoiceCurrency} ${subtotal.toFixed(2)}`, { x: 380, y, size: 10, font });
      y -= 18;
      page.drawText(`Tax (${invoiceTax}%): ${invoiceCurrency} ${taxAmt.toFixed(2)}`, { x: 380, y, size: 10, font });
      y -= 22;
      page.drawText(`Total: ${invoiceCurrency} ${grandTotal.toFixed(2)}`, { x: 380, y, size: 13, font: bold, color: rgb(0.1, 0.12, 0.16) });

      await setOutputPdfPreview(await pdf.save(), `${invoiceNum || "invoice"}.pdf`, `${invoiceItems.length} line item(s)`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompileResume = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const blocks = [
        { type: "heading" as const, level: 1 as const, text: resName },
        { type: "paragraph" as const, text: `${resRole}  |  ${resEmail}  |  ${resPhone}  |  ${resLocation}` },
        { type: "heading" as const, level: 2 as const, text: "Professional Summary" },
        { type: "paragraph" as const, text: resSummary },
        { type: "heading" as const, level: 2 as const, text: "Work Experience" },
        { type: "paragraph" as const, text: `${resExpTitle} - ${resCompany} (${resExpDates})\n${resExpDesc}` },
        { type: "heading" as const, level: 2 as const, text: "Education" },
        { type: "paragraph" as const, text: `${resDegree} - ${resSchool} (${resEduDates})` },
        { type: "heading" as const, level: 2 as const, text: "Technical Skills" },
        { type: "paragraph" as const, text: resSkills },
      ];
      const pdfBytes = await renderWordBlocksToPdf(resName || "Resume", blocks);
      await setOutputPdfPreview(pdfBytes, `${(resName || "resume").replace(/\s+/g, "_")}_ATS_Resume.pdf`, "ATS Compliant A4 PDF");
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGeneratePassword = () => {
    let chars = "abcdefghijklmnopqrstuvwxyz";
    if (pwdUpper) chars += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (pwdNumbers) chars += "0123456789";
    if (pwdSymbols) chars += "!@#$%^&*()_+-=[]{}|;:,.<>?";

    const arr = new Uint32Array(pwdLength);
    window.crypto.getRandomValues(arr);
    let result = "";
    for (let i = 0; i < pwdLength; i++) {
      result += chars[arr[i] % chars.length];
    }
    setGeneratedPwd(result);
    setPwdCopied(false);
  };

  // Fallback for app-only tools (none currently)
  if (tool.isAppDownload || !KNOWN_WEB_TOOL_IDS.has(toolId)) {
    return (
      <div className="text-center py-6 space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-brand-gold/10 border border-brand-gold/25 flex items-center justify-center mx-auto text-brand-gold">
          <Smartphone className="w-8 h-8" />
        </div>
        <div className="space-y-2 max-w-md mx-auto">
          <h4 className="text-base font-bold text-white">Download Official Mobile Companion App</h4>
          <p className="text-xs text-brand-muted font-light leading-relaxed">
            Carry all 41 privacy-first PDF, image, QR, and NFC tools natively on iOS and Android.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row justify-center items-center gap-4 pt-2">
          <a href="https://apps.apple.com/us/app/resizer-tools-pdf-image-qr/id6785073828" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-2xl px-5 py-3 hover:border-brand-gold/40 w-full sm:w-48 text-left">
            <Smartphone className="w-6 h-6 text-brand-gold" />
            <div>
              <p className="text-[9px] text-brand-muted font-mono uppercase leading-none">Download for</p>
              <p className="text-xs font-bold text-white">iOS App Store</p>
            </div>
          </a>
          <a href="https://play.google.com/store/apps/details?id=com.resizertools.app" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-white/5 border border-emerald-500/30 rounded-2xl px-5 py-3 hover:border-emerald-400 w-full sm:w-48 text-left">
            <Cpu className="w-6 h-6 text-emerald-400" />
            <div>
              <p className="text-[9px] text-brand-muted font-mono uppercase leading-none">Get it on</p>
              <p className="text-xs font-bold text-white">Google Play Store</p>
            </div>
          </a>
        </div>
      </div>
    );
  }

  // Reusable download CTA bar
  const renderDownloadButtons = (primaryLabel: string, secondaryLabel?: string) => {
    if (!downloadUrl) return null;
    return (
      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        <a
          href={downloadUrl}
          onClick={(e) => {
            e.preventDefault();
            triggerDownload(downloadUrl, downloadFilename);
          }}
          download={downloadFilename}
          className="flex-1 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-3 px-4 rounded-xl text-center shadow-premium-gold hover:brightness-105 transition-all cursor-pointer"
        >
          <Download className="w-4 h-4" /> {primaryLabel}
        </a>
        {secondaryDownloadUrl && secondaryLabel && (
          <a
            href={secondaryDownloadUrl}
            onClick={(e) => {
              e.preventDefault();
              triggerDownload(secondaryDownloadUrl, secondaryFilename);
            }}
            download={secondaryFilename}
            className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs py-3 px-4 rounded-xl text-center cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-brand-gold" /> {secondaryLabel}
          </a>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 text-left">
      {/* Status / Warning Banners */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-300 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}
      {noticeMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {/* 1. CAMERA / QR SCANNER / WEB NFC */}
      {(toolId === "id_cam" || toolId === "qr_scan" || toolId === "nfc_tl") && (
        <WebHardwareTools toolId={toolId} />
      )}

      {/* 2. APP STORE SCREENSHOT STUDIO LAUNCHER */}
      {toolId === "shot_gen" && (
        <div className="p-6 rounded-2xl bg-brand-gold/10 border border-brand-gold/30 text-center space-y-3">
          <h4 className="text-base font-bold text-white">App Store &amp; Play Store Screenshot Studio</h4>
          <p className="text-xs text-brand-muted font-light leading-relaxed max-w-lg mx-auto">
            Design pixel-perfect Apple App Store (6.7&quot;, 6.5&quot;, 5.5&quot;, iPad 13&quot;) and Google Play Store screenshots with live high-DPI canvas previews and batch PNG export.
          </p>
          <Link
            href="/shots/"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-gold via-brand-gold-light to-brand-gold-dark text-black font-extrabold text-xs px-6 py-3 rounded-xl shadow-premium-gold hover:scale-105 transition-transform"
          >
            Open Fullscreen Screenshot Studio <ArrowUpRight className="w-4 h-4 stroke-[3]" />
          </Link>
        </div>
      )}

      {/* 3. IMAGE COMPRESSOR */}
      {toolId === "img_comp" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Image (JPG, PNG, WebP)
            </label>
            <input type="file" accept="image/*" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {beforeImg && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/5 text-xs font-mono">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-brand-muted">Compression Quality</span>
                    <span className="text-brand-gold font-bold">{imgQuality}%</span>
                  </div>
                  <input type="range" min={10} max={98} value={imgQuality} onChange={(e) => setImgQuality(Number(e.target.value))} className="w-full accent-brand-gold cursor-pointer" />
                </div>
                <div>
                  <label className="block text-brand-muted mb-1">Output Codec</label>
                  <select value={compFormat} onChange={(e) => setCompFormat(e.target.value as "image/jpeg" | "image/webp")} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white">
                    <option value="image/jpeg">JPEG (.jpg) — Universal</option>
                    <option value="image/webp">WebP (.webp) — Ultra Small</option>
                  </select>
                </div>
              </div>
            )}
            {beforeImg && (
              <button type="button" onClick={handleCompressImage} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                {isLoading ? "Compressing..." : "Compress & Preview Result"}
              </button>
            )}
          </div>
          {beforeImg && <ImageBeforeAfter before={beforeImg} after={afterImg} afterTitle={`After (${compFormat === "image/webp" ? "WebP" : "JPEG"} ${imgQuality}%)`} />}
          {renderDownloadButtons("Download Compressed Image")}
        </div>
      )}

      {/* 4. IMAGE RESIZER */}
      {toolId === "img_res" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Image File
            </label>
            <input type="file" accept="image/*" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {beforeImg && (
              <div className="space-y-3 pt-2 border-t border-white/5 text-xs font-mono">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-brand-muted mb-1">Width (px)</label>
                    <input
                      type="number"
                      min={1}
                      value={resizeWidth}
                      onChange={(e) => {
                        const w = Math.max(1, Number(e.target.value));
                        setResizeWidth(w);
                        if (maintainAspect && beforeImg.width > 0) {
                          setResizeHeight(Math.max(1, Math.round((w * beforeImg.height) / beforeImg.width)));
                        }
                      }}
                      className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-brand-muted mb-1">Height (px)</label>
                    <input
                      type="number"
                      min={1}
                      value={resizeHeight}
                      onChange={(e) => {
                        const h = Math.max(1, Number(e.target.value));
                        setResizeHeight(h);
                        if (maintainAspect && beforeImg.height > 0) {
                          setResizeWidth(Math.max(1, Math.round((h * beforeImg.width) / beforeImg.height)));
                        }
                      }}
                      className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-center"
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-neutral-300 cursor-pointer">
                  <input type="checkbox" checked={maintainAspect} onChange={(e) => setMaintainAspect(e.target.checked)} className="accent-brand-gold" />
                  Lock Original Aspect Ratio ({beforeImg.width}×{beforeImg.height})
                </label>
                <button type="button" onClick={handleResizeImage} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                  {isLoading ? "Resizing..." : "Resize & Preview Output"}
                </button>
              </div>
            )}
          </div>
          {beforeImg && <ImageBeforeAfter before={beforeImg} after={afterImg} afterTitle={`After (${resizeWidth}×${resizeHeight} px)`} />}
          {renderDownloadButtons("Download Resized Image")}
        </div>
      )}

      {/* 5. CROP IMAGE */}
      {toolId === "crp_img" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Image to Crop
            </label>
            <input type="file" accept="image/*" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {beforeImg && (
              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {["1:1", "4:3", "16:9", "9:16", "4:5", "free"].map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setCropAspect(ratio)}
                      className={`py-2 rounded-lg text-xs font-mono border cursor-pointer ${
                        cropAspect === ratio
                          ? "bg-brand-gold text-black border-brand-gold font-bold"
                          : "bg-white/5 border-white/10 text-white hover:border-brand-gold/40"
                      }`}
                    >
                      {ratio === "free" ? "Trim 85%" : ratio}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={handleCropImage} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                  {isLoading ? "Cropping..." : "Apply Center Crop & Preview"}
                </button>
              </div>
            )}
          </div>
          {beforeImg && <ImageBeforeAfter before={beforeImg} after={afterImg} afterTitle={`After Crop (${cropAspect})`} />}
          {renderDownloadButtons("Download Cropped Image")}
        </div>
      )}

      {/* 6. IMAGE FORMAT CONVERTERS */}
      {(toolId === "jpg_png" ||
        toolId === "png_jpg" ||
        toolId === "webp_jpg" ||
        toolId === "webp_png" ||
        toolId === "img_conv") && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Image File
            </label>
            <input type="file" accept="image/*" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {beforeImg && (
              <div className="space-y-3 pt-2 border-t border-white/5 text-xs font-mono">
                {toolId === "img_conv" && (
                  <div>
                    <label className="block text-brand-muted mb-1">Target Output Format</label>
                    <select value={targetImageFormat} onChange={(e) => setTargetImageFormat(e.target.value)} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-2 text-white">
                      <option value="image/png">PNG (.png) — Lossless &amp; Transparent</option>
                      <option value="image/jpeg">JPEG (.jpg) — Small Photo Size</option>
                      <option value="image/webp">WebP (.webp) — Modern Web</option>
                    </select>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const forced =
                      toolId === "jpg_png" || toolId === "webp_png"
                        ? "image/png"
                        : toolId === "png_jpg" || toolId === "webp_jpg"
                        ? "image/jpeg"
                        : targetImageFormat;
                    handleConvertFormat(forced);
                  }}
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer"
                >
                  {isLoading ? "Converting..." : "Convert Format & Preview"}
                </button>
              </div>
            )}
          </div>
          {beforeImg && <ImageBeforeAfter before={beforeImg} after={afterImg} />}
          {renderDownloadButtons("Download Converted Image")}
        </div>
      )}

      {/* 7. DOCUMENT SCANNER */}
      {toolId === "doc_scan" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Document Photo
            </label>
            <input type="file" accept="image/*" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {beforeImg && (
              <div className="space-y-3 pt-2 border-t border-white/5 text-xs font-mono">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-brand-muted">Contrast</span>
                      <span className="text-brand-gold font-bold">{docContrast}%</span>
                    </div>
                    <input type="range" min={80} max={250} value={docContrast} onChange={(e) => setDocContrast(Number(e.target.value))} className="w-full accent-brand-gold" />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-brand-muted">Brightness</span>
                      <span className="text-brand-gold font-bold">{docBrightness}%</span>
                    </div>
                    <input type="range" min={50} max={150} value={docBrightness} onChange={(e) => setDocBrightness(Number(e.target.value))} className="w-full accent-brand-gold" />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-neutral-300 cursor-pointer">
                  <input type="checkbox" checked={docGrayscale} onChange={(e) => setDocGrayscale(e.target.checked)} className="accent-brand-gold" />
                  Black &amp; White High-Clarity Scan Mode
                </label>
                <button type="button" onClick={handleDocumentScan} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                  {isLoading ? "Enhancing..." : "Apply Scan Filters & Preview"}
                </button>
              </div>
            )}
          </div>
          {beforeImg && <ImageBeforeAfter before={beforeImg} after={afterImg} afterTitle="After (Scanned Document)" />}
          {renderDownloadButtons("Download Scanned JPG", "Download Scanned PDF")}
        </div>
      )}

      {/* 8. PRINT PHOTO SHEET */}
      {toolId === "prnt_sheet" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Passport / ID Photo
            </label>
            <input type="file" accept="image/*" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {beforeImg && (
              <div className="space-y-3 pt-2 border-t border-white/5 text-xs font-mono">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-brand-muted mb-1">Grid Rows</label>
                    <input type="number" min={1} max={8} value={photoSheetRows} onChange={(e) => setPhotoSheetRows(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-center" />
                  </div>
                  <div>
                    <label className="block text-brand-muted mb-1">Grid Columns</label>
                    <input type="number" min={1} max={8} value={photoSheetCols} onChange={(e) => setPhotoSheetCols(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-center" />
                  </div>
                </div>
                <button type="button" onClick={handleGeneratePhotoSheet} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                  {isLoading ? "Building Print Sheet..." : `Build ${photoSheetRows}×${photoSheetCols} Print Sheet`}
                </button>
              </div>
            )}
          </div>
          {beforeImg && <ImageBeforeAfter before={beforeImg} after={afterImg} beforeTitle="Original Portrait" afterTitle={`Print Sheet (${photoSheetRows}×${photoSheetCols})`} />}
          {renderDownloadButtons("Download Sheet JPG", "Download Printable A4 PDF")}
        </div>
      )}

      {/* 9. PDF TO EXCEL (REAL PARSED TABLE + XLSX + CSV) */}
      {toolId === "pdf_excel" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload PDF Document to Extract Tables &amp; Values
            </label>
            <input type="file" accept="application/pdf" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {uploadFile && (
              <button type="button" onClick={() => handlePdfExtractPipeline("excel")} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                {isLoading ? "Parsing PDF Streams & Tables..." : "Extract Real PDF Tables to Excel Preview"}
              </button>
            )}
          </div>
          {beforePdfUrl && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-5 bg-black/40 border border-white/10 rounded-2xl p-3 flex flex-col justify-between space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-neutral-300 font-bold uppercase">Before (Input PDF)</span>
                  <span className="text-brand-muted">{pdfPageCount} pages • {formatBytes(uploadFile?.size || 0)}</span>
                </div>
                <iframe
                  src={`${beforePdfUrl}#toolbar=0&navpanes=0`}
                  title="Input PDF Preview"
                  className="w-full h-72 rounded-xl border border-white/10 bg-neutral-900"
                />
              </div>

              <div className="lg:col-span-7">
                {extractedPdf?.hasText ? (
                  <TableDataPreview
                    title="After (Extracted Spreadsheet Preview)"
                    subtitle={`${extractedPdf.unifiedTableRows.length} rows detected across ${extractedPdf.pageCount} page(s)`}
                    rows={extractedPdf.unifiedTableRows}
                  />
                ) : (
                  <div className="bg-black/40 border border-white/10 border-dashed rounded-2xl p-6 h-80 flex flex-col items-center justify-center text-center space-y-2">
                    <p className="text-xs font-mono uppercase text-brand-gold font-bold">
                      After (Excel Table Preview)
                    </p>
                    <p className="text-xs text-brand-muted max-w-sm leading-relaxed">
                      Click &quot;Extract Real PDF Tables to Excel Preview&quot; above to inspect the extracted rows, values, and columns before downloading .xlsx or .csv.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          {renderDownloadButtons("Download Excel Workbook (.xlsx)", "Download CSV (.csv)")}
        </div>
      )}

      {/* 10. PDF TO WORD (.docx) */}
      {toolId === "pdf_word" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload PDF Document
            </label>
            <input type="file" accept="application/pdf" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {uploadFile && (
              <button type="button" onClick={() => handlePdfExtractPipeline("word")} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                {isLoading ? "Reconstructing Document..." : "Convert PDF to Word (.docx) & Preview"}
              </button>
            )}
          </div>
          {beforePdfUrl && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-5 bg-black/40 border border-white/10 rounded-2xl p-3 space-y-2">
                <p className="text-[10px] font-mono text-neutral-300 font-bold uppercase">
                  Before (Source PDF • {pdfPageCount} pages • {formatBytes(uploadFile?.size || 0)})
                </p>
                <iframe src={`${beforePdfUrl}#toolbar=0&navpanes=0`} title="Source PDF Preview" className="w-full h-64 rounded-xl border border-white/10 bg-neutral-900" />
              </div>
              <div className="lg:col-span-7">
                {extractedPdf?.hasText ? (
                  <TextContentPreview
                    title="After (Extracted Word Content Preview)"
                    subtitle={`${extractedPdf.pageCount} pages • ${extractedPdf.fullPlainText.split(/\s+/).filter(Boolean).length} words extracted`}
                    text={extractedPdf.fullPlainText}
                  />
                ) : (
                  <div className="bg-black/40 border border-white/10 border-dashed rounded-2xl p-6 h-72 flex flex-col items-center justify-center text-center space-y-2">
                    <p className="text-xs font-mono uppercase text-brand-gold font-bold">
                      After (Word Document Preview)
                    </p>
                    <p className="text-xs text-brand-muted max-w-sm leading-relaxed">
                      Click Convert above to inspect extracted headings, paragraphs, and tables before downloading .docx.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          {renderDownloadButtons("Download Word Document (.docx)")}
        </div>
      )}

      {/* 11. PDF TO TEXT */}
      {toolId === "pdf_txt" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload PDF Document
            </label>
            <input type="file" accept="application/pdf" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {uploadFile && (
              <button type="button" onClick={() => handlePdfExtractPipeline("text")} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                {isLoading ? "Extracting Text Layer..." : "Extract Real Text & Preview"}
              </button>
            )}
          </div>
          {beforePdfUrl && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-5 bg-black/40 border border-white/10 rounded-2xl p-3 space-y-2">
                <p className="text-[10px] font-mono text-neutral-300 font-bold uppercase">
                  Before (Source PDF • {pdfPageCount} pages • {formatBytes(uploadFile?.size || 0)})
                </p>
                <iframe src={`${beforePdfUrl}#toolbar=0&navpanes=0`} title="Source PDF Preview" className="w-full h-64 rounded-xl border border-white/10 bg-neutral-900" />
              </div>
              <div className="lg:col-span-7">
                {extractedPdf?.hasText ? (
                  <TextContentPreview
                    title="After (Extracted Plain Text Preview)"
                    subtitle={`${extractedPdf.pageCount} pages • ${extractedPdf.fullPlainText.length} characters`}
                    text={extractedPdf.fullPlainText}
                  />
                ) : (
                  <div className="bg-black/40 border border-white/10 border-dashed rounded-2xl p-6 h-72 flex flex-col items-center justify-center text-center space-y-2">
                    <p className="text-xs font-mono uppercase text-brand-gold font-bold">
                      After (Extracted Text Preview)
                    </p>
                    <p className="text-xs text-brand-muted max-w-sm leading-relaxed">
                      Click Extract above to inspect and copy all extracted text before downloading .txt.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          {renderDownloadButtons("Download Text File (.txt)")}
        </div>
      )}

      {/* 12. WORD TO PDF (.docx / .rtf / .txt) */}
      {toolId === "word_pdf" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Word File (.docx, .rtf, .txt, or HTML .doc)
            </label>
            <input type="file" accept=".docx,.doc,.rtf,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {uploadFile && (
              <button type="button" onClick={handleWordToPdf} disabled={isLoading || !parsedWord} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer disabled:opacity-50">
                {isLoading ? "Rendering PDF..." : "Convert Word Document to PDF"}
              </button>
            )}
          </div>
          {parsedWord && (
            <TextContentPreview
              title={`Before (${parsedWord.formatLabel} Source Preview)`}
              subtitle={`${parsedWord.paragraphCount} blocks • ${parsedWord.wordCount} words`}
              text={parsedWord.plainText}
            />
          )}
          {afterPdfUrl && (
            <PdfBeforeAfter
              beforeUrl={null}
              beforeTitle="Source Document"
              beforeMeta={`${uploadFile?.name || "document"} • ${parsedWord?.wordCount || 0} words`}
              afterUrl={afterPdfUrl}
              afterMeta={afterPdfMeta}
            />
          )}
          {renderDownloadButtons("Download Converted PDF")}
        </div>
      )}

      {/* 13. EXCEL TO PDF (.xlsx / .csv / .tsv) */}
      {toolId === "excel_pdf" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Spreadsheet (.xlsx, .csv, .tsv, or XML .xls)
            </label>
            <input type="file" accept=".xlsx,.csv,.tsv,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {uploadFile && (
              <button type="button" onClick={handleExcelToPdf} disabled={isLoading || !parsedSheet} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer disabled:opacity-50">
                {isLoading ? "Rendering Spreadsheet PDF..." : "Compile Spreadsheet to PDF"}
              </button>
            )}
          </div>
          {parsedSheet && parsedSheet.sheets.length > 0 && (
            <div className="space-y-2">
              {parsedSheet.sheets.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {parsedSheet.sheets.map((s, idx) => (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => setActiveSheetPreviewIdx(idx)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono border cursor-pointer ${
                        activeSheetPreviewIdx === idx
                          ? "bg-brand-gold text-black border-brand-gold font-bold"
                          : "bg-white/5 border-white/10 text-neutral-300"
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
              <TableDataPreview
                title={`Before (${parsedSheet.formatLabel} Preview: ${parsedSheet.sheets[activeSheetPreviewIdx]?.name || "Sheet"})`}
                subtitle={`${parsedSheet.totalRows} total rows across ${parsedSheet.sheets.length} sheet(s)`}
                rows={parsedSheet.sheets[activeSheetPreviewIdx]?.rows || []}
              />
            </div>
          )}
          {afterPdfUrl && (
            <PdfBeforeAfter
              beforeUrl={null}
              beforeTitle="Source Spreadsheet"
              beforeMeta={`${uploadFile?.name || "sheet"} • ${parsedSheet?.totalRows || 0} rows`}
              afterUrl={afterPdfUrl}
              afterMeta={afterPdfMeta}
            />
          )}
          {renderDownloadButtons("Download Spreadsheet PDF")}
        </div>
      )}

      {/* 14. PDF TO IMAGE (.png / .jpg + batch zip) */}
      {toolId === "pdf_imgs" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload PDF Document
            </label>
            <input type="file" accept="application/pdf" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {uploadFile && (
              <div className="space-y-3 pt-2 border-t border-white/5 text-xs font-mono">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-brand-muted mb-1">Target Page (1–{pdfPageCount || 1})</label>
                    <input type="number" min={1} max={pdfPageCount || 1} value={targetPageImageIndex} onChange={(e) => setTargetPageImageIndex(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-center" />
                  </div>
                  <div>
                    <label className="block text-brand-muted mb-1">Image Format</label>
                    <select value={pdfImgFormat} onChange={(e) => setPdfImgFormat(e.target.value as "image/png" | "image/jpeg")} className="w-full bg-black/50 border border-white/15 rounded-lg px-2 py-1.5 text-white">
                      <option value="image/png">PNG (.png)</option>
                      <option value="image/jpeg">JPEG (.jpg)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-brand-muted mb-1">Resolution</label>
                    <select value={pdfImgScale} onChange={(e) => setPdfImgScale(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2 py-1.5 text-white">
                      <option value={1}>1x Standard (72 DPI)</option>
                      <option value={2}>2x HD (144 DPI)</option>
                      <option value={3}>3x Print (216 DPI)</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button type="button" onClick={() => handlePdfToImage(false)} disabled={isLoading} className="flex-1 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                    {isLoading ? "Rendering Image..." : `Render Page ${targetPageImageIndex} to ${pdfImgFormat === "image/png" ? "PNG" : "JPG"}`}
                  </button>
                  {pdfPageCount > 1 && (
                    <button type="button" onClick={() => handlePdfToImage(true)} disabled={isLoading} className="bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer">
                      Render All Pages (ZIP)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {(beforePdfUrl || afterImg) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {beforePdfUrl && (
                <div className="bg-black/40 border border-white/10 rounded-2xl p-3 space-y-2">
                  <span className="text-[10px] font-mono uppercase text-neutral-300 font-bold">
                    Before (Source PDF • {pdfPageCount} pages)
                  </span>
                  <iframe src={`${beforePdfUrl}#page=${targetPageImageIndex}&toolbar=0&navpanes=0`} title="Source PDF" className="w-full h-52 rounded-xl border border-white/10 bg-neutral-900" />
                </div>
              )}
              <div className="bg-black/40 border border-brand-gold/30 rounded-2xl p-3 flex flex-col justify-between space-y-2">
                <span className="text-[10px] font-mono uppercase text-brand-gold font-bold">
                  After (Rendered {pdfImgFormat === "image/png" ? "PNG" : "JPG"} Output)
                </span>
                {afterImg ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={afterImg.url} alt="Rendered PDF Page" className="max-h-52 w-auto mx-auto rounded-lg border border-white/10 object-contain bg-white" />
                    <div className="flex justify-between text-[10px] font-mono text-emerald-400 font-bold pt-1 border-t border-white/5">
                      <span>{afterImg.width} × {afterImg.height} px</span>
                      <span>{formatBytes(afterImg.sizeBytes)}</span>
                    </div>
                  </>
                ) : (
                  <div className="h-52 rounded-xl bg-white/[0.02] flex items-center justify-center p-4 text-center">
                    <p className="text-[11px] text-brand-muted">Click Render above to inspect the output image.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {multiPageImagePreviews.length > 1 && (
            <div className="bg-black/40 border border-white/10 rounded-2xl p-3 space-y-2">
              <p className="text-[10px] font-mono uppercase text-brand-gold font-bold">Rendered Page Gallery ({multiPageImagePreviews.length} pages)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto">
                {multiPageImagePreviews.map((p) => (
                  <a key={p.page} href={p.url} download={`page_${p.page}.${pdfImgFormat === "image/png" ? "png" : "jpg"}`} className="bg-white/[0.03] border border-white/10 rounded-xl p-1.5 text-center hover:border-brand-gold/50 transition-colors">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`Page ${p.page}`} className="h-24 w-full object-contain rounded bg-white mb-1" />
                    <span className="text-[9px] font-mono text-neutral-300 block">Page {p.page} ({formatBytes(p.size)})</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {renderDownloadButtons(
            multiPageImagePreviews.length > 1
              ? "Download All Page Images (.zip)"
              : `Download ${pdfImgFormat === "image/png" ? "PNG" : "JPG"} Image`
          )}
        </div>
      )}

      {/* 15. MERGE PDF */}
      {toolId === "mrg_pdf" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Multiple PDF Files
            </label>
            <input type="file" multiple accept="application/pdf" onChange={handleMultiFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {mergeFileInfos.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/5">
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {mergeFileInfos.map((f, idx) => (
                    <div key={idx} className="flex justify-between text-xs font-mono text-neutral-300 py-1 border-b border-white/5">
                      <span className="truncate max-w-[240px]">{idx + 1}. {f.name}</span>
                      <span>{f.pages} pg • {formatBytes(f.size)}</span>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={handleMergePdfs} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                  {isLoading ? "Merging..." : `Merge ${uploadFiles.length} PDFs (${mergeFileInfos.reduce((s, f) => s + f.pages, 0)} total pages)`}
                </button>
              </div>
            )}
          </div>
          {afterPdfUrl && (
            <PdfBeforeAfter
              beforeUrl={null}
              beforeTitle={`Before (${mergeFileInfos.length} PDFs)`}
              beforeMeta={`${mergeFileInfos.reduce((s, f) => s + f.pages, 0)} pages • ${formatBytes(mergeFileInfos.reduce((s, f) => s + f.size, 0))}`}
              afterUrl={afterPdfUrl}
              afterMeta={afterPdfMeta}
            />
          )}
          {renderDownloadButtons("Download Merged PDF")}
        </div>
      )}

      {/* 16. IMAGE TO PDF */}
      {toolId === "img_pdf" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Multiple Images (JPG, PNG, WebP)
            </label>
            <input type="file" multiple accept="image/*" onChange={handleMultiFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />
            {imageThumbs.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {imageThumbs.map((img, i) => (
                    <div key={i} className="shrink-0 w-20 bg-black/40 border border-white/10 rounded-lg p-1 text-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt={img.name} className="h-14 w-full object-contain rounded" />
                      <span className="text-[9px] font-mono text-brand-muted block truncate">{i + 1}. {img.name}</span>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={handleImageToPdf} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                  {isLoading ? "Compiling PDF..." : `Compile ${uploadFiles.length} Images into PDF`}
                </button>
              </div>
            )}
          </div>
          {afterPdfUrl && (
            <PdfBeforeAfter
              beforeUrl={null}
              beforeTitle={`Before (${imageThumbs.length} Images)`}
              beforeMeta={`${imageThumbs.length} images • ${formatBytes(imageThumbs.reduce((s, t) => s + t.size, 0))}`}
              afterUrl={afterPdfUrl}
              afterMeta={afterPdfMeta}
            />
          )}
          {renderDownloadButtons("Download Compiled PDF")}
        </div>
      )}

      {/* 17. SINGLE-PDF MODIFIERS (Split, Delete, Extract, Reorder, Rotate, Number, Watermark, Reduce, Protect, Unlock, Sign) */}
      {(toolId === "spl_pdf" ||
        toolId === "del_pdf" ||
        toolId === "ext_pdf" ||
        toolId === "ord_pdf" ||
        toolId === "rot_pdf" ||
        toolId === "num_pdf" ||
        toolId === "wtrmk_pdf" ||
        toolId === "red_pdf" ||
        toolId === "prt_pdf" ||
        toolId === "unl_pdf" ||
        toolId === "sgn_pdf") && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Upload Source PDF Document
            </label>
            <input type="file" accept="application/pdf" onChange={handleSingleFileUpload} className="text-xs text-neutral-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-gold/15 file:text-brand-gold file:cursor-pointer" />

            {uploadFile && (
              <div className="space-y-3 pt-2 border-t border-white/5 text-xs font-mono">
                <div className="flex justify-between text-brand-muted">
                  <span>Source: <strong className="text-white">{uploadFile.name}</strong></span>
                  <span className="text-brand-gold font-bold">{pdfPageCount} pages • {formatBytes(uploadFile.size)}</span>
                </div>

                {toolId === "spl_pdf" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-brand-muted mb-1">Start Page</label>
                        <input type="number" min={1} max={pdfPageCount || 1} value={splitStart} onChange={(e) => setSplitStart(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-center" />
                      </div>
                      <div>
                        <label className="block text-brand-muted mb-1">End Page</label>
                        <input type="number" min={1} max={pdfPageCount || 1} value={splitEnd} onChange={(e) => setSplitEnd(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-center" />
                      </div>
                    </div>
                    <button type="button" onClick={handleSplitPdf} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                      {isLoading ? "Splitting..." : `Extract Pages ${splitStart} – ${splitEnd}`}
                    </button>
                  </>
                )}

                {toolId === "del_pdf" && (
                  <>
                    <input type="text" value={deletePagesInput} onChange={(e) => setDeletePagesInput(e.target.value)} placeholder="Pages to delete (e.g. 2, 4-6)" className="w-full bg-black/50 border border-white/15 rounded-lg px-3 py-2 text-white" />
                    <button type="button" onClick={handleDeletePages} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                      {isLoading ? "Removing..." : "Delete Selected Pages & Preview"}
                    </button>
                  </>
                )}

                {toolId === "ext_pdf" && (
                  <>
                    <input type="text" value={extractPagesInput} onChange={(e) => setExtractPagesInput(e.target.value)} placeholder="Pages to keep/extract (e.g. 1, 3-5)" className="w-full bg-black/50 border border-white/15 rounded-lg px-3 py-2 text-white" />
                    <button type="button" onClick={handleExtractPages} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                      {isLoading ? "Extracting..." : "Extract Selected Pages & Preview"}
                    </button>
                  </>
                )}

                {toolId === "ord_pdf" && (
                  <>
                    <input type="text" value={reorderPagesInput} onChange={(e) => setReorderPagesInput(e.target.value)} placeholder={`New page order out of ${pdfPageCount} (e.g. ${pdfPageCount}, 1)`} className="w-full bg-black/50 border border-white/15 rounded-lg px-3 py-2 text-white" />
                    <button type="button" onClick={handleReorderPages} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                      {isLoading ? "Reordering..." : "Apply Page Order & Preview"}
                    </button>
                  </>
                )}

                {toolId === "rot_pdf" && (
                  <>
                    <select value={pdfRotation} onChange={(e) => setPdfRotation(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-2 text-white">
                      <option value={90}>90° Clockwise</option>
                      <option value={180}>180° Flip</option>
                      <option value={270}>270° Counter-Clockwise</option>
                    </select>
                    <button type="button" onClick={handleRotatePdf} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                      {isLoading ? "Rotating..." : "Apply Rotation & Preview"}
                    </button>
                  </>
                )}

                {toolId === "num_pdf" && (
                  <button type="button" onClick={handleAddPageNumbers} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                    {isLoading ? "Numbering..." : "Stamp Page Numbers & Preview"}
                  </button>
                )}

                {toolId === "wtrmk_pdf" && (
                  <>
                    <input type="text" value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} placeholder="Watermark text" className="w-full bg-black/50 border border-white/15 rounded-lg px-3 py-2 text-white" />
                    <div className="flex items-center gap-3">
                      <span className="text-brand-muted">Color:</span>
                      {["#D4AF37", "#F87171", "#38BDF8", "#4ADE80", "#4B5563"].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setWatermarkColor(hex)}
                          style={{ backgroundColor: hex }}
                          className={`w-6 h-6 rounded-full border cursor-pointer ${watermarkColor === hex ? "ring-2 ring-brand-gold border-white" : "border-white/20"}`}
                        />
                      ))}
                    </div>
                    <button type="button" onClick={handleAddWatermark} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                      {isLoading ? "Watermarking..." : "Apply Watermark & Preview"}
                    </button>
                  </>
                )}

                {toolId === "red_pdf" && (
                  <>
                    <select value={reduceMode} onChange={(e) => setReduceMode(e.target.value as "structure" | "raster")} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-2 text-white">
                      <option value="structure">Lossless Structure &amp; Metadata Optimization (Preserves Selectable Text)</option>
                      <option value="raster">High-Compression JPEG Raster Mode (Maximum Size Reduction for Scans)</option>
                    </select>
                    <button type="button" onClick={handleReducePdf} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                      {isLoading ? "Compressing PDF..." : "Compress PDF & Compare Size"}
                    </button>
                  </>
                )}

                {toolId === "prt_pdf" && (
                  <>
                    <input type="password" value={pdfPassword} onChange={(e) => setPdfPassword(e.target.value)} placeholder="Enter password to lock PDF" className="w-full bg-black/50 border border-white/15 rounded-lg px-3 py-2 text-white" />
                    <button type="button" onClick={handleProtectPdf} disabled={!pdfPassword || isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer disabled:opacity-50">
                      {isLoading ? "Encrypting..." : "Encrypt PDF with Password"}
                    </button>
                  </>
                )}

                {toolId === "unl_pdf" && (
                  <>
                    <input type="password" value={unlockPassword} onChange={(e) => setUnlockPassword(e.target.value)} placeholder="Enter current PDF password" className="w-full bg-black/50 border border-white/15 rounded-lg px-3 py-2 text-white" />
                    <button type="button" onClick={handleUnlockPdf} disabled={!unlockPassword || isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer disabled:opacity-50">
                      {isLoading ? "Decrypting..." : "Decrypt & Preview Unlocked PDF"}
                    </button>
                  </>
                )}

                {toolId === "sgn_pdf" && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-brand-muted mb-1">Target Page (1–{pdfPageCount || 1})</label>
                        <input type="number" min={1} max={pdfPageCount || 1} value={signPageNum} onChange={(e) => setSignPageNum(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-center" />
                      </div>
                      <div>
                        <label className="block text-brand-muted mb-1">Placement</label>
                        <select value={signPosition} onChange={(e) => setSignPosition(e.target.value as "bottom-right" | "bottom-left" | "center")} className="w-full bg-black/50 border border-white/15 rounded-lg px-2 py-1.5 text-white">
                          <option value="bottom-right">Bottom Right</option>
                          <option value="bottom-left">Bottom Left</option>
                          <option value="center">Page Center</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-brand-muted mb-1">Draw Signature (or upload PNG/JPG below)</label>
                      <div className="bg-white rounded-xl p-1 border border-white/20">
                        <canvas
                          ref={sigCanvasRef}
                          width={480}
                          height={120}
                          onMouseDown={startDrawing}
                          onMouseMove={drawStroke}
                          onMouseUp={stopDrawing}
                          onMouseLeave={stopDrawing}
                          onTouchStart={startDrawing}
                          onTouchMove={drawStroke}
                          onTouchEnd={stopDrawing}
                          className="w-full h-24 cursor-crosshair touch-none"
                        />
                      </div>
                      <div className="flex justify-between items-center mt-1.5">
                        <input type="file" accept="image/*" onChange={(e) => setSignatureImageFile(e.target.files?.[0] || null)} className="text-[10px] text-neutral-400" />
                        <button type="button" onClick={clearSignatureCanvas} className="text-[10px] text-brand-gold hover:underline cursor-pointer">
                          Clear Pad
                        </button>
                      </div>
                    </div>
                    <button type="button" onClick={handleSignPdf} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
                      {isLoading ? "Signing PDF..." : "Stamp Signature onto PDF & Preview"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {uploadFile && (
            <PdfBeforeAfter
              beforeUrl={toolId === "unl_pdf" ? null : beforePdfUrl}
              beforeMeta={`${uploadFile.name} • ${pdfPageCount} pages • ${formatBytes(uploadFile.size)}`}
              afterUrl={afterPdfUrl}
              afterMeta={afterPdfMeta}
              badgeText={
                afterPdfBytes > 0 && uploadFile.size > 0 && afterPdfBytes < uploadFile.size
                  ? `${Math.abs(((afterPdfBytes - uploadFile.size) / uploadFile.size) * 100).toFixed(1)}% Smaller`
                  : null
              }
              hideAfterIframeNotice={
                toolId === "prt_pdf" && afterPdfUrl
                  ? "Password encryption succeeded. Download the PDF and open it with your chosen password."
                  : undefined
              }
            />
          )}

          {renderDownloadButtons("Download Final PDF")}
        </div>
      )}

      {/* 18. TEXT TO PDF & PDF MAKER */}
      {(toolId === "txt_pdf" || toolId === "mk_pdf") && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              1. Enter Document Content
            </label>
            <textarea
              rows={6}
              value={toolId === "txt_pdf" ? textToPdfInput : pdfMakerText}
              onChange={(e) =>
                toolId === "txt_pdf" ? setTextToPdfInput(e.target.value) : setPdfMakerText(e.target.value)
              }
              className="w-full bg-black/50 border border-white/15 rounded-xl p-3 text-xs text-white font-mono focus:outline-none focus:border-brand-gold"
            />
            <button
              type="button"
              onClick={() =>
                handleCompileTextOrCustomPdf(
                  toolId === "txt_pdf" ? textToPdfInput : pdfMakerText,
                  toolId === "txt_pdf" ? "text_document.pdf" : "custom_document.pdf"
                )
              }
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer"
            >
              {isLoading ? "Compiling PDF..." : "Generate Vector PDF & Preview"}
            </button>
          </div>
          {afterPdfUrl && (
            <PdfBeforeAfter
              beforeUrl={null}
              beforeTitle="Source Text"
              beforeMeta={`${(toolId === "txt_pdf" ? textToPdfInput : pdfMakerText).trim().split(/\s+/).filter(Boolean).length} words`}
              afterUrl={afterPdfUrl}
              afterMeta={afterPdfMeta}
            />
          )}
          {renderDownloadButtons("Download Generated PDF")}
        </div>
      )}

      {/* 19. OFFLINE QR CODE GENERATOR */}
      {toolId === "qr_gen" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              URL, Wi-Fi String, or Text Payload (100% Offline)
            </label>
            <input type="text" value={qrText} onChange={(e) => setQrText(e.target.value)} placeholder="https://www.resizertools.com" className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono" />
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-brand-muted">Module Ink:</span>
              {["#000000", "#1E293B", "#064E3B", "#7C2D12", "#312E81"].map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setQrFg(color)}
                  style={{ backgroundColor: color }}
                  className={`w-6 h-6 rounded-full border cursor-pointer ${qrFg === color ? "ring-2 ring-brand-gold border-white" : "border-white/20"}`}
                />
              ))}
            </div>
          </div>
          {qrPreview?.error && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200">
              {qrPreview.error}
            </div>
          )}
          {qrPreview && !qrPreview.error && qrPreview.svgDataUri && (
            <div className="bg-black/40 border border-brand-gold/30 rounded-2xl p-5 flex flex-col items-center space-y-4">
              <span className="text-[10px] font-mono uppercase text-brand-gold font-bold">
                Live Vector &amp; PNG Preview ({qrPreview.byteLen} UTF-8 bytes)
              </span>
              <div className="p-3 bg-white rounded-2xl shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrPreview.svgDataUri} alt="Offline QR Code Preview" className="w-44 h-44 object-contain" />
              </div>
              <div className="flex flex-wrap gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => {
                    const pngUrl = renderQrToDataUrl(qrText || "https://www.resizertools.com", {
                      fg: qrFg,
                      bg: "#FFFFFF",
                      pxSize: 560,
                    });
                    if (pngUrl) triggerDownload(pngUrl, "qrcode.png");
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 px-4 rounded-xl shadow-premium-gold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download PNG
                </button>
                <a href={qrPreview.svgDataUri} download="qrcode.svg" className="flex-1 inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs py-2.5 px-4 rounded-xl">
                  <Download className="w-3.5 h-3.5 text-brand-gold" /> Download Vector SVG
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 20. CODE 128 BARCODE GENERATOR */}
      {toolId === "bar_gen" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-mono uppercase tracking-wider text-brand-muted">
              SKU, Serial, or Numeric Value (ISO 15417 Code 128)
            </label>
            <input type="text" value={barcodeText} onChange={(e) => setBarcodeText(e.target.value)} placeholder="123456789012" className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono" />
          </div>
          {barcodeSvgPreview?.svgDataUri && (
            <div className="bg-black/40 border border-brand-gold/30 rounded-2xl p-5 flex flex-col items-center space-y-4">
              <div className="flex items-center justify-between w-full text-[10px] font-mono">
                <span className="text-brand-gold font-bold uppercase">Live Scannable Preview</span>
                <span className="px-2 py-0.5 rounded bg-brand-gold/15 text-brand-gold">{barcodeSvgPreview.mode} • {barcodeSvgPreview.width}×{barcodeSvgPreview.height}px</span>
              </div>
              <div className="p-3 bg-white rounded-xl w-full flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={barcodeSvgPreview.svgDataUri} alt="Code 128 Barcode Preview" className="max-h-28 w-auto object-contain" />
              </div>
              <div className="flex flex-wrap gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => {
                    const png = renderCode128ToDataUrl(barcodeText || "123456789012");
                    if (png.dataUrl) triggerDownload(png.dataUrl, `barcode_${barcodeText || "code"}.png`);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 px-4 rounded-xl shadow-premium-gold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download Barcode PNG
                </button>
                <a href={barcodeSvgPreview.svgDataUri} download={`barcode_${barcodeText || "code"}.svg`} className="flex-1 inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs py-2.5 px-4 rounded-xl">
                  <Download className="w-3.5 h-3.5 text-brand-gold" /> Download SVG
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 21. PASSWORD GENERATOR */}
      {toolId === "pwd_gen" && (
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-4 text-xs font-mono">
            <div>
              <div className="flex justify-between text-brand-muted mb-1">
                <span>Password Length</span>
                <span className="text-brand-gold font-bold">{pwdLength} characters</span>
              </div>
              <input type="range" min={8} max={64} value={pwdLength} onChange={(e) => setPwdLength(Number(e.target.value))} className="w-full accent-brand-gold" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="flex items-center gap-2 text-neutral-300 cursor-pointer"><input type="checkbox" checked={pwdUpper} onChange={(e) => setPwdUpper(e.target.checked)} className="accent-brand-gold" /> A–Z</label>
              <label className="flex items-center gap-2 text-neutral-300 cursor-pointer"><input type="checkbox" checked={pwdNumbers} onChange={(e) => setPwdNumbers(e.target.checked)} className="accent-brand-gold" /> 0–9</label>
              <label className="flex items-center gap-2 text-neutral-300 cursor-pointer"><input type="checkbox" checked={pwdSymbols} onChange={(e) => setPwdSymbols(e.target.checked)} className="accent-brand-gold" /> !@#$</label>
            </div>
            <button type="button" onClick={handleGeneratePassword} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" /> Generate Cryptographic Password
            </button>
          </div>
          {generatedPwd && (
            <div className="bg-brand-gold/10 border border-brand-gold/30 rounded-2xl p-4 space-y-3 text-center">
              <div className="text-base font-mono font-bold tracking-wider text-white break-all">{generatedPwd}</div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(generatedPwd);
                  setPwdCopied(true);
                  setTimeout(() => setPwdCopied(false), 1800);
                }}
                className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
              >
                {pwdCopied ? <CheckCircle2 className="w-4 h-4" /> : <CopyIcon className="w-4 h-4" />}
                {pwdCopied ? "Copied!" : "Copy Password"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 22. SIGNATURE CREATOR */}
      {toolId === "sig_cr" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 justify-center">
            <span className="text-xs text-brand-muted font-mono">Ink Color:</span>
            {["#FFFFFF", "#000000", "#D4AF37", "#38BDF8", "#F87171", "#4ADE80"].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setSigColor(hex)}
                style={{ backgroundColor: hex }}
                className={`w-6 h-6 rounded-full border cursor-pointer ${sigColor === hex ? "ring-2 ring-brand-gold border-white" : "border-white/20"}`}
              />
            ))}
          </div>
          <div className="rounded-2xl border border-white/15 p-2 shadow-inner" style={{ backgroundImage: "linear-gradient(45deg, #334155 25%, #475569 25%, #475569 50%, #334155 50%, #334155 75%, #475569 75%, #475569 100%)", backgroundSize: "16px 16px" }}>
            <canvas
              ref={sigCanvasRef}
              width={560}
              height={220}
              onMouseDown={startDrawing}
              onMouseMove={drawStroke}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={drawStroke}
              onTouchEnd={stopDrawing}
              className="w-full h-56 rounded-xl cursor-crosshair touch-none"
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={clearSignatureCanvas} className="flex-1 bg-white/5 border border-white/15 text-xs font-bold py-2.5 rounded-xl text-white cursor-pointer">
              Clear Canvas
            </button>
            {downloadUrl && (
              <a href={downloadUrl} download={downloadFilename} className="flex-1 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl shadow-premium-gold">
                <Download className="w-3.5 h-3.5" /> Download Transparent PNG
              </a>
            )}
          </div>
        </div>
      )}

      {/* 23. INVOICE MAKER */}
      {toolId === "inv_mk" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 space-y-2">
              <p className="font-mono uppercase text-brand-gold font-bold">Sender Info</p>
              <input type="text" value={senderName} onChange={(e) => setSenderName(e.target.value)} placeholder="Sender Name" className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
              <input type="text" value={senderEmail} onChange={(e) => setSenderEmail(e.target.value)} placeholder="Sender Email" className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            </div>
            <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 space-y-2">
              <p className="font-mono uppercase text-brand-gold font-bold">Client Info</p>
              <input type="text" value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Client Name" className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
              <input type="text" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="Client Email" className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs bg-white/[0.02] border border-white/10 rounded-2xl p-3.5">
            <div>
              <label className="block text-[10px] text-brand-muted mb-1">Invoice #</label>
              <input type="text" value={invoiceNum} onChange={(e) => setInvoiceNum(e.target.value)} className="w-full bg-black/50 border border-white/15 rounded-lg px-2 py-1.5 text-white" />
            </div>
            <div>
              <label className="block text-[10px] text-brand-muted mb-1">Currency</label>
              <select value={invoiceCurrency} onChange={(e) => setInvoiceCurrency(e.target.value)} className="w-full bg-black/50 border border-white/15 rounded-lg px-2 py-1.5 text-white">
                <option value="INR">INR</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-brand-muted mb-1">Tax (%)</label>
              <input type="number" value={invoiceTax} onChange={(e) => setInvoiceTax(Number(e.target.value))} className="w-full bg-black/50 border border-white/15 rounded-lg px-2 py-1.5 text-white" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-mono uppercase text-brand-gold font-bold">Line Items</span>
              <button type="button" onClick={() => setInvoiceItems([...invoiceItems, { id: Date.now(), desc: "Service Item", qty: 1, price: 500 }])} className="text-brand-gold font-bold cursor-pointer hover:underline">
                + Add Item
              </button>
            </div>
            {invoiceItems.map((item) => (
              <div key={item.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                <input type="text" value={item.desc} onChange={(e) => setInvoiceItems(invoiceItems.map((i) => (i.id === item.id ? { ...i, desc: e.target.value } : i)))} className="col-span-6 bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-white" />
                <input type="number" value={item.qty} onChange={(e) => setInvoiceItems(invoiceItems.map((i) => (i.id === item.id ? { ...i, qty: Number(e.target.value) } : i)))} className="col-span-2 bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-white text-center" />
                <input type="number" value={item.price} onChange={(e) => setInvoiceItems(invoiceItems.map((i) => (i.id === item.id ? { ...i, price: Number(e.target.value) } : i)))} className="col-span-3 bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-white text-center" />
                <button type="button" onClick={() => setInvoiceItems(invoiceItems.filter((i) => i.id !== item.id))} className="col-span-1 text-rose-400 font-bold cursor-pointer">×</button>
              </div>
            ))}
            <div className="flex justify-between items-center pt-2 border-t border-white/10">
              <span className="text-xs font-mono text-white font-bold">
                Total: {invoiceCurrency} {(invoiceItems.reduce((a, c) => a + c.qty * c.price, 0) * (1 + invoiceTax / 100)).toFixed(2)}
              </span>
              <button type="button" onClick={handleCompileInvoice} disabled={isLoading} className="bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs px-4 py-2 rounded-xl cursor-pointer">
                {isLoading ? "Compiling..." : "Compile & Preview PDF"}
              </button>
            </div>
          </div>
          {afterPdfUrl && (
            <PdfBeforeAfter
              beforeUrl={null}
              beforeTitle="Invoice Data"
              beforeMeta={`${invoiceNum} • ${invoiceItems.length} items`}
              afterUrl={afterPdfUrl}
              afterMeta={afterPdfMeta}
            />
          )}
          {renderDownloadButtons("Download Invoice PDF")}
        </div>
      )}

      {/* 24. ATS RESUME BUILDER */}
      {toolId === "res_make" && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white/[0.02] border border-white/10 rounded-2xl p-3.5">
            <input type="text" value={resName} onChange={(e) => setResName(e.target.value)} placeholder="Full Name" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            <input type="text" value={resRole} onChange={(e) => setResRole(e.target.value)} placeholder="Headline / Role" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            <input type="email" value={resEmail} onChange={(e) => setResEmail(e.target.value)} placeholder="Email" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            <input type="text" value={resPhone} onChange={(e) => setResPhone(e.target.value)} placeholder="Phone" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            <input type="text" value={resLocation} onChange={(e) => setResLocation(e.target.value)} placeholder="City / Location" className="sm:col-span-2 bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
          </div>
          <div className="space-y-2 bg-white/[0.02] border border-white/10 rounded-2xl p-3.5">
            <textarea rows={2} value={resSummary} onChange={(e) => setResSummary(e.target.value)} placeholder="Summary" className="w-full bg-black/50 border border-white/15 rounded-lg p-2 text-white" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input type="text" value={resExpTitle} onChange={(e) => setResExpTitle(e.target.value)} placeholder="Job Title" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
              <input type="text" value={resCompany} onChange={(e) => setResCompany(e.target.value)} placeholder="Company" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
              <input type="text" value={resExpDates} onChange={(e) => setResExpDates(e.target.value)} placeholder="Dates" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            </div>
            <textarea rows={2} value={resExpDesc} onChange={(e) => setResExpDesc(e.target.value)} placeholder="Experience Description" className="w-full bg-black/50 border border-white/15 rounded-lg p-2 text-white" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input type="text" value={resDegree} onChange={(e) => setResDegree(e.target.value)} placeholder="Degree" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
              <input type="text" value={resSchool} onChange={(e) => setResSchool(e.target.value)} placeholder="University" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
              <input type="text" value={resEduDates} onChange={(e) => setResEduDates(e.target.value)} placeholder="Dates" className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            </div>
            <input type="text" value={resSkills} onChange={(e) => setResSkills(e.target.value)} placeholder="Skills" className="w-full bg-black/50 border border-white/15 rounded-lg px-2.5 py-1.5 text-white" />
            <button type="button" onClick={handleCompileResume} disabled={isLoading} className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs py-2.5 rounded-xl cursor-pointer">
              {isLoading ? "Compiling Resume..." : "Compile ATS Resume & Preview PDF"}
            </button>
          </div>
          {afterPdfUrl && (
            <PdfBeforeAfter
              beforeUrl={null}
              beforeTitle="Resume Profile"
              beforeMeta={`${resName} • ${resRole}`}
              afterUrl={afterPdfUrl}
              afterMeta={afterPdfMeta}
            />
          )}
          {renderDownloadButtons("Download ATS Resume PDF")}
        </div>
      )}
    </div>
  );
}
