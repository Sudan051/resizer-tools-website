"use client";
import { useState, useEffect, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  Download, Sliders, ShieldCheck, Smartphone,
  Briefcase, Cpu, Play, X, Sparkles, Check, Search, ChevronDown, Eye,
  FileText, ImageIcon, Lock, ArrowUpRight, WifiOff, Zap, Shield, BookOpen,
  RefreshCw
} from "lucide-react";
// CONFIGURATION KEYS (Replace with your actual keys)
const RAZORPAY_KEY_ID: string = "rzp_live_TFRpvE5UpoUDlC";

import { toolsData, categories, Tool, getToolSEOContent } from "../data/tools";
import SiteFooter from "./SiteFooter";
import ThemeToggle from "./ThemeToggle";
import UnifiedToolWorkspace from "./UnifiedToolWorkspace";

const realScreenshots = [
  { src: "/Home.png", headline: "Ultimate All-In-One Utilities", sub: "Image, PDF, QR, NFC Integrated" },
  { src: "/Pro.png", headline: "Unlock Full Productivity", sub: "Complete Pro Suite Features" },
  { src: "/ProtectPDF.png", headline: "Secure, Sign, & Master PDFs", sub: "Advanced Document Controls" },
  { src: "/QRPowerScan.png", headline: "QR Power: Scan & Design", sub: "Instant Code Generation" },
  { src: "/scan and Generate QR.png", headline: "Scan & Generate Instantly", sub: "Effortless Creation Loop" },
  { src: "/NFC Command.png", headline: "NFC Command & Smart Invoicing", sub: "Connect Seamlessly Everywhere" }
];

export default function WorkspaceHome({ initialToolId, isStandaloneToolPage = false }: { initialToolId?: string; isStandaloneToolPage?: boolean } = {}) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Form States for Rating and Feedback
  const [userName, setUserName] = useState("");
  const [rating, setRating] = useState(5);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  // Active tool selection (modal or standalone route)
  const [activeTool, setActiveTool] = useState<Tool | null>(() => {
    if (initialToolId) {
      const tool = toolsData.find(
        (t) =>
          t.slug === initialToolId ||
          t.id === initialToolId ||
          t.id.replace(/_/g, "-") === initialToolId ||
          t.id.replace(/-/g, "_") === initialToolId
      );
      if (tool) return tool as Tool;
    }
    return null;
  });
  const [showSubscription, setShowSubscription] = useState(false);
  const [manualSubscribed, setManualSubscribed] = useState(false);
  const storedSubscribed = useSyncExternalStore(
    (cb) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    },
    () => {
      try {
        return localStorage.getItem("resizer_pro_subscribed") === "true";
      } catch {
        return false;
      }
    },
    () => false
  );
  const isSubscribed = manualSubscribed || storedSubscribed;
  const setIsSubscribed = setManualSubscribed;
  const [paymentProgress, setPaymentProgress] = useState<string | null>(null);

  // PWA Deferred Prompt State
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPwaPrompt, setShowPwaPrompt] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPwaPrompt(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallPWA = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowPwaPrompt(false);
    }
    setDeferredPrompt(null);
  };

  const openToolModal = (tool: Tool) => {
    setActiveTool(tool);
  };

  const closeToolModal = () => {
    setActiveTool(null);
  };

  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "yearly">("yearly");

  // Load Razorpay Checkout Script on Mount
  useEffect(() => {
    const rzScript = document.createElement("script");
    rzScript.src = "https://checkout.razorpay.com/v1/checkout.js";
    rzScript.async = true;
    document.body.appendChild(rzScript);

    return () => {
      if (document.body.contains(rzScript)) {
        document.body.removeChild(rzScript);
      }
    };
  }, []);

  const handleRazorpaySubscription = (planType: "monthly" | "yearly") => {
    const priceText = planType === "monthly" ? "Monthly Plan (₹199)" : "Yearly Plan (₹999)";
    const amountVal = planType === "monthly" ? 19900 : 99900;
    const displayAmount = planType === "monthly" ? "199.00" : "999.00";

    if (RAZORPAY_KEY_ID === "rzp_test_mockkey12345") {
      setPaymentProgress("Initializing Razorpay checkout...");
      setTimeout(() => {
        setPaymentProgress("Connecting to secure payment gateway...");
      }, 600);
      setTimeout(() => {
        setPaymentProgress(`Processing test transaction of ₹${displayAmount}...`);
      }, 1300);
      setTimeout(() => {
        setPaymentProgress("Payment approved! Unlocking Resizer Tools Pro access...");
      }, 2000);
      setTimeout(() => {
        setIsSubscribed(true);
        localStorage.setItem("resizer_pro_subscribed", "true");
        setPaymentProgress(null);
        setShowSubscription(false);
        alert(`Subscription activated successfully! [TEST GATEWAY] - Plan: ${priceText}. Ads removed.`);
      }, 2700);
      return;
    }

    interface RazorpayResponse {
      razorpay_payment_id: string;
      razorpay_order_id?: string;
      razorpay_signature?: string;
    }

    interface RazorpayInstance {
      open: () => void;
    }

    interface WindowWithRazorpay {
      Razorpay: new (options: unknown) => RazorpayInstance;
    }

    const win = window as unknown as WindowWithRazorpay;
    if (!win.Razorpay) {
      alert("Razorpay SDK is still loading. Please try again in a moment.");
      return;
    }

    const options = {
      key: RAZORPAY_KEY_ID,
      amount: amountVal,
      currency: "INR",
      name: "Resizer Tools",
      description: `Premium Subscription - ${priceText}`,
      image: "/logo.png",
      handler: function (response: RazorpayResponse) {
        setIsSubscribed(true);
        localStorage.setItem("resizer_pro_subscribed", "true");
        setShowSubscription(false);
        alert(`Subscription activated successfully! Payment ID: ${response.razorpay_payment_id}. Ads removed.`);
      },
      prefill: {
        name: userName || "Premium User",
        email: "user@example.com",
      },
      theme: {
        color: "#D4AF37",
      },
    };

    try {
      const rzp = new win.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("Razorpay initiation failed:", err);
      alert("Failed to open Razorpay payment window. Please check if your Key ID is correct.");
    }
  };

  // Form Validation Logic
  const isFormValid = userName.trim() !== "" && feedbackMsg.trim() !== "";

  // Dynamic Mailto Builder
  const getMailtoString = () => {
    const subject = encodeURIComponent("Resizer Tools - User Feedback & Signal");
    const body = encodeURIComponent(
      `User Identifier: ${userName}\nRating: ${rating}/5 Stars\n\nFeedback / Message:\n${feedbackMsg}`
    );
    return `mailto:saurabhsudan051@gmail.com?subject=${subject}&body=${body}`;
  };

  if (isStandaloneToolPage && activeTool) {
    return (
      <div className="w-full max-w-4xl mx-auto py-2 px-4">
        <div className="bg-brand-obsidian/95 border border-brand-gold/30 rounded-3xl p-6 md:p-8 w-full relative overflow-hidden shadow-2xl flex flex-col min-h-[480px]">
          {/* Workspace Header */}
          <div className="flex items-center justify-between pb-4 border-b border-white/5 mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-brand-gold/10 border border-brand-gold/20 text-brand-gold rounded-lg">
                {activeTool.icon ? <activeTool.icon className="w-5 h-5" /> : <Sliders className="w-5 h-5" />}
              </div>
              <div className="text-left">
                <h3 className="text-xl font-bold text-white tracking-tight flex items-center gap-1.5">
                  {activeTool.title}
                </h3>
                <p className="text-sm text-neutral-300">{activeTool.subtitle || "Resizer Tools Standalone Workspace"}</p>
              </div>
            </div>
          </div>

          {/* Unified Interactive Workspace Body */}
          <div className="flex-1 space-y-6 text-left">
            <UnifiedToolWorkspace key={activeTool.id} tool={activeTool} />
          </div>
        </div>
      </div>
    );
  }

  const searchedTools = searchQuery.trim() === ""
    ? []
    : toolsData.filter((t) =>
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.subtitle ? t.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) : false) ||
        (t.desc ? t.desc.toLowerCase().includes(searchQuery.toLowerCase()) : false) ||
        t.id.toLowerCase().includes(searchQuery.toLowerCase())
      );

  return (
    <main className="min-h-screen bg-brand-black text-white selection:bg-brand-gold/30 selection:text-brand-gold-light relative">

      {/* 1. Navbar */}
      <motion.nav
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="fixed top-0 left-0 right-0 z-50 h-16 glass-panel border-b border-white/10 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-2 lg:gap-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-wide text-base lg:text-lg shrink-0 whitespace-nowrap">
          <Image
            src="/logo.png"
            alt="RT Smart Tools Logo"
            width={32}
            height={32}
            className="rounded-lg border border-brand-gold/30 shadow-sm shrink-0"
            priority
          />
          <span className="font-bold tracking-tight whitespace-nowrap">
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-brand-gold-light via-brand-gold to-brand-gold-dark font-black">RESIZER</span>{" "}
            <span className="text-white">TOOLS</span>
          </span>
        </Link>
        <div className="hidden md:flex items-center gap-2.5 lg:gap-3.5 xl:gap-5 text-xs xl:text-[13.5px] text-neutral-200 font-medium whitespace-nowrap min-w-0">
          {/* PDF Tools Dropdown */}
          <div className="relative group">
            <button className="flex items-center gap-1 hover:text-white transition-colors py-3 cursor-pointer whitespace-nowrap">
              PDF Tools <ChevronDown className="w-3.5 h-3.5 text-brand-gold shrink-0" />
            </button>
            <div className="absolute top-full left-0 w-72 max-h-[min(380px,68vh)] overflow-y-auto overscroll-contain dropdown-scroll bg-brand-obsidian border border-brand-gold/30 rounded-2xl px-3 pb-3 pt-0 shadow-2xl opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-200 flex flex-col gap-1 z-50">
              <div className="sticky top-0 z-10 bg-brand-obsidian pt-3 pb-2 mb-1 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-brand-gold flex items-center gap-1.5 font-bold"><FileText className="w-3.5 h-3.5" /> PDF Studio</span>
                <span className="text-[11px] font-mono text-neutral-400">Scroll ↓</span>
              </div>
              {[
                { id: "mrg_pdf", name: "Merge PDF Documents" },
                { id: "pdf_word", name: "PDF to Word (DOCX)" },
                { id: "pdf_excel", name: "PDF to Excel (Spreadsheet)" },
                { id: "word_pdf", name: "Word to PDF" },
                { id: "excel_pdf", name: "Excel to PDF" },
                { id: "pdf_txt", name: "PDF to Text (.txt)" },
                { id: "txt_pdf", name: "Text to PDF" },
                { id: "mk_pdf", name: "PDF Maker & Designer" },
                { id: "spl_pdf", name: "Split & Cut PDF" },
                { id: "red_pdf", name: "PDF Reducer / Compress" },
                { id: "del_pdf", name: "Delete PDF Pages" },
                { id: "ext_pdf", name: "Extract PDF Pages" },
                { id: "ord_pdf", name: "Reorder PDF Pages" },
                { id: "rot_pdf", name: "Rotate PDF Pages" },
                { id: "num_pdf", name: "Add Page Numbers" },
                { id: "wtrmk_pdf", name: "Add PDF Watermark" },
              ].map((item) => (
                <Link key={item.id} href={`/${toolsData.find((t) => t.id === item.id)?.slug || item.id}`} className="text-sm text-neutral-200 hover:text-brand-gold hover:bg-white/5 px-2.5 py-2 rounded-lg transition-colors flex items-center justify-between shrink-0">
                  <span>{item.name}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-brand-gold/70 shrink-0" />
                </Link>
              ))}
            </div>
          </div>

          {/* Image Tools Dropdown */}
          <div className="relative group">
            <button className="flex items-center gap-1 hover:text-white transition-colors py-3 cursor-pointer whitespace-nowrap">
              Image Tools <ChevronDown className="w-3.5 h-3.5 text-brand-gold shrink-0" />
            </button>
            <div className="absolute top-full left-0 w-72 max-h-[min(380px,68vh)] overflow-y-auto overscroll-contain dropdown-scroll bg-brand-obsidian border border-brand-gold/30 rounded-2xl px-3 pb-3 pt-0 shadow-2xl opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-200 flex flex-col gap-1 z-50">
              <div className="sticky top-0 z-10 bg-brand-obsidian pt-3 pb-2 mb-1 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-brand-gold flex items-center gap-1.5 font-bold"><ImageIcon className="w-3.5 h-3.5" /> Image Studio</span>
                <span className="text-[11px] font-mono text-neutral-400">11 Tools</span>
              </div>
              {[
                { id: "img_comp", name: "Compress Image" },
                { id: "img_res", name: "Resize Image" },
                { id: "crp_img", name: "Crop Image" },
                { id: "jpg_png", name: "JPG to PNG" },
                { id: "png_jpg", name: "PNG to JPG" },
                { id: "webp_jpg", name: "WebP to JPG" },
                { id: "webp_png", name: "WebP to PNG" },
                { id: "img_pdf", name: "Batch Images to PDF" },
                { id: "img_conv", name: "Format Converter" },
                { id: "prnt_sheet", name: "Passport Photo Sheet" },
                { id: "id_cam", name: "ID Photo Camera" },
              ].map((item) => (
                <Link key={item.id} href={`/${toolsData.find((t) => t.id === item.id)?.slug || item.id}`} className="text-sm text-neutral-200 hover:text-brand-gold hover:bg-white/5 px-2.5 py-2 rounded-lg transition-colors flex items-center justify-between shrink-0">
                  <span>{item.name}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-brand-gold/70 shrink-0" />
                </Link>
              ))}
            </div>
          </div>

          {/* Security & Studios Dropdown */}
          <div className="relative group">
            <button className="flex items-center gap-1 hover:text-white transition-colors py-3 cursor-pointer whitespace-nowrap">
              <span>Utilities<span className="hidden xl:inline"> &amp; Security</span></span> <ChevronDown className="w-3.5 h-3.5 text-brand-gold shrink-0" />
            </button>
            <div className="absolute top-full left-0 w-72 max-h-[min(380px,68vh)] overflow-y-auto overscroll-contain dropdown-scroll bg-brand-obsidian border border-brand-gold/30 rounded-2xl px-3 pb-3 pt-0 shadow-2xl opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-200 flex flex-col gap-1 z-50">
              <div className="sticky top-0 z-10 bg-brand-obsidian pt-3 pb-2 mb-1 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-brand-gold flex items-center gap-1.5 font-bold"><Lock className="w-3.5 h-3.5" /> Utilities &amp; Security</span>
                <span className="text-[11px] font-mono text-neutral-400">11 Tools</span>
              </div>
              {[
                { id: "bar_gen", name: "Barcode Generator" },
                { id: "pwd_gen", name: "Password Generator" },
                { id: "shot_gen", name: "App Store Screenshot Studio" },
                { id: "prt_pdf", name: "Protect PDF (Password)" },
                { id: "unl_pdf", name: "Unlock PDF Document" },
                { id: "sgn_pdf", name: "Sign PDF Document" },
                { id: "sig_cr", name: "Digital Signature Creator" },
                { id: "inv_mk", name: "Corporate Invoice Maker" },
                { id: "res_make", name: "ATS Resume Builder" },
                { id: "qr_scan", name: "QR Scanner" },
                { id: "nfc_tl", name: "NFC Tools" },
              ].map((item) => (
                <Link key={item.id} href={`/${toolsData.find((t) => t.id === item.id)?.slug || item.id}`} className="text-sm text-neutral-200 hover:text-brand-gold hover:bg-white/5 px-2.5 py-2 rounded-lg transition-colors flex items-center justify-between shrink-0">
                  <span>{item.name}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-brand-gold/70 shrink-0" />
                </Link>
              ))}
            </div>
          </div>

          <Link href="/blog" className="text-brand-gold hover:text-white font-semibold flex items-center gap-1 transition-colors whitespace-nowrap">Blog</Link>
          <Link href="/about" className="hover:text-white transition-colors hidden lg:inline-block whitespace-nowrap">About</Link>
          <Link href="/editorial" className="hover:text-white transition-colors hidden xl:inline-block whitespace-nowrap">Editorial</Link>
          <Link href="/help" className="hover:text-white transition-colors whitespace-nowrap">Help</Link>
          <a href="#our-apps" className="hover:text-white transition-colors hidden 2xl:inline-block whitespace-nowrap">Our Apps</a>
          <button onClick={() => setShowSubscription(true)} className="hover:text-white text-brand-gold font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"><Sparkles className="w-3.5 h-3.5 shrink-0" /> <span><span className="hidden lg:inline">Unlock </span>Pro</span></button>
        </div>
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <ThemeToggle />
          <button onClick={() => openToolModal({ id: "app_download", title: "Download Resizer Tools App", isAppDownload: true })} className="flex items-center gap-1.5 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-semibold text-xs xl:text-sm px-3 sm:px-3.5 py-2 rounded-full shadow-premium-gold hover:scale-105 transition-transform cursor-pointer whitespace-nowrap shrink-0">
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] shrink-0" /> <span className="hidden sm:inline">Download</span> App
          </button>
        </div>
        </div>
      </motion.nav>

      {/* 2. Hero Section Styled After Official Brand Banner */}
      <section className="relative pt-24 pb-12 px-4 sm:px-6 flex flex-col items-center text-center overflow-hidden">
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-brand-gold/10 rounded-full blur-[140px] pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="dark-banner-card w-full max-w-5xl rounded-3xl bg-gradient-to-b from-[#181818]/95 via-[#101010]/98 to-black border border-brand-gold/35 p-6 sm:p-10 shadow-[0_20px_60px_-15px_rgba(212,175,55,0.25)] backdrop-blur-xl relative overflow-hidden mb-8"
        >
          <div className="absolute -top-20 -right-20 w-80 h-80 bg-brand-gold/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-60 h-60 bg-brand-gold/5 rounded-full blur-2xl pointer-events-none" />

          <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12 relative z-10">
            <motion.div
              whileHover={{ scale: 1.03 }}
              transition={{ duration: 0.3 }}
              className="relative shrink-0"
            >
              <div className="absolute -inset-2 bg-gradient-to-r from-brand-gold-light via-brand-gold to-brand-gold-dark rounded-[38px] blur-md opacity-40 animate-gold-glow" />
              <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-[32px] overflow-hidden border-2 border-brand-gold/60 shadow-2xl bg-black">
                <Image
                  src="/logo.png"
                  alt="RT Smart Tools Official App Icon"
                  width={200}
                  height={200}
                  priority
                  className="w-full h-full object-cover"
                />
              </div>
            </motion.div>

            <div className="text-center md:text-left space-y-3 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-gold/15 border border-brand-gold/35 text-[11px] font-mono font-bold tracking-widest text-brand-gold uppercase">
                <ShieldCheck className="w-3.5 h-3.5" /> 100% Client-Side Engine
              </div>

              <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight uppercase leading-none">
                <span className="bg-clip-text text-transparent bg-gradient-to-b from-[#FFF6CC] via-[#D4AF37] to-[#996515] drop-shadow-[0_2px_12px_rgba(212,175,55,0.35)]">
                  RESIZER TOOLS
                </span>
              </h1>

              <p className="text-sm sm:text-lg font-bold tracking-[0.22em] text-white uppercase font-mono" style={{ color: "#FFFFFF" }}>
                PDF <span className="text-brand-gold">•</span> IMAGE <span className="text-brand-gold">•</span> CONVERT <span className="text-brand-gold">•</span> UTILITIES
              </p>

              <p className="text-sm sm:text-base text-neutral-200 font-normal tracking-wide" style={{ color: "#E2E8F0" }}>
                Secure, smart, and easy to use. <span className="text-white font-semibold" style={{ color: "#FFFFFF" }}>100% free with zero server uploads.</span>
              </p>

              <div className="grid grid-cols-4 gap-2.5 pt-3">
                {[
                  { label: "PDF Tools", id: "pdf", icon: FileText },
                  { label: "Image Tools", id: "image", icon: ImageIcon },
                  { label: "Converters", id: "converter", icon: RefreshCw },
                  { label: "Smart Tools", id: "generator", icon: Zap }
                ].map((pillar) => (
                  <button
                    key={pillar.id}
                    onClick={() => { setActiveCategory(pillar.id); setSearchQuery(""); }}
                    className="p-2.5 sm:p-3 rounded-xl bg-white/[0.04] border border-brand-gold/30 hover:border-brand-gold hover:bg-brand-gold/15 transition-all flex flex-col items-center justify-center gap-1.5 group cursor-pointer"
                    style={{ backgroundColor: "rgba(255, 255, 255, 0.04)", borderColor: "rgba(212, 175, 55, 0.35)" }}
                  >
                    <pillar.icon className="w-4 h-4 sm:w-5 sm:h-5 text-brand-gold group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-mono font-bold text-white group-hover:text-brand-gold-light tracking-tight" style={{ color: "#FFFFFF" }}>{pillar.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* INSTANT LIVE SEARCH BAR */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="w-full max-w-2xl mx-auto relative z-20">
          <div className="relative flex items-center">
            <Search className="w-5 h-5 text-brand-gold absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 41+ tools (e.g. Compress Image, PDF to Word, Merge PDF, Barcode)..."
              className="w-full bg-brand-obsidian/90 border border-brand-gold/40 focus:border-brand-gold rounded-2xl pl-12 pr-24 py-4 text-base text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand-gold/30 shadow-2xl backdrop-blur-xl transition-all"
            />
            {searchQuery ? (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-4 text-brand-gold hover:text-white text-xs font-mono font-semibold bg-brand-gold/15 border border-brand-gold/30 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
              >
                Clear ✕
              </button>
            ) : (
              <span className="absolute right-4 text-xs font-mono font-semibold text-neutral-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg">
                41 Tools
              </span>
            )}
          </div>
        </motion.div>

        {/* Quick Category Access Pills */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="mt-6 flex flex-wrap justify-center gap-2.5">
          {categories.map((cat) => (
            <a
              key={cat.id}
              href="#studio"
              onClick={() => { setActiveCategory(cat.id); setSearchQuery(""); }}
              className={`px-4 py-2 rounded-full text-sm font-medium tracking-wide transition-all cursor-pointer border ${
                cat.id === "all"
                  ? "bg-brand-gold/15 border-brand-gold/35 text-brand-gold font-semibold hover:bg-brand-gold hover:text-black"
                  : "bg-white/[0.03] border-white/10 text-neutral-200 hover:text-white hover:border-brand-gold/35"
              }`}
            >
              {cat.label}
            </a>
          ))}
        </motion.div>
      </section>

      {/* How It Works - 3-Step Visual Section */}
      <section className="py-20 px-6 max-w-6xl mx-auto border-t border-white/5">
        <div className="text-center mb-14">
          <p className="text-brand-gold font-mono tracking-widest text-xs uppercase mb-2 font-bold">Simple, Fast, Private</p>
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">How Resizer Tools Works</h2>
          <p className="text-neutral-300 mt-4 max-w-2xl mx-auto text-base font-normal leading-relaxed">
            Unlike traditional online converters that upload your sensitive files to remote cloud servers, Resizer Tools processes everything directly inside your web browser. Your documents, images, and PDFs never leave your device.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              step: "01",
              title: "Select Your File",
              desc: "Choose any PDF, image, or document from your computer. Drag and drop or click to browse. Resizer Tools supports JPG, PNG, WebP, PDF, Word, Excel, and many more formats. There is no file size limit and no registration required."
            },
            {
              step: "02",
              title: "Process Locally in Browser",
              desc: "Your file is processed entirely inside your browser using modern JavaScript APIs like Canvas, PDF-lib, and WebCrypto. Nothing is uploaded to any server. The processing happens on your own device hardware, which means faster results and complete privacy."
            },
            {
              step: "03",
              title: "Download Your Result",
              desc: "Once processing is complete, inspect the live Before & After preview and download your output file instantly. No watermarks, no email required, no daily limits."
            }
          ].map((item) => (
            <div key={item.step} className="relative bg-white/[0.02] border border-white/5 rounded-2xl p-6 hover:border-brand-gold/30 transition-all group">
              <div className="text-4xl font-black text-brand-gold/25 font-mono mb-4 group-hover:text-brand-gold/50 transition-colors">{item.step}</div>
              <h3 className="text-xl font-bold text-white mb-3">{item.title}</h3>
              <p className="text-sm sm:text-base text-neutral-300 font-normal leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="text-base text-neutral-300 font-normal leading-relaxed max-w-3xl mx-auto">
            Resizer Tools is built with a privacy-first philosophy. Every single tool on our platform runs 100% client-side, meaning your files are never transmitted over the internet. We use browser-native technologies including the HTML5 Canvas API for image manipulation, PDF-lib for PDF operations, and the Web Crypto API for secure encryption. This approach eliminates upload waiting times, removes server dependency, and ensures your confidential documents remain on your device at all times.
          </p>
        </div>
      </section>

      {/* Our Commitment to Quality Content */}
      <section className="py-16 px-6 max-w-5xl mx-auto border-t border-white/5">
        <div className="text-center mb-10">
          <p className="text-brand-gold font-mono tracking-widest text-xs uppercase mb-2 font-bold">Expert-Built Tools</p>
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Built for Real People, Not Just Algorithms</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-brand-gold" /> Original Educational Guides
            </h3>
            <p className="text-sm sm:text-base text-neutral-300 font-normal leading-relaxed">
              Every article in our knowledge base is written by our development team from firsthand experience building browser-native tools. We cover practical topics like image format comparisons, PDF security best practices, and social media sizing guides with real-world examples and tested recommendations.
            </p>
          </div>
          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-brand-gold" /> Verified Tool Accuracy
            </h3>
            <p className="text-sm sm:text-base text-neutral-300 font-normal leading-relaxed">
              Each tool undergoes testing across Chrome, Firefox, Safari, and Edge browsers on both desktop and mobile devices. We verify output quality, file integrity, and live previews before downloads so users get exact, reliable results every time.
            </p>
          </div>
          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Eye className="w-4 h-4 text-brand-gold" /> Transparent Privacy Model
            </h3>
            <p className="text-sm sm:text-base text-neutral-300 font-normal leading-relaxed">
              We believe users deserve to know exactly how their data is handled. Our tools are open about their architecture: no hidden server calls, no analytics on file content, no third-party data sharing. Your browser is the processor, and your device is the storage.
            </p>
          </div>
          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-brand-gold" /> Regular Updates and Maintenance
            </h3>
            <p className="text-sm sm:text-base text-neutral-300 font-normal leading-relaxed">
              Our toolset is actively maintained with ongoing content reviews, parser upgrades, and performance optimizations. We update our processing engines and expand our knowledge base with fresh guides to help users get the most from every tool.
            </p>
          </div>
        </div>
      </section>

      {/* Security Assurance Section */}
      <section className="py-12 px-6 max-w-5xl mx-auto">
        <div className="privacy-assurance-card relative rounded-3xl p-8 sm:p-10 md:p-12 overflow-hidden shadow-2xl flex flex-col lg:flex-row items-center justify-between gap-8 md:gap-10 border transition-all">
          <div className="absolute top-0 right-0 w-64 h-64 bg-brand-gold/10 rounded-full blur-3xl pointer-events-none" />
          <div className="space-y-5 text-left max-w-xl">
            <span className="privacy-card-badge inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-mono font-bold tracking-wider uppercase">
              <Shield className="w-4 h-4 text-brand-gold" /> Privacy First
            </span>
            <h2 className="privacy-card-heading text-2xl sm:text-3xl md:text-4xl lg:text-[38px] font-black tracking-tight leading-snug">
              Your Files Never Leave Your Device
            </h2>
            <p className="privacy-card-text text-base sm:text-lg md:text-xl leading-relaxed font-normal">
              Unlike typical online converters that upload your confidential files to remote servers, Resizer Tools works <strong className="font-bold underline decoration-brand-gold/60 underline-offset-4">100% locally in your browser memory</strong>. Faster processing, zero upload waits, and complete data privacy.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full lg:w-auto shrink-0">
            <div className="privacy-card-sub rounded-2xl p-6 text-left flex flex-col justify-between sm:w-[230px]">
              <WifiOff className="w-7 h-7 text-brand-gold mb-3" />
              <h3 className="privacy-card-subtitle text-sm sm:text-base font-bold uppercase tracking-wider">Works Offline</h3>
              <p className="privacy-card-subdesc text-xs sm:text-sm mt-2 leading-relaxed font-medium">Disconnect your internet and keep editing, compressing, or watermarking files without interruption.</p>
            </div>
            <div className="privacy-card-sub rounded-2xl p-6 text-left flex flex-col justify-between sm:w-[230px]">
              <Zap className="w-7 h-7 text-brand-gold mb-3" />
              <h3 className="privacy-card-subtitle text-sm sm:text-base font-bold uppercase tracking-wider">Zero Upload Lag</h3>
              <p className="privacy-card-subdesc text-xs sm:text-sm mt-2 leading-relaxed font-medium">No waiting for slow uploads. Process your documents and photos instantly using your own device hardware.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Workspace Directory Grid with Organized Studio Sections */}
      <section id="studio" className="py-16 px-6 max-w-6xl mx-auto scroll-mt-16">
        <div className="text-center mb-12">
          <p className="text-brand-gold font-mono tracking-widest text-xs uppercase mb-2 font-bold">Organized Utility Hub</p>
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">Browse Free Web PDF &amp; Image Tools</h2>
          <p className="text-neutral-300 mt-3 max-w-lg mx-auto text-base font-normal">Every tool runs 100% locally inside your browser memory. Zero server uploads.</p>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap justify-center gap-2 mb-12 bg-white/[0.02] p-2 rounded-full border border-white/10 max-w-3xl mx-auto backdrop-blur-md">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => { setActiveCategory(cat.id); setSearchQuery(""); }}
              className={`px-4 py-2 rounded-full text-sm font-medium tracking-wide transition-all cursor-pointer ${
                activeCategory === cat.id && !searchQuery
                  ? "bg-brand-gold text-black shadow-lg font-bold"
                  : "text-neutral-200 hover:text-white"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {searchQuery.trim() !== "" ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                <Search className="w-5 h-5 text-brand-gold" /> Search Results ({searchedTools.length})
              </h3>
              <span className="text-sm font-mono text-brand-gold font-semibold">Matching &quot;{searchQuery}&quot;</span>
            </div>
            {searchedTools.length === 0 ? (
              <div className="text-center py-16 bg-white/[0.01] border border-white/5 rounded-3xl">
                <p className="text-neutral-300 text-base">No tools found matching &quot;{searchQuery}&quot;.</p>
                <button onClick={() => setSearchQuery("")} className="mt-3 text-sm font-mono text-brand-gold hover:underline font-semibold">Clear Search Filter</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {searchedTools.map((tool) => (
                  <Link key={tool.id} href={`/${tool.slug}`} className="block group h-full">
                    <motion.div
                      whileHover={{ y: -6, borderColor: "rgba(212, 175, 55, 0.4)" }}
                      className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 transition-all group-hover:border-brand-gold/40 relative overflow-hidden flex flex-col justify-between cursor-pointer h-full"
                    >
                      <div>
                        <div className="flex items-center gap-4 mb-4">
                          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-brand-gold group-hover:bg-gradient-to-r group-hover:from-brand-gold group-hover:to-brand-gold-dark group-hover:text-black transition-all duration-300">
                            <tool.icon className="w-5 h-5 stroke-[2]" />
                          </div>
                          <div>
                            <h4 className="text-lg font-bold text-white tracking-tight group-hover:text-brand-gold-light transition-colors">{tool.title}</h4>
                            <p className="text-xs text-brand-muted font-semibold tracking-wide">{tool.subtitle}</p>
                          </div>
                        </div>
                        <p className="text-sm text-neutral-300 font-normal leading-relaxed border-t border-white/5 pt-3 group-hover:text-white transition-colors">
                          {tool.desc}
                        </p>
                      </div>
                    </motion.div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-16">
            {/* SECTION 1: PDF Tools */}
            {(activeCategory === "all" || activeCategory === "pdf") && (
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div>
                    <h3 className="text-2xl font-bold text-white flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-brand-gold/10 border border-brand-gold/20 text-brand-gold flex items-center justify-center"><FileText className="w-5 h-5" /></span>
                      PDF Tools
                    </h3>
                    <p className="text-sm text-neutral-300 mt-1.5 font-normal">Compress, merge, split, extract, rotate, and manage PDF documents easily online.</p>
                  </div>
                  <span className="text-xs font-mono bg-brand-gold/10 text-brand-gold border border-brand-gold/20 px-3.5 py-1.5 rounded-full font-bold flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> Client-Side PDF Engine
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {toolsData.filter((t) => t.category === "pdf").map((tool) => (
                    <Link key={tool.id} href={`/${tool.slug}`} className="block group h-full">
                      <motion.div
                        whileHover={{ y: -6, borderColor: "rgba(212, 175, 55, 0.4)", boxShadow: "0 12px 30px -10px rgba(212, 175, 55, 0.25)" }}
                        transition={{ duration: 0.25 }}
                        className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 transition-all group-hover:border-brand-gold/40 relative overflow-hidden flex flex-col justify-between cursor-pointer h-full"
                      >
                        <div>
                          <div className="flex items-center gap-4 mb-4">
                            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-brand-gold group-hover:bg-gradient-to-r group-hover:from-brand-gold group-hover:to-brand-gold-dark group-hover:text-black transition-all duration-300">
                              <tool.icon className="w-5 h-5 stroke-[2]" />
                            </div>
                            <div>
                              <h4 className="text-lg font-bold text-white tracking-tight group-hover:text-brand-gold-light transition-colors">{tool.title}</h4>
                              <p className="text-xs text-brand-muted font-semibold tracking-wide">{tool.subtitle}</p>
                            </div>
                          </div>
                          <p className="text-sm text-neutral-300 font-normal leading-relaxed border-t border-white/5 pt-3 group-hover:text-white transition-colors">
                            {tool.desc}
                          </p>
                        </div>
                      </motion.div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 2: Image Tools */}
            {(activeCategory === "all" || activeCategory === "image") && (
              <div className="space-y-6 pt-6">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div>
                    <h3 className="text-2xl font-bold text-white flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center"><ImageIcon className="w-5 h-5" /></span>
                      Image Tools
                    </h3>
                    <p className="text-sm text-neutral-300 mt-1.5 font-normal">Compress, resize, crop, and convert image formats with live before and after previews.</p>
                  </div>
                  <span className="text-xs font-mono bg-blue-500/10 text-blue-400 border border-blue-500/20 px-3.5 py-1.5 rounded-full font-bold flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" /> Web Canvas Engine
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {toolsData.filter((t) => t.category === "image").map((tool) => (
                    <Link key={tool.id} href={`/${tool.slug}`} className="block group h-full">
                      <motion.div
                        whileHover={{ y: -6, borderColor: "rgba(56, 189, 248, 0.4)", boxShadow: "0 12px 30px -10px rgba(56, 189, 248, 0.2)" }}
                        transition={{ duration: 0.25 }}
                        className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 transition-all group-hover:border-blue-400/40 relative overflow-hidden flex flex-col justify-between cursor-pointer h-full"
                      >
                        <div>
                          <div className="flex items-center gap-4 mb-4">
                            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-blue-400 group-hover:bg-gradient-to-r group-hover:from-blue-400 group-hover:to-blue-600 group-hover:text-black transition-all duration-300">
                              <tool.icon className="w-5 h-5 stroke-[2]" />
                            </div>
                            <div>
                              <h4 className="text-lg font-bold text-white tracking-tight group-hover:text-blue-300 transition-colors">{tool.title}</h4>
                              <p className="text-xs text-brand-muted font-semibold tracking-wide">{tool.subtitle}</p>
                            </div>
                          </div>
                          <p className="text-sm text-neutral-300 font-normal leading-relaxed border-t border-white/5 pt-3 group-hover:text-white transition-colors">
                            {tool.desc}
                          </p>
                        </div>
                      </motion.div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 3: Converter Tools */}
            {(activeCategory === "all" || activeCategory === "converter") && (
              <div className="space-y-6 pt-6">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div>
                    <h3 className="text-2xl font-bold text-white flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center"><RefreshCw className="w-5 h-5" /></span>
                      Converter Tools
                    </h3>
                    <p className="text-sm text-neutral-300 mt-1.5 font-normal">Convert seamlessly between PDF, Word, Excel, JPG, PNG, and Text files online.</p>
                  </div>
                  <span className="text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3.5 py-1.5 rounded-full font-bold flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" /> Multi-Format Engine
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {toolsData.filter((t) => t.category === "converter").map((tool) => (
                    <Link key={tool.id} href={`/${tool.slug}`} className="block group h-full">
                      <motion.div
                        whileHover={{ y: -6, borderColor: "rgba(74, 222, 128, 0.4)", boxShadow: "0 12px 30px -10px rgba(74, 222, 128, 0.2)" }}
                        transition={{ duration: 0.25 }}
                        className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 transition-all group-hover:border-emerald-400/40 relative overflow-hidden flex flex-col justify-between cursor-pointer h-full"
                      >
                        <div>
                          <div className="flex items-center gap-4 mb-4">
                            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-emerald-400 group-hover:bg-gradient-to-r group-hover:from-emerald-400 group-hover:to-emerald-600 group-hover:text-black transition-all duration-300">
                              <tool.icon className="w-5 h-5 stroke-[2]" />
                            </div>
                            <div>
                              <h4 className="text-lg font-bold text-white tracking-tight group-hover:text-emerald-300 transition-colors">{tool.title}</h4>
                              <p className="text-xs text-brand-muted font-semibold tracking-wide">{tool.subtitle}</p>
                            </div>
                          </div>
                          <p className="text-sm text-neutral-300 font-normal leading-relaxed border-t border-white/5 pt-3 group-hover:text-white transition-colors">
                            {tool.desc}
                          </p>
                        </div>
                      </motion.div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 4: Generators, Utilities & Scanners */}
            {(activeCategory === "all" || activeCategory === "generator" || activeCategory === "scanner" || activeCategory === "nfc") && (
              <div className="space-y-6 pt-6">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div>
                    <h3 className="text-2xl font-bold text-white flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center"><Zap className="w-5 h-5" /></span>
                      Generators &amp; Smart Utilities
                    </h3>
                    <p className="text-sm text-neutral-300 mt-1.5 font-normal">Generate barcodes, passwords, QR codes, signatures, and App Store screenshots.</p>
                  </div>
                  <span className="text-xs font-mono bg-purple-500/10 text-purple-400 border border-purple-500/20 px-3.5 py-1.5 rounded-full font-bold flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" /> Smart Utilities
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {toolsData.filter((t) => ["generator", "scanner", "nfc"].includes(t.category || "")).map((tool) => (
                    <Link key={tool.id} href={`/${tool.slug}`} className="block group h-full">
                      <motion.div
                        whileHover={{ y: -6, borderColor: "rgba(168, 85, 247, 0.4)", boxShadow: "0 12px 30px -10px rgba(168, 85, 247, 0.2)" }}
                        transition={{ duration: 0.25 }}
                        className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 transition-all group-hover:border-purple-400/40 relative overflow-hidden flex flex-col justify-between cursor-pointer h-full"
                      >
                        <div>
                          <div className="flex items-center gap-4 mb-4">
                            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-purple-400 group-hover:bg-gradient-to-r group-hover:from-purple-400 group-hover:to-purple-600 group-hover:text-black transition-all duration-300">
                              <tool.icon className="w-5 h-5 stroke-[2]" />
                            </div>
                            <div>
                              <h4 className="text-lg font-bold text-white tracking-tight group-hover:text-purple-300 transition-colors">{tool.title}</h4>
                              <p className="text-xs text-brand-muted font-semibold tracking-wide">{tool.subtitle}</p>
                            </div>
                          </div>
                          <p className="text-sm text-neutral-300 font-normal leading-relaxed border-t border-white/5 pt-3 group-hover:text-white transition-colors">
                            {tool.desc}
                          </p>
                        </div>
                      </motion.div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* High-Speed Client-Side Trust & Feature Section */}
      <section className="py-20 px-6 max-w-6xl mx-auto border-t border-white/5">
        <div className="text-center mb-16 space-y-3">
          <p className="text-brand-gold font-mono tracking-widest text-xs uppercase font-bold">Fast, Private &amp; Free</p>
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">The Fastest Tool for File Processing</h2>
          <p className="text-neutral-300 max-w-2xl mx-auto text-base sm:text-lg font-normal leading-relaxed">
            Whether you&apos;re looking to convert, compress, edit, or generate files, you&apos;ll find the perfect solution on Resizer Tools — processed 100% locally on your device.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 hover:border-brand-gold/30 transition-all text-left space-y-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 text-brand-gold flex items-center justify-center">
              <Zap className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Lightning Fast File Processing</h3>
            <p className="text-sm text-neutral-300 font-normal leading-relaxed">
              Experience a new level of speed and efficiency. All tools execute directly in your browser memory using your local hardware, with zero waiting in server queues.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 hover:border-brand-gold/30 transition-all text-left space-y-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Secure Handling &amp; Data Privacy</h3>
            <p className="text-sm text-neutral-300 font-normal leading-relaxed">
              Protect your files and ensure data privacy. While other tools upload your files to remote servers, your files never leave your device on Resizer Tools.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 hover:border-brand-gold/30 transition-all text-left space-y-3">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Multi-Format File Support</h3>
            <p className="text-sm text-neutral-300 font-normal leading-relaxed">
              Support for a wide range of formats: PDF, Word, Excel, JPG, PNG, WebP, Text, QR Codes, and Barcodes for seamless everyday productivity.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-brand-obsidian/40 border border-white/5 hover:border-brand-gold/30 transition-all text-left space-y-3">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">100% Free Core Utilities</h3>
            <p className="text-sm text-neutral-300 font-normal leading-relaxed">
              All {toolsData.length} web utilities are completely free to run without mandatory registration, daily file quotas, or forced output watermarks.
            </p>
          </div>
        </div>

        <div className="mt-16 pt-12 border-t border-white/5">
          <div className="text-center mb-10 space-y-2">
            <h3 className="text-2xl md:text-3xl font-bold tracking-tight text-white">Why Choose Resizer Tools?</h3>
            <p className="text-base text-neutral-300 font-normal">Simple, secure, and powerful tools built for everyone.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-brand-gold/25 transition-all text-left space-y-2.5">
              <h4 className="text-lg font-bold text-brand-gold flex items-center gap-2">
                <Zap className="w-4 h-4" /> Fast &amp; Powerful
              </h4>
              <p className="text-sm text-neutral-300 leading-relaxed font-normal">
                Our tool processing is powerful. It takes less time to perform any task on any tool because operations run directly in your local browser memory.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-emerald-500/25 transition-all text-left space-y-2.5">
              <h4 className="text-lg font-bold text-emerald-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" /> 100% Secure &amp; Private
              </h4>
              <p className="text-sm text-neutral-300 leading-relaxed font-normal">
                All files uploaded by you are processed in your local browser memory and never uploaded to remote servers. Total data privacy guaranteed.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-blue-500/25 transition-all text-left space-y-2.5">
              <h4 className="text-lg font-bold text-blue-400 flex items-center gap-2">
                <Sparkles className="w-4 h-4" /> User Friendly
              </h4>
              <p className="text-sm text-neutral-300 leading-relaxed font-normal">
                All tools are designed with live previews, before-and-after file size indicators, and simple controls.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Our Apps — Download Utilify Mobile */}
      <section id="our-apps" className="py-24 px-6 max-w-6xl mx-auto scroll-mt-16 border-t border-white/5">
        <div className="text-center mb-16">
          <p className="text-brand-gold font-mono tracking-widest text-xs uppercase mb-2 font-bold">Our Apps</p>
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">Download Resizer Tools — Your Offline Toolkit</h2>
          <p className="text-neutral-300 mt-3 max-w-2xl mx-auto text-base font-normal leading-relaxed">
            All {toolsData.length} tools available natively on your phone with offline support, NFC, and hardware-level security.
            No internet required — your files never leave your device.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center mb-20">
          <div className="flex justify-center">
            <div className="w-64 aspect-[1242/2688] bg-brand-obsidian rounded-[44px] p-2 border-[4px] border-white/10 shadow-2xl shadow-brand-gold/10 relative">
              <div className="absolute top-4 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-10" />
              <div className="w-full h-full bg-black/40 rounded-[34px] flex items-center justify-center overflow-hidden p-1 relative">
                <Image
                  src="/Home.png"
                  alt="Resizer Tools Mobile App — All-in-One Utility Dashboard"
                  width={280}
                  height={606}
                  className="w-full h-full object-fill rounded-[24px]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-4">
              {[
                { icon: Lock, title: "100% Offline Engine", desc: "Process images, PDFs, and documents without any internet connection. Your data stays on your device." },
                { icon: Zap, title: "Native Hardware Speed", desc: "Leverages your phone's GPU and CPU for instant processing — no server round-trips or upload waits." },
                { icon: Smartphone, title: "NFC & Deep OS Access", desc: "Read/Write NFC tags, scan documents with native camera, and access hardware features unavailable on web." },
                { icon: ShieldCheck, title: "Zero Data Collection", desc: "No analytics, no tracking, no ads in the app. Your files are processed in device memory and immediately released." }
              ].map((feature, i) => (
                <div key={i} className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-brand-gold/20 transition-colors">
                  <div className="p-2.5 rounded-xl bg-brand-gold/10 border border-brand-gold/25 text-brand-gold shrink-0 mt-0.5">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-white">{feature.title}</h4>
                    <p className="text-sm text-neutral-300 font-normal mt-1 leading-relaxed">{feature.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-4">
              <Link
                href="/app"
                className="flex items-center gap-2 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-bold text-sm px-6 py-3 rounded-full shadow-premium-gold hover:scale-105 transition-transform"
              >
                <Download className="w-4 h-4 stroke-[3]" /> Download for iOS
              </Link>
              <Link
                href="/app"
                className="flex items-center gap-2 bg-white/5 border border-white/10 text-white font-semibold text-sm px-6 py-3 rounded-full hover:bg-white/10 transition-colors"
              >
                <Download className="w-4 h-4" /> Download for Android
              </Link>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="text-center">
            <h3 className="text-2xl font-bold text-white tracking-tight">App Store Screenshots</h3>
            <p className="text-sm text-neutral-300 mt-1 font-normal">Swipe to explore our app interface across key features</p>
          </div>
          <div className="flex gap-6 overflow-x-auto pb-8 pt-4 px-2 scrollbar-none snap-x snap-mandatory scroll-smooth">
            {realScreenshots.map((screenshot, i) => (
              <div key={i} className="w-[220px] sm:w-[260px] shrink-0 bg-brand-obsidian/30 border border-white/5 rounded-3xl p-3 flex flex-col justify-between hover:border-brand-gold/20 transition-all duration-300 shadow-xl snap-center">
                <div className="w-full aspect-[1242/2688] overflow-hidden rounded-2xl relative bg-black/80 flex items-center justify-center border border-white/5 p-1">
                  <Image
                    src={screenshot.src}
                    alt={screenshot.headline}
                    width={260}
                    height={563}
                    className="w-full h-full object-cover object-top rounded-xl"
                  />
                </div>
                <div className="w-full text-left mt-3">
                  <h4 className="text-sm font-semibold text-white">{screenshot.headline}</h4>
                  <p className="text-xs text-neutral-300 font-normal mt-0.5">{screenshot.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Premium Profile & Feedback Section */}
      <section id="about" className="py-24 px-6 bg-gradient-to-b from-brand-black via-brand-obsidian/20 to-brand-black border-t border-white/5 scroll-mt-16">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="text-center mb-12">
            <p className="text-brand-gold font-mono tracking-widest text-xs uppercase mb-2 font-bold">About the Creator</p>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Built by a Passionate Developer</h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 bg-brand-obsidian/40 border border-white/10 rounded-3xl overflow-hidden shadow-2xl relative group">
              <div className="w-full h-32 sm:h-36 bg-neutral-900 relative overflow-hidden border-b border-white/10">
                <Image
                  src="https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=1200&auto=format&fit=crop"
                  alt="Developer Workspace"
                  width={800}
                  height={300}
                  className="w-full h-full object-cover opacity-35 object-center group-hover:scale-[1.01] transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/25" />
              </div>

              <div className="px-6 pb-6 pt-4 relative flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
                <div className="relative shrink-0 z-10 -mt-16 sm:-mt-16">
                  <div className="absolute -inset-1 bg-gradient-to-tr from-brand-gold via-brand-gold-dark to-transparent rounded-full blur-sm opacity-60 group-hover:opacity-100 transition duration-500"></div>
                  <div className="relative w-28 h-28 rounded-full border-4 border-brand-gold/70 bg-[#1a1a1a] overflow-hidden shadow-xl flex items-center justify-center">
                    <Image
                      src="/saurabh-profile1.PNG"
                      alt="Saurabh Kumar Sharma"
                      width={112}
                      height={112}
                      className="w-full h-full object-cover object-top scale-125 origin-top"
                    />
                  </div>
                </div>

                <div className="flex-1 pt-0.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-brand-gold/15 border border-brand-gold/30 text-xs font-mono tracking-widest text-brand-gold uppercase mb-2 font-bold">
                    iOS Engineer &amp; Creator
                  </div>
                  <h3 className="text-2xl font-bold tracking-tight text-white mb-1.5">Saurabh Kumar Sharma</h3>
                  <p className="text-sm text-neutral-300 font-normal leading-relaxed">
                    Passionate about building fast, client-side web utilities and native iOS apps. Focused on privacy, clean user experiences, and seamless productivity.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-4 border-t border-white/10 bg-white/[0.02] text-left">
                <a href="mailto:saurabhsudan051@gmail.com" className="sm:col-span-2 flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 hover:border-brand-gold/40 hover:bg-white/[0.06] transition-all">
                  <span className="p-2 bg-brand-gold/15 rounded-lg text-brand-gold shrink-0"><Briefcase className="w-4 h-4" /></span>
                  <div className="min-w-0">
                    <p className="text-[11px] text-brand-muted font-mono uppercase tracking-wider leading-none mb-1 font-semibold">Email</p>
                    <p className="text-sm font-semibold text-white break-all">saurabhsudan051@gmail.com</p>
                  </div>
                </a>
                <a href="https://linkedin.com/in/pandit-saurabh-kumar-sharma" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 hover:border-brand-gold/40 hover:bg-white/[0.06] transition-all">
                  <span className="p-2 bg-brand-gold/15 rounded-lg text-brand-gold shrink-0"><Cpu className="w-4 h-4" /></span>
                  <div className="min-w-0">
                    <p className="text-[11px] text-brand-muted font-mono uppercase tracking-wider leading-none mb-1 font-semibold">LinkedIn</p>
                    <p className="text-sm font-semibold text-white">Connect on LinkedIn</p>
                  </div>
                </a>
                <a href="https://youtube.com/@ComedyWithTau-Saurabh" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 hover:border-brand-gold/40 hover:bg-white/[0.06] transition-all">
                  <span className="p-2 bg-brand-gold/15 rounded-lg text-brand-gold shrink-0"><Play className="w-4 h-4" /></span>
                  <div className="min-w-0">
                    <p className="text-[11px] text-brand-muted font-mono uppercase tracking-wider leading-none mb-1 font-semibold">YouTube</p>
                    <p className="text-sm font-semibold text-white">ComedyWithTau-Saurabh</p>
                  </div>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 bg-brand-obsidian/40 border border-white/5 rounded-3xl p-6 shadow-2xl relative">
              <h3 className="text-lg font-semibold text-white mb-1 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-brand-gold" /> Send Feedback &amp; Suggestions
              </h3>
              <p className="text-sm text-neutral-300 font-normal mb-4">Have an idea for a new tool or found a bug? We&apos;d love to hear from you.</p>

              <div className="space-y-3.5 text-left">
                <div className="p-3.5 rounded-2xl bg-brand-gold/[0.03] border border-brand-gold/20 text-left">
                  <div className="flex items-center gap-2 text-brand-gold text-xs font-mono font-bold uppercase tracking-wider mb-1">
                    <Sparkles className="w-3.5 h-3.5 text-brand-gold" /> What&apos;s Coming Next
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed font-normal">
                    We are working on <strong className="text-white font-semibold">Audio &amp; Video tools</strong> (compressors, cutters, and converters) in our upcoming release.
                  </p>
                  <p className="text-xs text-brand-gold-light mt-1.5 font-medium">
                    What specific tools would help your daily workflow? Let us know below!
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-1">Your Name</label>
                  <input type="text" value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="Enter your name" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:border-brand-gold/40 transition-colors" />
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-1">Rate Your Experience</label>
                  <div className="flex gap-1.5 text-brand-gold">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button type="button" key={star} onClick={() => setRating(star)} className={`hover:scale-110 transition-transform cursor-pointer text-lg ${rating >= star ? "opacity-100" : "opacity-35"}`}>★</button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-1">Your Message or Feedback</label>
                  <textarea rows={3} value={feedbackMsg} onChange={(e) => setFeedbackMsg(e.target.value)} placeholder="Share your suggestions, questions, or ideas..." className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:border-brand-gold/40 transition-colors resize-none" />
                </div>

                <a
                  href={isFormValid ? getMailtoString() : "#"}
                  onClick={(e) => !isFormValid && e.preventDefault()}
                  className={`block w-full text-center text-black font-bold text-sm py-3 rounded-xl transition-all duration-300 ${
                    isFormValid
                      ? "bg-gradient-to-r from-brand-gold to-brand-gold-dark shadow-premium-gold hover:scale-[1.02] cursor-pointer"
                      : "bg-neutral-800 text-neutral-400 opacity-50 cursor-not-allowed pointer-events-none"
                  }`}
                >
                  Send Feedback
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Subscription Modal */}
      <AnimatePresence>
        {showSubscription && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-brand-obsidian/95 border border-brand-gold/30 rounded-3xl p-6 md:p-8 max-w-lg w-full relative overflow-hidden shadow-2xl text-center"
            >
              {paymentProgress && (
                <div className="absolute inset-0 bg-brand-obsidian/98 z-50 flex flex-col items-center justify-center p-6 space-y-6">
                  <div className="w-12 h-12 rounded-full border-4 border-brand-gold/20 border-t-brand-gold animate-spin" />
                  <div className="space-y-2">
                    <h4 className="text-lg font-bold text-white tracking-wide">Razorpay Secure Transaction</h4>
                    <p className="text-sm text-brand-gold-light font-mono animate-pulse">{paymentProgress}</p>
                  </div>
                </div>
              )}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-brand-gold/10 rounded-full blur-[60px] pointer-events-none" />

              <button
                onClick={() => setShowSubscription(false)}
                className="absolute top-4 right-4 text-neutral-300 hover:text-white p-1.5 rounded-full bg-white/5 border border-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-gold/15 border border-brand-gold/35 text-xs text-brand-gold-light mb-4 tracking-wide font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-brand-gold" /> RESIZER TOOLS PREMIUM MEMBERSHIP
              </div>

              <h3 className="text-3xl font-extrabold tracking-tight text-white mb-2">Unlock Ultimate Productivity</h3>
              <p className="text-sm text-neutral-300 font-normal mb-6 max-w-md mx-auto">
                Gain access to unlimited file masteries, high-speed Canvas engines, local offline processing, and 100% ad-free layouts.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {[
                  { id: "monthly", title: "Monthly Pro", price: "₹199", desc: "Standard Billing", isPopular: false },
                  { id: "yearly", title: "Yearly Pro", price: "₹999", desc: "Best Deal (Save 60%)", isPopular: true }
                ].map((tier) => (
                  <div
                    key={tier.id}
                    onClick={() => setSelectedPlan(tier.id as "monthly" | "yearly")}
                    className={`relative p-5 rounded-2xl border transition-all duration-300 cursor-pointer ${
                      selectedPlan === tier.id
                        ? "bg-brand-gold/10 border-brand-gold shadow-premium-gold scale-[1.02]"
                        : "bg-white/[0.02] border-white/10 hover:border-white/20 hover:scale-[1.01]"
                    }`}
                  >
                    {tier.isPopular && (
                      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-brand-gold text-black text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                        POPULAR
                      </span>
                    )}
                    <h5 className="text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">{tier.title}</h5>
                    <p className="text-3xl font-black text-white mb-1">{tier.price}</p>
                    <p className="text-xs text-neutral-300 font-normal">{tier.desc}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 mb-8 text-left max-w-xs mx-auto">
                {[
                  "Complete 100% Ad-Free Experience",
                  "Unlimited Resizes & Compressions",
                  "Cryptographic Signatures & PDF Lock",
                  "Full NFC Chip Command Utilities"
                ].map((feat, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-sm text-neutral-200">
                    <Check className="w-4 h-4 text-brand-gold shrink-0 stroke-[3]" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>

              {isSubscribed ? (
                <div className="bg-brand-gold/10 border border-brand-gold/30 rounded-xl p-3 text-sm text-brand-gold-light font-semibold mb-2 animate-pulse">
                  ✓ Premium Features Unlocked Successfully! Thank you.
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    onClick={() => handleRazorpaySubscription(selectedPlan)}
                    className="w-full bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-sm py-3 rounded-xl shadow-premium-gold hover:scale-[1.01] transition-transform cursor-pointer"
                  >
                    Pay with Razorpay &amp; Activate Pro
                  </button>
                </div>
              )}
              <p className="text-xs text-neutral-300 mt-3">Cancel anytime. Terms of Service &amp; Privacy Policy apply.</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Unified Workspace Modal */}
      <AnimatePresence>
        {activeTool && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.93, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.93, y: 20 }}
              className="bg-brand-obsidian/95 border border-white/10 rounded-3xl p-6 md:p-8 max-w-4xl w-full relative overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-4 border-b border-white/5 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-brand-gold/10 border border-brand-gold/20 text-brand-gold rounded-lg">
                    {activeTool.icon ? <activeTool.icon className="w-5 h-5" /> : <Sliders className="w-5 h-5" />}
                  </div>
                  <div className="text-left">
                    <h3 className="text-xl font-bold text-white tracking-tight flex items-center gap-1.5">
                      {activeTool.title}
                    </h3>
                    <p className="text-sm text-neutral-300">{activeTool.subtitle || "Resizer Tools Standalone Workspace"}</p>
                  </div>
                </div>
                <button
                  onClick={closeToolModal}
                  className="text-neutral-300 hover:text-white p-1.5 rounded-full bg-white/5 border border-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Content Panel (Scrollable) */}
              <div className="flex-1 overflow-y-auto pr-1 scrollbar-none space-y-6">
                <UnifiedToolWorkspace key={activeTool.id} tool={activeTool} />

                {/* Browser-Native Trust & Security Guide inside the active Workspace */}
                {activeTool && (
                  <div className="mt-8 pt-6 border-t border-white/5 space-y-6 text-left">
                    <div className="space-y-3">
                      <h4 className="text-sm font-bold text-white tracking-wider uppercase flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-brand-gold" /> How to use {activeTool.title}
                      </h4>
                      <ol className="list-decimal pl-5 space-y-2 text-sm text-neutral-300 font-normal">
                        {getToolSEOContent(activeTool).steps.map((step, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-sm font-bold text-white tracking-wider uppercase flex items-center gap-2">
                        <Shield className="w-4 h-4 text-brand-gold" /> Privacy Assurance FAQ
                      </h4>
                      <div className="space-y-3 pl-1">
                        {getToolSEOContent(activeTool).faq.map((item, idx) => (
                          <div key={idx} className="space-y-1 border-l-2 border-brand-gold/40 pl-3.5">
                            <h5 className="text-sm font-bold text-white">{item.q}</h5>
                            <p className="text-sm text-neutral-300 font-normal leading-relaxed">{item.a}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GLOBAL LUXURY SITE FOOTER */}
      <SiteFooter />

      {/* Floating PWA Install Banner */}
      <AnimatePresence>
        {showPwaPrompt && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-6 left-6 right-6 md:left-auto md:right-6 md:max-w-md z-50 bg-brand-obsidian/95 backdrop-blur-xl border border-brand-gold/30 rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-gold/10 border border-brand-gold/30 flex items-center justify-center text-brand-gold shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="text-left">
                <p className="text-sm font-bold text-white">Install Resizer Tools App</p>
                <p className="text-xs text-neutral-300 font-normal">1-Click Home Screen access &amp; offline utilities</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleInstallPWA}
                className="bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-extrabold text-xs px-3.5 py-2 rounded-xl shadow-premium-gold hover:scale-[1.02] transition-all cursor-pointer whitespace-nowrap"
              >
                Install Now
              </button>
              <button
                onClick={() => setShowPwaPrompt(false)}
                className="text-neutral-300 hover:text-white text-sm p-1 font-mono cursor-pointer"
              >
                ✕
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
