import type { Metadata } from "next";
import Link from "next/link";
import SaurMusicChrome from "../SaurMusicChrome";
import "../saurmusic.css";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Privacy Policy | SaurMusic",
  description:
    "Privacy Policy for SaurMusic — a 100% offline music player, audio cutter, and video player that collects zero personal data.",
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: "https://resizertools.com/saurmusic/privacy-policy",
  },
};

export default function SaurMusicPrivacyPolicyPage() {
  return (
    <SaurMusicChrome activePage="privacy-policy">
      <div className="sm-hero">
        <p className="sm-status-badge">
          <span className="sm-status-dot" aria-hidden="true" />
          Data Not Collected
        </p>
        <h1 id="main-content" tabIndex={-1}>
          Privacy Policy
        </h1>
        <p className="sm-subtitle">
          SaurMusic is developed by Saurabh Kumar Sharma as a 100% offline music player, video
          player, and audio cutter.
        </p>
        <p className="sm-updated-date">
          Last Updated: <time dateTime="2026-12-27">December 27, 2026</time>
        </p>
      </div>

      <div className="sm-card">
        <div className="sm-table-wrap">
          <table>
            <caption>Privacy Manifest Summary</caption>
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col">Status</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Tracking</th>
                <td>
                  <span className="sm-pill-none">None</span>
                </td>
                <td>No tracking domains, ad identifiers, or cross-app tracking.</td>
              </tr>
              <tr>
                <th scope="row">Personal Data Collected</th>
                <td>
                  <span className="sm-pill-none">None</span>
                </td>
                <td>No accounts, analytics SDKs, cloud uploads, or data sharing.</td>
              </tr>
              <tr>
                <th scope="row">UserDefaults API</th>
                <td>On-device only</td>
                <td>
                  Reason <code>CA92.1</code> &mdash; stores local app preferences (such as haptic
                  feedback toggle).
                </td>
              </tr>
              <tr>
                <th scope="row">File Timestamp API</th>
                <td>On-device only</td>
                <td>
                  Reason <code>C617.1</code> &mdash; checks local file size and modification date
                  to cache audio waveforms.
                </td>
              </tr>
              <tr>
                <th scope="row">Ads &amp; Subscriptions</th>
                <td>
                  <span className="sm-pill-none">None</span>
                </td>
                <td>No third-party ad networks or telemetry services inside the app.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <article className="sm-card">
        <section className="sm-policy-section">
          <h2>1. Data Collection</h2>
          <p>
            <strong>
              SaurMusic (&ldquo;the App&rdquo;) does not collect, store on external servers,
              transmit, sell, or share any personal information or usage data.
            </strong>{" "}
            There are no user accounts, no cloud sync, no third-party analytics SDKs, no tracking,
            and no advertisements.
          </p>
        </section>

        <section className="sm-policy-section">
          <h2>2. Local Files &amp; Storage</h2>
          <p>
            All files you import or create remain strictly on your device inside the App&rsquo;s
            local sandbox:
          </p>
          <ul className="sm-policy-list">
            <li>
              <strong>Audio files:</strong> MP3, M4A, AAC, WAV, and FLAC
            </li>
            <li>
              <strong>Video files:</strong> MP4, MOV, and M4V
            </li>
            <li>
              <strong>App-generated items:</strong> playlists, artwork thumbnails, video
              thumbnails, waveform caches, and exported M4A audio cuts
            </li>
          </ul>
          <p>
            Files are imported only when you explicitly choose them through the iOS Files picker.
            You can clear cached artwork and thumbnails anytime from{" "}
            <strong>Settings &rarr; Storage Breakdown</strong>, or delete tracks and videos
            individually from your library. Deleting the App removes its local sandbox data from
            your device.
          </p>
        </section>

        <section className="sm-policy-section">
          <h2>3. App Preferences (UserDefaults)</h2>
          <p>
            Basic preferences &mdash; such as whether haptic feedback is enabled &mdash; are
            stored locally on your device using Apple&rsquo;s standard <code>UserDefaults</code>{" "}
            API (declared under Apple Privacy Manifest reason <code>CA92.1</code>). This data
            never leaves your device.
          </p>
        </section>

        <section className="sm-policy-section">
          <h2>4. File Timestamps</h2>
          <p>
            SaurMusic reads local file metadata such as file size and modification date solely to
            cache audio waveforms locally on your device for faster Audio Studio performance
            (declared under Apple Privacy Manifest reason <code>C617.1</code>). This metadata is
            never transmitted off your device.
          </p>
        </section>

        <section className="sm-policy-section">
          <h2>5. Children&rsquo;s Privacy</h2>
          <p>
            Because SaurMusic collects no personal information from anyone, it does not knowingly
            collect data from children and is safe for users of all ages.
          </p>
        </section>

        <section className="sm-policy-section">
          <h2>6. Changes to This Policy</h2>
          <p>
            If this Privacy Policy is updated in a future version of the App, the revised policy
            will be published at this URL with an updated &ldquo;Last Updated&rdquo; date.
          </p>
        </section>

        <section className="sm-policy-section">
          <h2>7. Contact</h2>
          <p>
            If you have any questions about this Privacy Policy or SaurMusic, please contact the
            developer:
          </p>
          <div className="sm-contact-callout">
            <p>
              <strong>Email:</strong>{" "}
              <a href="mailto:saurabhsudan051@gmail.com?subject=SaurMusic%20Privacy%20Inquiry">
                saurabhsudan051@gmail.com
              </a>
            </p>
            <p>
              <strong>Support:</strong> <Link href="/saurmusic/contact">Support &amp; Contact</Link>
            </p>
          </div>
        </section>
      </article>
    </SaurMusicChrome>
  );
}
