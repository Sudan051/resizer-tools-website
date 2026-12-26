import type { Metadata } from "next";
import Link from "next/link";
import "../zapcut.css";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "ZapCut — Privacy Policy",
  description:
    "ZapCut Privacy Policy (com.zapcut.app). On-device iOS video editing with optional Google AdMob ads for free users and ad-free ZapCut PRO.",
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
          Effective Date: December 26, 2026 &nbsp;&bull;&nbsp; App Bundle ID:{" "}
          <code>com.zapcut.app</code>
        </p>

        <section className="zapcut-card">
          <h2>1. On-Device Video Editing (Your Media Stays Private)</h2>
          <p className="zapcut-highlight">
            <strong>
              ZapCut does NOT upload your videos, photos, audio recordings, voice-overs, or
              captions to ZapCut servers.
            </strong>
          </p>
          <p>
            No account or login is required to use ZapCut. All timeline editing, 20 Vision AI
            effects (such as Laser Eyes, Clone Trail, Skeleton, and Wings), Neon Glow &amp; Metal
            shaders, 53+ Studio Filters, 45+ Stackable Effects, Live Touch-to-Emit FX (Fog,
            Hearts, Sparks, Confetti, Petals), Sky Weather, Cartoon &amp; Character Voice Dubbing
            (AVAudioEngine DSP), Smart B-Roll matching, and 1080p/4K exports are processed locally
            on your device.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>2. Advertising &amp; Third-Party Services (Free Tier Only)</h2>
          <p>
            ZapCut&apos;s free version uses <strong>Google AdMob</strong> and{" "}
            <strong>Google User Messaging Platform (UMP)</strong> to display optional rewarded ads
            (for example, unlocking a 2-hour Pro FX Pass or exporting a video free), an optional
            home-screen native ad, and frequency-capped interstitial ads after saving exports.
          </p>
          <p>
            Subject to your <strong>Apple App Tracking Transparency (ATT)</strong> choice and
            regional privacy/consent settings (such as GDPR/EEA/UK), Google AdMob and its
            advertising partners may automatically collect or process:
          </p>
          <ul>
            <li>
              <strong>Identifiers:</strong> Device advertising identifiers (such as IDFA, only when
              authorized via ATT) and app-scoped identifiers.
            </li>
            <li>
              <strong>Ad Interaction &amp; Usage Data:</strong> Ad impressions, clicks, rewarded-ad
              completions, and frequency-capping signals.
            </li>
            <li>
              <strong>Approximate Location:</strong> General region or country inferred from IP
              address (not precise GPS location).
            </li>
            <li>
              <strong>Diagnostics &amp; Performance Data:</strong> Crash/error logs, app launch
              times, and SDK performance metrics used to ensure ad reliability and prevent fraud.
            </li>
          </ul>
          <p>
            <strong>ZapCut PRO subscribers receive a 100% ad-free experience</strong> — no ads are
            requested or displayed for active PRO users.
          </p>
          <p>
            Learn how Google processes data:{" "}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Privacy Policy
            </a>{" "}
            &nbsp;&bull;&nbsp;{" "}
            <a
              href="https://policies.google.com/technologies/partner-sites"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Advertising &amp; Partner Sites
            </a>
            .
          </p>
        </section>

        <section className="zapcut-card">
          <h2>3. Device Permissions &amp; Why We Request Them</h2>
          <ul>
            <li>
              <strong>Photo Library (Read):</strong> To select videos and photos for editing and
              local on-device Smart B-Roll matching.
            </li>
            <li>
              <strong>Photo Library (Add):</strong> To save your exported 1080p / 4K videos and
              captured frames to your Photos app.
            </li>
            <li>
              <strong>Camera (Optional):</strong> Only used if you choose to capture media directly
              within supported camera features.
            </li>
            <li>
              <strong>Microphone:</strong> To record voice-overs and teleprompter narration
              directly onto your timeline.
            </li>
            <li>
              <strong>Speech Recognition:</strong> To generate dynamic captions and Roman Hinglish
              transliteration using Apple&apos;s Speech framework (on-device recognition is
              preferred wherever supported; otherwise, Apple may process audio in accordance with
              Apple&apos;s privacy terms).
            </li>
            <li>
              <strong>App Tracking Transparency (ATT):</strong> Optional permission requested after
              onboarding so free users can choose whether ads may be personalized. Declining ATT
              never blocks editing features.
            </li>
          </ul>
          <p>
            You can revoke any permission anytime in{" "}
            <strong>iOS Settings &rarr; Privacy &amp; Security</strong>.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>4. Local Storage, Diagnostics &amp; Future Improvements</h2>
          <p>
            Project drafts, imported media copies, custom fonts, and preferences (such as Style DNA
            presets, favorites, and onboarding status) are stored locally inside ZapCut&apos;s app
            sandbox on your device. Deleting a draft or uninstalling ZapCut permanently removes
            this local data.
          </p>
          <p>
            ZapCut uses Apple&apos;s native <strong>MetricKit</strong> framework for on-device
            crash, hang, and memory diagnostics. If future updates include anonymous, aggregated
            crash reporting or event analytics solely to improve app stability and feature quality,
            this policy and our App Store privacy disclosures will remain updated accordingly.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>5. In-App Purchases &amp; Subscriptions</h2>
          <p>
            Optional ZapCut Pro plans (Monthly, Annual with eligible free trial, and Lifetime
            Unlock) are processed exclusively by <strong>Apple StoreKit 2</strong>. We never
            receive, store, or process your payment card details or Apple ID billing information.
            To manage subscriptions or request refunds, visit{" "}
            <strong>iOS Settings &rarr; Apple Account &rarr; Subscriptions</strong> or Apple&apos;s
            purchase support portal.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>6. Your Privacy Choices &amp; Legal Rights (GDPR / UK / CCPA)</h2>
          <ul>
            <li>
              <strong>Ad Personalization &amp; Tracking:</strong> You can deny or revoke tracking
              permission anytime in{" "}
              <strong>iOS Settings &rarr; Privacy &amp; Security &rarr; Tracking</strong>.
            </li>
            <li>
              <strong>Regional Consent (EEA / UK / Switzerland):</strong> Free users in applicable
              regions are presented with Google&apos;s UMP consent form to accept, reject, or
              manage ad-consent preferences.
            </li>
            <li>
              <strong>Access, Deletion &amp; Opt-Out:</strong> ZapCut itself does not maintain user
              accounts or cloud databases storing your personal information. For data processed by
              Google AdMob, please review Google&apos;s privacy controls and policies above. For
              any privacy questions, contact us below.
            </li>
          </ul>
        </section>

        <section className="zapcut-card">
          <h2>7. Children&apos;s Privacy</h2>
          <p>
            ZapCut is not directed to children under the age of 13 (or the applicable minimum age
            in your jurisdiction). We do not knowingly collect personal information from children.
            If you believe a child has provided personal data through a third-party service
            integrated in the app, please contact us so we can address it promptly.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>8. User Content Responsibility &amp; Third-Party Links</h2>
          <p>
            You retain ownership of the content you create with ZapCut and are responsible for
            ensuring you have the necessary rights to any music, videos, images, or fonts you
            import or publish. Our app and pages may contain links to third-party services (such as
            Apple or Google), whose privacy practices are governed by their own policies.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>9. Changes to This Privacy Policy</h2>
          <p>
            We may update this Privacy Policy from time to time to reflect app updates, new
            features, or legal requirements. Revised versions will be posted on this page with an
            updated effective date.
          </p>
        </section>

        <section className="zapcut-card">
          <h2>10. Contact Us</h2>
          <p>
            If you have questions, privacy requests, or feedback regarding ZapCut, contact us at:{" "}
            <a href="mailto:saurabhsudan051@gmail.com">saurabhsudan051@gmail.com</a>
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
