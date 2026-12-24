import type { Metadata } from "next";
import Link from "next/link";
import "../zapcut.css";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "ZapCut — Support & Help Center",
  description:
    "Official support, troubleshooting FAQ, subscription management, and contact details for ZapCut: Video Editor & Reels (iOS).",
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: "https://resizertools.com/zapcut/support",
  },
};

export default function ZapCutSupportPage() {
  return (
    <main className="zapcut-shell">
      <div className="zapcut-container">
        <div className="zapcut-brand">
          <span className="zapcut-badge">Z</span>
          <span>ZapCut</span>
        </div>

        <h1>ZapCut Support</h1>
        <p className="zapcut-meta zapcut-meta--support">
          100% On-Device iOS Video Editor &amp; Creator Studio &nbsp;&bull;&nbsp; iOS 18.0+
        </p>

        <section className="zapcut-card">
          <h2 className="zapcut-heading-spacious">Contact Support</h2>
          <p>
            Need help with ZapCut, experiencing a bug, or have a billing question? Reach our
            support team directly via email — we typically reply within 24 hours.
          </p>
          <p>
            <strong>Email:</strong>{" "}
            <a href="mailto:saurabhsudan051@gmail.com">saurabhsudan051@gmail.com</a>
          </p>
          <a
            className="zapcut-cta"
            href="mailto:saurabhsudan051@gmail.com?subject=ZapCut%20iOS%20Support"
          >
            Email ZapCut Support
          </a>
        </section>

        <section className="zapcut-card">
          <h2 className="zapcut-heading-spacious">Frequently Asked Questions</h2>

          <h3>How do I restore my ZapCut Pro purchase or subscription?</h3>
          <p>
            Open <strong>ZapCut &rarr; Pro / Settings &rarr; Upgrade</strong> and tap{" "}
            <strong>Restore Purchases</strong> while signed in with the same Apple ID used to buy
            ZapCut Pro.
          </p>

          <h3>How do I manage or cancel my subscription?</h3>
          <p>
            All ZapCut Pro subscriptions are managed by Apple. Open{" "}
            <strong>iOS Settings &rarr; [Your Name] &rarr; Subscriptions &rarr; ZapCut</strong> to
            change plans or cancel anytime at least 24 hours before renewal.
          </p>

          <h3>Are my videos or photos uploaded to any server?</h3>
          <p>
            <strong>No.</strong> All timeline editing, Neon Glow &amp; Metal shaders, Live
            Touch-to-Emit FX, Sky Weather, Auto-Captions, Hinglish transliteration, Smart B-Roll
            matching, and 1080p/4K exports run 100% locally on your iPhone.
          </p>

          <h3>Export failed or &quot;Photos access denied&quot; — how do I fix it?</h3>
          <p>
            Make sure your iPhone has enough free storage for the exported video and allow Photos
            access under <strong>iOS Settings &rarr; Apps &rarr; ZapCut &rarr; Photos</strong>.
          </p>

          <h3>Voice-over recording or Auto-Captions not working?</h3>
          <p>
            Check that Microphone and Speech Recognition permissions are enabled under{" "}
            <strong>iOS Settings &rarr; Apps &rarr; ZapCut</strong>.
          </p>
        </section>

        <section className="zapcut-card">
          <h2 className="zapcut-heading-spacious">App Information &amp; Legal</h2>
          <ul>
            <li>
              <strong>App Name:</strong> ZapCut: Video Editor &amp; Reels
            </li>
            <li>
              <strong>Bundle ID:</strong> <code>com.zapcut.app</code>
            </li>
            <li>
              <strong>Privacy Policy:</strong>{" "}
              <Link href="/zapcut/privacy-policy">
                https://resizertools.com/zapcut/privacy-policy
              </Link>
            </li>
            <li>
              <strong>Terms of Use (Apple Standard EULA):</strong>{" "}
              <a
                href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Apple Standard EULA
              </a>
            </li>
          </ul>
        </section>

        <footer>
          &copy; 2026 ZapCut. All rights reserved. &nbsp;&bull;&nbsp;{" "}
          <Link href="/zapcut/privacy-policy">Privacy Policy</Link>
        </footer>
      </div>
    </main>
  );
}
