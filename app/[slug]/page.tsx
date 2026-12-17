import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import WorkspaceHome from "../components/WorkspaceHome";
import { toolsData, getToolSEOContent, findTool } from "../data/tools";
import { Download, ShieldCheck, Zap, Smartphone } from "lucide-react";
import ToolContentSection from "../components/ToolContentSection";
import SiteFooter from "../components/SiteFooter";
import ThemeToggle from "../components/ThemeToggle";

export const dynamic = "force-static";

export async function generateStaticParams() {
  return toolsData.map((tool) => ({
    slug: tool.slug || tool.id.replace(/_/g, "-"),
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = findTool(slug);
  if (!tool) {
    return {
      title: "Tool Not Found - Resizer Tools",
      description: "The requested tool utility was not found.",
    };
  }

  const title = `${tool.title} Online | Free Resizer Tools`;
  const description = `Free ${tool.title.toLowerCase()} tool. ${tool.subtitle || tool.desc} 100% browser-native with zero server uploads and high privacy.`;

  return {
    title,
    description,
    keywords: [
      tool.title.toLowerCase(),
      `${tool.title.toLowerCase()} online`,
      `free ${tool.title.toLowerCase()}`,
      "offline utility tools",
      "resizer tools",
      "client side pdf tools",
      "privacy first tools"
    ],
    alternates: {
      canonical: `https://www.resizertools.com/${tool.slug}`,
    },
    openGraph: {
      title,
      description,
      url: `https://www.resizertools.com/${tool.slug}`,
      siteName: "Resizer Tools",
      locale: "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function ToolSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = findTool(slug);

  if (!tool) {
    notFound();
  }

  const seo = getToolSEOContent(tool);

  // 1. SoftwareApplication Schema
  const webAppSchema = {
    "@type": ["SoftwareApplication", "WebApplication"],
    "@id": `https://www.resizertools.com/${tool.slug}#software`,
    "name": `${tool.title} - Resizer Tools`,
    "url": `https://www.resizertools.com/${tool.slug}`,
    "description": `${tool.subtitle || tool.desc}`,
    "applicationCategory": "UtilityApplication",
    "operatingSystem": "Windows, macOS, Android, iOS, Web Browser",
    "browserRequirements": "Requires HTML5 Canvas, WebAssembly, WebCrypto API",
    "softwareVersion": "1.0",
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "USD"
    }
  };

  // 2. HowTo Schema
  const howToSchema = {
    "@type": "HowTo",
    "@id": `https://www.resizertools.com/${tool.slug}#howto`,
    "name": `How to use ${tool.title} online and offline`,
    "description": `Step-by-step guide to run ${tool.title} in your web browser with zero server uploads.`,
    "step": seo.steps.map((step, index) => ({
      "@type": "HowToStep",
      "position": index + 1,
      "text": step
    }))
  };

  // 3. FAQPage Schema
  const faqSchema = {
    "@type": "FAQPage",
    "@id": `https://www.resizertools.com/${tool.slug}#faq`,
    "mainEntity": seo.faq.map((f) => ({
      "@type": "Question",
      "name": f.q,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": f.a
      }
    }))
  };

  // 4. BreadcrumbList Schema
  const breadcrumbSchema = {
    "@type": "BreadcrumbList",
    "@id": `https://www.resizertools.com/${tool.slug}#breadcrumb`,
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://www.resizertools.com"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Tools",
        "item": "https://www.resizertools.com/#studio"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": tool.title,
        "item": `https://www.resizertools.com/${tool.slug}`
      }
    ]
  };

  return (
    <div className="min-h-screen bg-brand-black text-white selection:bg-brand-gold/30 selection:text-brand-gold-light relative">
      
      {/* JSON-LD Schemas */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [webAppSchema, howToSchema, faqSchema, breadcrumbSchema]
          }).replace(/</g, "\\u003c")
        }}
      />

      {/* TOP NAVIGATION NAVBAR */}
      <nav className="fixed top-0 left-0 right-0 z-50 h-16 glass-panel border-b border-white/10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-2 lg:gap-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-wide text-base lg:text-lg cursor-pointer shrink-0 whitespace-nowrap">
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
        <div className="hidden md:flex items-center gap-4 lg:gap-6 xl:gap-8 text-xs lg:text-sm text-neutral-200 font-medium whitespace-nowrap">
          <Link href="/#studio" className="hover:text-white transition-colors whitespace-nowrap">All Tools ({toolsData.length})</Link>
          <Link href="/blog" className="text-brand-gold hover:text-white font-semibold flex items-center gap-1 transition-colors whitespace-nowrap">Blog &amp; Guides</Link>
          <Link href="/about" className="hover:text-white transition-colors whitespace-nowrap">About Us</Link>
          <Link href="/editorial" className="hover:text-white transition-colors hidden lg:inline-block whitespace-nowrap">Editorial</Link>
          <Link href="/help" className="hover:text-white transition-colors whitespace-nowrap">Help</Link>
          <Link href="/app" className="hover:text-white transition-colors hidden xl:inline-block whitespace-nowrap">Mobile App</Link>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggle />
          <Link 
            href="/app" 
            className="flex items-center gap-1.5 bg-gradient-to-r from-brand-gold to-brand-gold-dark text-black font-semibold text-xs lg:text-sm px-3 sm:px-4 py-2 rounded-full shadow-premium-gold hover:scale-105 transition-transform cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 stroke-[2.5] shrink-0" /> <span className="hidden sm:inline">Download</span> App
          </Link>
        </div>
        </div>
      </nav>

      {/* SEO HERO SECTION ABOVE WORKSPACE */}
      <header className="pt-28 pb-8 px-6 text-center max-w-4xl mx-auto space-y-4 relative z-10">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-brand-gold/15 border border-brand-gold/35 text-brand-gold font-mono text-xs uppercase font-bold tracking-wider">
          <Zap className="w-3.5 h-3.5 text-brand-gold" /> FREE {tool.category?.toUpperCase() || "ONLINE"} UTILITY
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
          {tool.title} <span className="bg-gradient-to-r from-brand-gold via-brand-gold-light to-brand-gold-dark bg-clip-text text-transparent">Online &amp; Offline</span>
        </h1>

        <p className="text-base sm:text-lg text-neutral-300 max-w-2xl mx-auto font-normal leading-relaxed">
          {((tool.subtitle || tool.desc || "").trim().replace(/\.$/, ""))}. Process your assets 100% locally in browser memory with zero server uploads and maximum speed.
        </p>

        {/* Trust Badges */}
        <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-neutral-300 pt-2 font-mono font-medium">
          <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-brand-gold" /> 100% Client-Side Memory</span>
          <span className="flex items-center gap-1.5"><Zap className="w-4 h-4 text-brand-gold" /> Zero Server Uploads</span>
          <span className="flex items-center gap-1.5"><Smartphone className="w-4 h-4 text-brand-gold" /> Works Completely Offline</span>
        </div>
      </header>

      {/* INTERACTIVE TOOL WORKSPACE CONTAINER */}
      <main className="relative z-10">
        <WorkspaceHome initialToolId={tool.id} isStandaloneToolPage={true} />
      </main>

      {/* RICH SEO VALUE, FAQ, RATINGS, HOW-TO & TRUST CONTENT */}
      <ToolContentSection 
        tool={{
          id: tool.id,
          title: tool.title,
          subtitle: tool.subtitle,
          desc: tool.desc,
          category: tool.category,
        }} 
      />

      {/* GLOBAL LUXURY SITE FOOTER */}
      <SiteFooter />

    </div>
  );
}
