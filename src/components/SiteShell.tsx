import { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { profile, socialLinks } from '../content/site';
import { ThemeToggle } from './ThemeToggle';

const navigation = [
  { to: '/projects', label: 'Projects' },
  { to: '/about', label: 'About' },
  { to: '/writing', label: 'Writing' },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link className="wordmark" to="/" aria-label="asari ホーム">
          asari<span aria-hidden="true">.</span>
        </Link>
        <nav className="site-nav" aria-label="メイン">
          {navigation.map(({ to, label }) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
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
