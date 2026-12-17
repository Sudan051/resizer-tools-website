"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Copy,
  Check,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Eye,
  Lock,
} from "lucide-react";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export interface ImageAssetMeta {
  url: string;
  sizeBytes: number;
  width: number;
  height: number;
  format: string;
}

interface ImageBeforeAfterProps {
  before: ImageAssetMeta;
  after?: ImageAssetMeta | null;
  beforeTitle?: string;
  afterTitle?: string;
  afterPlaceholder?: string;
}

export function ImageBeforeAfter({
  before,
  after,
  beforeTitle = "Before (Original)",
  afterTitle = "After (Preview)",
  afterPlaceholder = "Adjust settings above and click Process to inspect output before downloading.",
}: ImageBeforeAfterProps) {
  const [sliderMode, setSliderMode] = useState(false);
  const [splitPct, setSplitPct] = useState(50);

  let diffBadge: { text: string; tone: "emerald" | "amber" | "gold" } | null = null;
  if (after && before.sizeBytes > 0) {
    const pct = ((after.sizeBytes - before.sizeBytes) / before.sizeBytes) * 100;
    if (pct <= -1) {
      diffBadge = { text: `${Math.abs(pct).toFixed(1)}% Smaller`, tone: "emerald" };
    } else if (pct >= 1) {
      diffBadge = { text: `+${pct.toFixed(1)}% Size`, tone: "amber" };
    } else {
      diffBadge = { text: "Same Size", tone: "gold" };
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-mono uppercase tracking-wider text-brand-gold font-bold flex items-center gap-1.5">
          <Eye className="w-4 h-4" /> Before &amp; After Preview
        </span>
        <div className="flex items-center gap-2">
          {diffBadge && (
            <span
              className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                diffBadge.tone === "emerald"
                  ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-400"
                  : diffBadge.tone === "amber"
                  ? "bg-amber-500/15 border-amber-500/35 text-amber-300"
                  : "bg-brand-gold/15 border-brand-gold/35 text-brand-gold"
              }`}
            >
              {diffBadge.text}
            </span>
          )}
          {after && (
            <button
              type="button"
              onClick={() => setSliderMode((s) => !s)}
              className="text-xs font-mono font-semibold px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-200 cursor-pointer transition-colors"
            >
              {sliderMode ? "Side-by-Side View" : "Split Slider Compare"}
            </button>
          )}
        </div>
      </div>

      {sliderMode && after ? (
        <div className="bg-black/50 border border-white/10 rounded-2xl p-3 space-y-2.5">
          <div className="relative w-full max-h-72 overflow-hidden rounded-xl border border-white/10 bg-[#18181b] flex items-center justify-center select-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={before.url}
              alt="Before Original"
              className="max-h-72 w-auto object-contain mx-auto opacity-100"
            />
            <div
              className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none"
              style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={after.url}
                alt="After Output"
                className="max-h-72 w-auto object-contain mx-auto"
              />
            </div>
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-brand-gold shadow-[0_0_8px_rgba(212,175,55,0.9)] pointer-events-none"
              style={{ left: `${splitPct}%` }}
            />
            <span className="absolute top-2 left-2 text-xs font-mono font-semibold bg-black/75 text-white px-2.5 py-0.5 rounded border border-white/10">
              OLD ({formatBytes(before.sizeBytes)})
            </span>
            <span className="absolute top-2 right-2 text-xs font-mono bg-brand-gold text-black font-bold px-2.5 py-0.5 rounded">
              NEW ({formatBytes(after.sizeBytes)})
            </span>
          </div>
          <div className="flex items-center gap-3 px-1">
            <span className="text-xs font-mono font-semibold text-neutral-300">Old</span>
            <input
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              aria-label="Compare before and after image slider"
              className="w-full accent-brand-gold cursor-pointer"
            />
            <span className="text-xs font-mono font-bold text-brand-gold">New</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* BEFORE */}
          <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-200 font-bold uppercase">{beforeTitle}</span>
              <span className="px-2 py-0.5 rounded bg-white/5 text-neutral-300 font-semibold">
                {before.format}
              </span>
            </div>
            <div
              className="h-44 rounded-xl border border-white/10 flex items-center justify-center overflow-hidden p-2 bg-black/40"
              style={{
                backgroundImage:
                  "linear-gradient(45deg, rgba(148, 163, 184, 0.14) 25%, transparent 25%, transparent 50%, rgba(148, 163, 184, 0.14) 50%, rgba(148, 163, 184, 0.14) 75%, transparent 75%, transparent 100%)",
                backgroundSize: "16px 16px",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={before.url}
                alt={beforeTitle}
                className="max-h-40 w-auto object-contain rounded"
              />
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-neutral-300 pt-1.5 border-t border-white/5">
              <span>
                {before.width > 0 ? `${before.width} × ${before.height} px` : "Dimensions loaded"}
              </span>
              <span className="text-white font-bold">{formatBytes(before.sizeBytes)}</span>
            </div>
          </div>

          {/* AFTER */}
          <div
            className={`bg-black/40 rounded-2xl p-3.5 flex flex-col justify-between space-y-2.5 border ${
              after ? "border-brand-gold/40" : "border-white/10 border-dashed"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-brand-gold font-bold uppercase">{afterTitle}</span>
              {after && (
                <span className="px-2 py-0.5 rounded bg-brand-gold/15 text-brand-gold font-bold">
                  {after.format}
                </span>
              )}
            </div>
            {after ? (
              <>
                <div
                  className="h-44 rounded-xl border border-white/10 flex items-center justify-center overflow-hidden p-2 bg-black/40"
                  style={{
                    backgroundImage:
                      "linear-gradient(45deg, rgba(148, 163, 184, 0.14) 25%, transparent 25%, transparent 50%, rgba(148, 163, 184, 0.14) 50%, rgba(148, 163, 184, 0.14) 75%, transparent 75%, transparent 100%)",
                    backgroundSize: "16px 16px",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={after.url}
                    alt={afterTitle}
                    className="max-h-40 w-auto object-contain rounded"
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-neutral-300 pt-1.5 border-t border-white/5">
                  <span>
                    {after.width > 0 ? `${after.width} × ${after.height} px` : "Ready"}
                  </span>
                  <span className="text-emerald-400 font-bold">{formatBytes(after.sizeBytes)}</span>
                </div>
              </>
            ) : (
              <div className="h-44 rounded-xl bg-white/[0.02] flex items-center justify-center p-4 text-center">
                <p className="text-xs text-neutral-300 leading-relaxed">{afterPlaceholder}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface PdfBeforeAfterProps {
  beforeUrl?: string | null;
  beforeTitle?: string;
  beforeMeta: string;
  afterUrl?: string | null;
  afterTitle?: string;
  afterMeta?: string;
  badgeText?: string | null;
  afterPlaceholder?: string;
  hideAfterIframeNotice?: string;
}

export function PdfBeforeAfter({
  beforeUrl,
  beforeTitle = "Before (Input PDF)",
  beforeMeta,
  afterUrl,
  afterTitle = "After (Output PDF Preview)",
  afterMeta,
  badgeText,
  afterPlaceholder = "Run the action above to preview your generated PDF before downloading.",
  hideAfterIframeNotice,
}: PdfBeforeAfterProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-mono uppercase tracking-wider text-brand-gold font-bold flex items-center gap-1.5">
          <Eye className="w-4 h-4" /> Before &amp; After PDF Preview
        </span>
        {badgeText && (
          <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
            {badgeText}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* BEFORE */}
        <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-neutral-200 font-bold uppercase">{beforeTitle}</span>
            {beforeUrl && (
              <a
                href={beforeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-300 hover:text-white inline-flex items-center gap-1 font-semibold"
              >
                Open <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
          {beforeUrl ? (
            <iframe
              src={`${beforeUrl}#toolbar=0&navpanes=0`}
              title={beforeTitle}
              className="w-full h-56 rounded-xl border border-white/10 bg-neutral-900"
            />
          ) : (
            <div className="h-56 rounded-xl border border-white/10 bg-white/[0.02] flex flex-col items-center justify-center p-4 text-center gap-2">
              <FileText className="w-7 h-7 text-brand-gold/75" />
              <p className="text-sm text-neutral-200 font-mono font-medium">{beforeMeta}</p>
            </div>
          )}
          <div className="text-xs font-mono text-neutral-300 pt-1.5 border-t border-white/5 flex items-center justify-between">
            <span className="truncate">{beforeMeta}</span>
            <ArrowRight className="w-3.5 h-3.5 text-brand-gold shrink-0 ml-2 hidden md:inline" />
          </div>
        </div>

        {/* AFTER */}
        <div
          className={`bg-black/40 rounded-2xl p-3.5 flex flex-col justify-between space-y-2 border ${
            afterUrl ? "border-brand-gold/40" : "border-white/10 border-dashed"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-brand-gold font-bold uppercase">{afterTitle}</span>
            {afterUrl && !hideAfterIframeNotice && (
              <a
                href={afterUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-gold hover:underline inline-flex items-center gap-1 font-semibold"
              >
                Full View <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {afterUrl ? (
            hideAfterIframeNotice ? (
              <div className="h-56 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex flex-col items-center justify-center p-4 text-center gap-2">
                <Lock className="w-8 h-8 text-emerald-400" />
                <p className="text-sm text-white font-semibold">Encrypted PDF Generated</p>
                <p className="text-xs text-neutral-300 leading-relaxed">
                  {hideAfterIframeNotice}
                </p>
              </div>
            ) : (
              <iframe
                src={`${afterUrl}#toolbar=0&navpanes=0`}
                title={afterTitle}
                className="w-full h-56 rounded-xl border border-white/10 bg-neutral-900"
              />
            )
          ) : (
            <div className="h-56 rounded-xl bg-white/[0.02] flex items-center justify-center p-4 text-center">
              <p className="text-xs text-neutral-300 leading-relaxed">{afterPlaceholder}</p>
            </div>
          )}

          <div className="text-xs font-mono text-emerald-400 font-semibold pt-1.5 border-t border-white/5 truncate">
            {afterMeta || "Waiting to process"}
          </div>
        </div>
      </div>
    </div>
  );
}

interface TextContentPreviewProps {
  title: string;
  subtitle: string;
  text: string;
}

export function TextContentPreview({
  title,
  subtitle,
  text,
}: TextContentPreviewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="bg-black/40 border border-brand-gold/30 rounded-2xl p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono uppercase text-brand-gold font-bold">{title}</p>
          <p className="text-xs font-mono text-neutral-300">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied" : "Copy All"}
        </button>
      </div>
      <pre className="max-h-60 overflow-auto rounded-xl bg-black/40 border border-white/10 p-3.5 text-xs font-mono text-neutral-200 whitespace-pre-wrap break-words leading-relaxed">
        {text || "(No text content found)"}
      </pre>
    </div>
  );
}

interface TablePreviewProps {
  title: string;
  subtitle: string;
  rows: string[][];
  maxPreviewRows?: number;
}

export function TableDataPreview({
  title,
  subtitle,
  rows,
  maxPreviewRows = 80,
}: TablePreviewProps) {
  if (!rows || rows.length === 0) return null;
  const displayRows = rows.slice(0, maxPreviewRows);
  const maxCols = Math.min(
    24,
    displayRows.reduce((m, r) => Math.max(m, r.length), 1)
  );

  return (
    <div className="bg-black/40 border border-brand-gold/30 rounded-2xl p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="w-4 h-4 text-brand-gold shrink-0" />
          <div>
            <p className="text-xs font-mono uppercase text-brand-gold font-bold">{title}</p>
            <p className="text-xs font-mono text-neutral-300">{subtitle}</p>
          </div>
        </div>
        {rows.length > maxPreviewRows && (
          <span className="text-xs font-mono font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded">
            Showing first {maxPreviewRows} of {rows.length} rows
          </span>
        )}
      </div>

      <div className="max-h-72 overflow-auto rounded-xl border border-white/10 bg-black/40">
        <table className="w-full text-left border-collapse text-xs font-mono">
          <tbody>
            {displayRows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={
                  rIdx === 0
                    ? "sticky-table-header font-bold sticky top-0 z-10 shadow-sm"
                    : rIdx % 2 === 0
                    ? "bg-white/[0.02] text-neutral-200"
                    : "text-neutral-200"
                }
              >
                <td className="px-2.5 py-2 border-b border-r border-white/10 text-[11px] text-neutral-400 select-none w-9 text-center font-semibold">
                  {rIdx + 1}
                </td>
                {Array.from({ length: maxCols }, (_, cIdx) => (
                  <td
                    key={cIdx}
                    className="px-3 py-2 border-b border-r border-white/10 whitespace-nowrap max-w-[240px] truncate"
                    title={row[cIdx] ?? ""}
                  >
                    {row[cIdx] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
