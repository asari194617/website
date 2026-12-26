import { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { siGithub, siQiita, siSpeakerdeck, siX } from 'simple-icons';
import { profile, socialLinks } from '../content/site';

const navigation = [
  { to: '/projects', label: 'Projects' },
  { to: '/about', label: 'About' },
  { to: '/writing', label: 'Writing' },
];

const socialLogos = {
  GitHub: siGithub,
  X: siX,
  Qiita: siQiita,
  'Speaker Deck': siSpeakerdeck,
};

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link className="wordmark" to="/" aria-label="asari ホーム">
          <img
            className="wordmark-avatar"
            src={profile.avatar}
            alt=""
            width={32}
            height={32}
          />
          {profile.name}
        </Link>
        <nav className="site-nav" aria-label="メイン">
          {navigation.map(({ to, label }) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>
        <nav className="header-social" aria-label="ソーシャルリンク">
          <ul>
            {socialLinks.map(({ label, url }) => (
              <li key={label}>
                <a href={url} aria-label={label}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d={socialLogos[label].path} />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <span className="footer-name">{profile.name}</span>
        <nav aria-label="ソーシャルリンク">
          <ul className="footer-links">
            {socialLinks.map(({ label, url }) => (
              <li key={label}>
                <a href={url}>
                  {label} <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}

export function SiteShell() {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        本文へスキップ
      </a>
      <SiteHeader />
      <main id="main" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <SiteFooter />
    </>
  );
}
