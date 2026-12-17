import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, Globe, ImageIcon, FileText, Zap, BookOpen } from "lucide-react";

export default function SiteFooter() {
  return (
    <footer className="bg-black text-white border-t border-white/10 py-16 px-6 relative z-10">
      <div className="max-w-7xl mx-auto space-y-12">
        
        {/* 5-Column Navigation Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-8 text-left">
          
          {/* Column 1: Brand & Philosophy */}
          <div className="space-y-4 sm:col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2.5 font-bold text-lg text-white">
              <Image 
                src="/logo.png" 
                alt="RT Smart Tools Logo" 
                width={28} 
                height={28} 
                className="rounded-lg border border-brand-gold/30 shadow-sm" 
              />
              <span className="bg-gradient-to-r from-white via-white to-brand-gold bg-clip-text text-transparent">
                Resizer Tools
              </span>
            </Link>
            <p className="text-sm text-neutral-300 font-normal leading-relaxed">
              Free, privacy-first web tools to edit PDFs, compress photos, generate QR codes, and create screenshots—processed 100% locally on your device.
            </p>
            <div className="space-y-2 pt-2 text-xs font-mono font-semibold text-neutral-300">
              <div className="flex items-center gap-2 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>Client-Side Engine Active</span>
              </div>
              <div className="flex items-center gap-1.5 text-brand-gold">
                <ShieldCheck className="w-4 h-4" />
                <span>Zero Server Uploads</span>
              </div>
            </div>
          </div>

          {/* Column 2: Popular Image Utilities */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-brand-gold" /> Image Utilities
            </h4>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              <li><Link href="/image-compressor" className="hover:text-brand-gold transition-colors">Image Compressor</Link></li>
              <li><Link href="/image-resizer" className="hover:text-brand-gold transition-colors">Image Resizer</Link></li>
              <li><Link href="/crop-image" className="hover:text-brand-gold transition-colors">Crop Image</Link></li>
              <li><Link href="/jpg-to-png" className="hover:text-brand-gold transition-colors">JPG to PNG</Link></li>
              <li><Link href="/png-to-jpg" className="hover:text-brand-gold transition-colors">PNG to JPG</Link></li>
              <li><Link href="/webp-to-jpg" className="hover:text-brand-gold transition-colors">WebP to JPG</Link></li>
              <li><Link href="/webp-to-png" className="hover:text-brand-gold transition-colors">WebP to PNG</Link></li>
              <li><Link href="/image-to-pdf" className="hover:text-brand-gold transition-colors">Image to PDF</Link></li>
              <li><Link href="/image-converter" className="hover:text-brand-gold transition-colors">Image Converter</Link></li>
              <li><Link href="/pdf-images" className="hover:text-brand-gold transition-colors">PDF to Image</Link></li>
              <li><Link href="/print-photo-sheet" className="hover:text-brand-gold transition-colors">Passport Photo Sheet</Link></li>
              <li><Link href="/id-photo-camera" className="hover:text-brand-gold transition-colors">ID Photo Camera</Link></li>
              <li><Link href="/document-scanner" className="hover:text-brand-gold transition-colors">Document Scanner</Link></li>
            </ul>
          </div>

          {/* Column 3: Advanced PDF Studio */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-gold" /> PDF Studio
            </h4>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              <li><Link href="/merge-pdf" className="hover:text-brand-gold transition-colors">Merge PDF Files</Link></li>
              <li><Link href="/pdf-to-word" className="hover:text-brand-gold transition-colors">PDF to Word</Link></li>
              <li><Link href="/pdf-to-excel" className="hover:text-brand-gold transition-colors">PDF to Excel</Link></li>
              <li><Link href="/word-to-pdf" className="hover:text-brand-gold transition-colors">Word to PDF</Link></li>
              <li><Link href="/excel-to-pdf" className="hover:text-brand-gold transition-colors">Excel to PDF</Link></li>
              <li><Link href="/pdf-to-text" className="hover:text-brand-gold transition-colors">PDF to Text</Link></li>
              <li><Link href="/text-to-pdf" className="hover:text-brand-gold transition-colors">Text to PDF</Link></li>
              <li><Link href="/pdf-maker" className="hover:text-brand-gold transition-colors">PDF Maker</Link></li>
              <li><Link href="/split-pdf" className="hover:text-brand-gold transition-colors">Split PDF Pages</Link></li>
              <li><Link href="/extract-pdf-pages" className="hover:text-brand-gold transition-colors">Extract PDF Pages</Link></li>
              <li><Link href="/reorder-pdf-pages" className="hover:text-brand-gold transition-colors">Reorder PDF Pages</Link></li>
              <li><Link href="/delete-pdf-pages" className="hover:text-brand-gold transition-colors">Delete PDF Pages</Link></li>
              <li><Link href="/pdf-reducer" className="hover:text-brand-gold transition-colors">PDF Reducer</Link></li>
              <li><Link href="/sign-pdf" className="hover:text-brand-gold transition-colors">Sign PDF Online</Link></li>
              <li><Link href="/protect-pdf" className="hover:text-brand-gold transition-colors">Protect PDF Password</Link></li>
              <li><Link href="/unlock-pdf" className="hover:text-brand-gold transition-colors">Unlock PDF Decrypt</Link></li>
              <li><Link href="/rotate-pdf-pages" className="hover:text-brand-gold transition-colors">Rotate PDF Pages</Link></li>
              <li><Link href="/resume-builder" className="hover:text-brand-gold transition-colors">ATS Resume Builder</Link></li>
              <li><Link href="/pdf-watermark" className="hover:text-brand-gold transition-colors">PDF Watermark</Link></li>
              <li><Link href="/pdf-page-numbers" className="hover:text-brand-gold transition-colors">Page Numbers</Link></li>
            </ul>
          </div>

          {/* Column 4: Generators & Productivity */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-brand-gold" /> Generators &amp; Tools
            </h4>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              <li><Link href="/barcode-generator" className="hover:text-brand-gold transition-colors">Barcode Generator</Link></li>
              <li><Link href="/password-generator" className="hover:text-brand-gold transition-colors">Password Generator</Link></li>
              <li><Link href="/shots" className="hover:text-brand-gold transition-colors font-semibold text-brand-gold">Screenshot Studio</Link></li>
              <li><Link href="/screenshot-generator" className="hover:text-brand-gold transition-colors">Screenshot Generator</Link></li>
              <li><Link href="/qr-code-generator" className="hover:text-brand-gold transition-colors">QR Code Generator</Link></li>
              <li><Link href="/qr-scanner" className="hover:text-brand-gold transition-colors">QR Matrix Scanner</Link></li>
              <li><Link href="/invoice-maker" className="hover:text-brand-gold transition-colors">Invoice Maker</Link></li>
              <li><Link href="/signature-creator" className="hover:text-brand-gold transition-colors">Signature Creator</Link></li>
              <li><Link href="/nfc-tools" className="hover:text-brand-gold transition-colors">Web NFC Studio</Link></li>
              <li><Link href="/card" className="hover:text-brand-gold transition-colors">Pro Membership</Link></li>
              <li><Link href="/app" className="hover:text-brand-gold transition-colors">Mobile iOS App</Link></li>
            </ul>
          </div>

          {/* Column 5: Knowledge Guides & Legal */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-brand-gold" /> Guides &amp; Legal
            </h4>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              <li><Link href="/about" className="hover:text-brand-gold transition-colors font-semibold text-brand-gold">About Us</Link></li>
              <li><Link href="/editorial" className="hover:text-brand-gold transition-colors font-semibold text-brand-gold">Editorial &amp; Testing Policy</Link></li>
              <li><Link href="/help" className="hover:text-brand-gold transition-colors font-semibold text-brand-gold">Help Center &amp; FAQ</Link></li>
              <li><Link href="/blog" className="text-brand-gold hover:underline font-semibold transition-colors">All Knowledge Guides &rarr;</Link></li>
              <li><Link href="/blog/image-compression-guide-2026" className="hover:text-brand-gold transition-colors">Image Compression 2026</Link></li>
              <li><Link href="/blog/client-side-pdf-security" className="hover:text-brand-gold transition-colors">Zero-Upload PDF Security</Link></li>
              <li><Link href="/blog/ats-resume-optimization-guide" className="hover:text-brand-gold transition-colors">ATS Resume Guide</Link></li>
              <li><Link href="/privacy" className="hover:text-brand-gold transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-brand-gold transition-colors">Terms of Service</Link></li>
              <li><Link href="/refund" className="hover:text-brand-gold transition-colors">Refund &amp; Cancellation</Link></li>
              <li><Link href="/contact" className="hover:text-brand-gold transition-colors">Contact &amp; Support</Link></li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar: Copyright, Language, System Badges */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-300 font-mono">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-neutral-200 text-xs">
              <Globe className="w-3.5 h-3.5 text-brand-gold" />
              <span>English (Global)</span>
            </div>
            <span>© {new Date().getFullYear()} Resizer Tools. All rights reserved.</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
            <Link href="/about" className="hover:text-brand-gold transition-colors">About</Link>
            <span className="text-white/20">•</span>
            <Link href="/editorial" className="hover:text-brand-gold transition-colors">Editorial</Link>
            <span className="text-white/20">•</span>
            <Link href="/help" className="hover:text-brand-gold transition-colors">Help</Link>
            <span className="text-white/20">•</span>
            <Link href="/privacy" className="hover:text-brand-gold transition-colors">Privacy</Link>
            <span className="text-white/20">•</span>
            <Link href="/terms" className="hover:text-brand-gold transition-colors">Terms</Link>
            <span className="text-white/20">•</span>
            <Link href="/contact" className="hover:text-brand-gold transition-colors">Support</Link>
            <span className="text-white/20">•</span>
            <span className="text-brand-gold font-semibold">WASM Client Sandbox</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
