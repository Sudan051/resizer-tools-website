import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.resizertools.com"),
  title: "Resizer Tools - Free Online PDF & Image Utilities Platform",
  description: "Compress, resize, merge, split, rotate, watermark, lock, unlock, and sign PDF or image files 100% locally in your browser. Zero server uploads, private and secure.",
  keywords: [
    "resizer tools", "image compressor online", "pdf compression free", "passport photo sheet print",
    "pdf signature drawer", "online invoice maker", "merge pdf files", "split pdf pages online",
    "rotate pdf pages", "pdf watermark creator", "lock pdf password protection", "unlock pdf decryption",
    "extract pdf pages", "delete pdf pages", "reorder pdf pages", "pdf to image converter",
    "image to pdf doc", "image format converter webp png jpeg", "client-side web utility tools"
  ],
  alternates: {
    canonical: "https://www.resizertools.com",
  },
  icons: {
    icon: [
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "512x512", type: "image/png" },
    ],
  },
  verification: {
    google: "JiXo48Cu40zyZUMU6s9lKuxoD-mvj2R-6K0H4yhk6bQ",
  },
  other: {
    "apple-itunes-app": "app-id=6785073828",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "Resizer Tools - Free Web-Native Image & PDF Utilities Platform",
    description: "Browser-native document & image manipulation with zero server latency. Private, secure, and 100% client-side.",
    url: "https://www.resizertools.com",
    siteName: "Resizer Tools",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "https://www.resizertools.com/og-image.jpg",
        width: 1024,
        height: 499,
        alt: "Resizer Tools - PDF, Image, Scan, QR Utilities",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Resizer Tools - Free Web-Native PDF & Image Platform",
    description: "Compress, resize, merge, protect, sign, and watermarks PDFs and images entirely in your browser with zero uploads.",
    images: ["https://www.resizertools.com/og-image.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta name="google-adsense-account" content="ca-pub-5876595914883924" />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t==='light'||(!t&&window.matchMedia('(prefers-color-scheme: light)').matches)){document.documentElement.classList.add('light');document.documentElement.classList.remove('dark');}else{document.documentElement.classList.add('dark');document.documentElement.classList.remove('light');}}catch(e){}})();`
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <Script
          id="google-adsense"
          strategy="afterInteractive"
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5876595914883924"
          crossOrigin="anonymous"
        />
        {/* Google tag (gtag.js) */}
        <Script
          strategy="afterInteractive"
          src="https://www.googletagmanager.com/gtag/js?id=G-EX4S3GE1DL"
        />
        <Script
          id="google-analytics"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-EX4S3GE1DL');`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": "https://www.resizertools.com/#organization",
                  "name": "Resizer Tools",
                  "url": "https://www.resizertools.com",
                  "logo": "https://www.resizertools.com/logo.png",
                  "sameAs": [
                    "https://github.com/Sudan051"
                  ]
                },
                {
                  "@type": "WebSite",
                  "@id": "https://www.resizertools.com/#website",
                  "url": "https://www.resizertools.com",
                  "name": "Resizer Tools",
                  "description": "Compress, resize, merge, split, rotate, watermark, lock, unlock, and sign PDF or image files 100% locally in your browser.",
                  "publisher": {
                    "@id": "https://www.resizertools.com/#organization"
                  }
                }
              ]
            })
          }}
        />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
