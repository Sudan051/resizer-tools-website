import Link from "next/link";

interface SaurMusicChromeProps {
  activePage: "contact" | "privacy-policy";
  children: React.ReactNode;
}

export default function SaurMusicChrome({
  activePage,
  children,
}: SaurMusicChromeProps) {
  return (
    <div className="saurmusic-shell">
      <a href="#main-content" className="sm-skip-link sm-visually-hidden">
        Skip to main content
      </a>

      <header className="sm-header">
        <div className="sm-container sm-header-inner">
          <Link href="/saurmusic/contact" className="sm-brand">
            <svg className="sm-brand-icon" viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" rx="10" fill="#11131C" />
              <rect
                x="0.75"
                y="0.75"
                width="38.5"
                height="38.5"
                rx="9.25"
                fill="none"
                stroke="#F5B041"
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
              <rect x="8" y="16" width="3" height="8" rx="1.5" fill="#F5B041" />
              <rect x="13" y="11" width="3" height="18" rx="1.5" fill="#F5B041" />
              <path d="M21 12.5 31 20 21 27.5Z" fill="#F5B041" />
              <rect x="27" y="25" width="5" height="3" rx="1.5" fill="#FF5A36" />
            </svg>
            <span>SaurMusic</span>
          </Link>
          <nav aria-label="Primary">
            <ul className="sm-nav-list">
              <li>
                <Link
                  className="sm-nav-link"
                  href="/saurmusic/contact"
                  aria-current={activePage === "contact" ? "page" : undefined}
                >
                  Support &amp; Contact
                </Link>
              </li>
              <li>
                <Link
                  className="sm-nav-link"
                  href="/saurmusic/privacy-policy"
                  aria-current={activePage === "privacy-policy" ? "page" : undefined}
                >
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main className="sm-container sm-main">{children}</main>

      <footer className="sm-footer">
        <div className="sm-container sm-footer-inner">
          <p>&copy; 2026 Saurabh Kumar Sharma &middot; SaurMusic</p>
          <ul className="sm-footer-links" role="list">
            <li>
              <Link href="/saurmusic/contact">Support &amp; Contact</Link>
            </li>
            <li>
              <Link href="/saurmusic/privacy-policy">Privacy Policy</Link>
            </li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
