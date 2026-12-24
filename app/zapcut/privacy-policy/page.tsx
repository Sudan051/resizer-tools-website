import type { Metadata } from "next";
import Link from "next/link";
import "../zapcut.css";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "ZapCut — Privacy Policy",
  description:
    "ZapCut Privacy Policy (com.zapcut.app). 100% on-device video editing, Neon Glow, voice dubbing, and AI auto-captions with zero data collection.",
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: "https://resizertools.com/zapcut/privacy-policy",
  },
};

export default function ZapCutPrivacyPolicyPage() {
  return (
    <main className="zapcut-shell">
      <div className="zapcut-container">
        <div className="zapcut-brand">
          <span className="zapcut-badge">Z</span>
          <span>ZapCut</span>
        </div>

        <h1>Privacy Policy</h1>
        <p className="zapcut-meta">
          Effective Date: December 25, 2026 &nbsp;&bull;&nbsp; App Bundle ID:{" "}
          <code>com.zapcut.app</code>
        </p>

        <section className="zapcut-card">
          <h2>1. Our Privacy Promise (On-Device First)</h2>
          <p className="zapcut-highlight">
            <strong>
              ZapCut does NOT collect, sell, track, or upload your personal data, videos, photos,
              or audio to any external server.
            </strong>
          </p>
          <p>
            All video editing, Neon Glow &amp; Metal rendering, Live Touch-to-Emit FX (Fog,
            Hearts, Sparks, Confetti, Petals), Cartoon &amp; Character Voice Dubbing (AVAudioEngine
            DSP), AI Auto-Captions, Vision subject segmentation, Smart B-Roll matching, Sky
            Weather/Fog effects, and exports run <strong>100% locally on your iPhone</strong>.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>2. Data We Collect</h2>
          <p>
            <strong>None.</strong> ZapCut does not require an account, does not use third-party
            advertising SDKs, and does not embed analytics trackers. Our App Store privacy label is{" "}
            <strong>Data Not Collected</strong>.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>3. Device Permissions &amp; Why We Request Them</h2>
          <ul>
            <li>
              <strong>Photo Library (Read):</strong> To let you select videos and photos for
              editing and local Smart B-Roll matching.
            </li>
            <li>
              <strong>Photo Library (Add):</strong> To save your exported 1080p / 4K videos and
              captured frames to your Photos app.
            </li>
            <li>
              <strong>Camera:</strong> To optionally record video clips directly inside ZapCut for
              your projects.
            </li>
            <li>
              <strong>Microphone:</strong> To record voice-overs and teleprompter narration
              directly onto your timeline.
            </li>
            <li>
              <strong>Speech Recognition:</strong> To generate captions on-device using Apple&apos;s
              Speech framework.
            </li>
          </ul>
          <p>
            You can revoke any permission at any time in{" "}
            <strong>iOS Settings &rarr; Privacy &amp; Security</strong>.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>4. Local Storage &amp; Diagnostics</h2>
          <p>
            Project drafts, imported media copies, custom fonts, and preferences (such as Style DNA
            presets and onboarding state) are stored locally inside ZapCut&apos;s app sandbox on
            your device. Deleting a draft or uninstalling the app permanently removes this local
            data.
          </p>
          <p>
            ZapCut also uses Apple&apos;s native <strong>MetricKit</strong> framework solely for
            local performance/crash monitoring on-device. No personally identifiable information is
            transmitted to ZapCut.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>5. In-App Purchases &amp; Subscriptions</h2>
          <p>
            Optional ZapCut Pro purchases and subscriptions are processed entirely by{" "}
            <strong>Apple StoreKit 2</strong>. We never receive or store your payment card details
            or Apple ID billing information. For refund or subscription management, visit{" "}
            <strong>iOS Settings &rarr; Apple Account &rarr; Subscriptions</strong>.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>6. Children&apos;s Privacy</h2>
          <p>
            ZapCut does not knowingly collect personal information from children or anyone else,
            because the app collects no personal data at all.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>7. Changes to This Policy</h2>
          <p>
            If we ever update this Privacy Policy, we will post the revised version on this page
            with a new effective date.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>8. Contact Us</h2>
          <p>
            Questions or feedback? Reach us at{" "}
            <a href="mailto:saurabhsudan051@gmail.com">saurabhsudan051@gmail.com</a>.
          </p>
        </section>

        <footer>
          &copy; 2026 ZapCut. All rights reserved. &nbsp;&bull;&nbsp;{" "}
          <Link href="/zapcut/support">Support</Link> &nbsp;&bull;&nbsp;{" "}
          <a
            href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Terms of Use (EULA)
          </a>
        </footer>
      </div>
    </main>
  );
}
