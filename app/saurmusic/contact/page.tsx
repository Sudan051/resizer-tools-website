import type { Metadata } from "next";
import Link from "next/link";
import SaurMusicChrome from "../SaurMusicChrome";
import "../saurmusic.css";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Support & Contact | SaurMusic",
  description:
    "Official support, contact details, and frequently asked questions for SaurMusic, the offline music player, audio cutter, and video player for iPhone and iPad.",
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: "https://resizertools.com/saurmusic/contact",
  },
};

export default function SaurMusicContactPage() {
  return (
    <SaurMusicChrome activePage="contact">
      <div className="sm-hero">
        <p className="sm-status-badge">
          <span className="sm-status-dot" aria-hidden="true" />
          100% Offline &bull; No Ads &bull; No Tracking
        </p>
        <h1 id="main-content" tabIndex={-1}>
          Support &amp; Contact
        </h1>
        <p className="sm-subtitle">
          Official help page for SaurMusic — the offline music player, audio cutter, and video
          player for iPhone and iPad.
        </p>
      </div>

      <section className="sm-card" aria-labelledby="contact-heading">
        <h2 id="contact-heading">Get in Touch</h2>
        <p>
          Need help with importing files, cutting audio clips, or background playback? Found a bug
          or have a feature idea? Reach out anytime by email.
        </p>

        <div className="sm-contact-grid">
          <div>
            <dl className="sm-contact-meta">
              <div>
                <dt>Support Email</dt>
                <dd>
                  <a href="mailto:saurabhsudan051@gmail.com?subject=SaurMusic%20Support">
                    saurabhsudan051@gmail.com
                  </a>
                </dd>
              </div>
              <div>
                <dt>Response Time</dt>
                <dd>Usually within 24&ndash;48 hours</dd>
              </div>
              <div>
                <dt>Developer</dt>
                <dd>Saurabh Kumar Sharma</dd>
              </div>
            </dl>
          </div>
          <div>
            <a
              className="sm-button-primary"
              href="mailto:saurabhsudan051@gmail.com?subject=SaurMusic%20Support"
            >
              <svg
                className="sm-button-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              Email Support
            </a>
          </div>
        </div>

        <div className="sm-tips-box">
          <h3>Helpful details to include when reporting an issue</h3>
          <ul className="sm-tips-list">
            <li>Your device model (for example, iPhone 15 or iPad Air) and iOS/iPadOS version</li>
            <li>The audio or video file format (such as MP3, M4A, WAV, FLAC, or MP4)</li>
            <li>Short steps describing what happened and what you expected</li>
          </ul>
        </div>
      </section>

      <section className="sm-card" aria-labelledby="formats-heading">
        <h2 id="formats-heading">Supported Formats</h2>
        <div className="sm-formats-grid">
          <div className="sm-format-tile">
            <div className="sm-format-label">Audio Import</div>
            <p className="sm-format-values">MP3, M4A, AAC, WAV, FLAC</p>
          </div>
          <div className="sm-format-tile">
            <div className="sm-format-label">Video Import</div>
            <p className="sm-format-values">MP4, MOV, M4V</p>
          </div>
          <div className="sm-format-tile">
            <div className="sm-format-label">Cutter Export</div>
            <p className="sm-format-values">M4A (saved to local library)</p>
          </div>
        </div>
      </section>

      <section className="sm-accordion" aria-labelledby="faq-heading">
        <h2 id="faq-heading">Frequently Asked Questions</h2>

        <details>
          <summary>How do I add songs or videos to SaurMusic?</summary>
          <div className="sm-faq-body">
            <p>
              Tap the Import (<strong>+</strong>) button on the <strong>Home</strong>,{" "}
              <strong>Music</strong>, or <strong>Videos</strong> tab and select files directly from
              the iOS Files app &mdash; including iCloud Drive, On My iPhone/iPad, or Downloads.
            </p>
          </div>
        </details>

        <details>
          <summary>Which audio and video file formats are supported?</summary>
          <div className="sm-faq-body">
            <p>
              <strong>Audio:</strong> MP3, M4A, AAC, WAV, and FLAC.
            </p>
            <p>
              <strong>Video:</strong> MP4, MOV, and M4V.
            </p>
          </div>
        </details>

        <details>
          <summary>How do I cut or trim a song in Audio Studio?</summary>
          <div className="sm-faq-body">
            <p>
              Open the <strong>Studio</strong> tab, pick a track from your library, and drag the
              green start and coral end handles on the waveform (or fine-tune using the nudge
              controls). Preview your selection with optional Fade In and Fade Out, then tap{" "}
              <strong>&ldquo;Export Cut to Library (M4A)&rdquo;</strong>.
            </p>
          </div>
        </details>

        <details>
          <summary>Does music keep playing when the screen is locked or in the background?</summary>
          <div className="sm-faq-body">
            <p>
              Yes. SaurMusic supports continuous background audio playback along with Lock Screen
              and Control Center playback controls, playback speed, A&ndash;B loop, and sleep timer
              support.
            </p>
          </div>
        </details>

        <details>
          <summary>Are my files uploaded anywhere?</summary>
          <div className="sm-faq-body">
            <p>
              No. Everything stays 100% offline inside the app&rsquo;s local sandbox on your
              device. There are no user accounts, no cloud sync, no advertisements, and no tracking
              SDKs.
            </p>
          </div>
        </details>

        <details>
          <summary>How do I free up storage used by cached files?</summary>
          <div className="sm-faq-body">
            <p>
              Open <strong>Settings</strong> &rarr; <strong>Storage Breakdown</strong> &rarr;{" "}
              <strong>&ldquo;Clear Cached Artwork &amp; Thumbnails&rdquo;</strong>. You can also
              remove individual songs or videos using long-press or Select mode in your library.
            </p>
          </div>
        </details>

        <details>
          <summary>Where can I read the Privacy Policy?</summary>
          <div className="sm-faq-body">
            <p>
              You can review our full data and privacy commitments on our{" "}
              <Link href="/saurmusic/privacy-policy">Privacy Policy</Link> page.
            </p>
          </div>
        </details>
      </section>
    </SaurMusicChrome>
  );
}
