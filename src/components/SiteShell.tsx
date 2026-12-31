import { Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Link,
  Outlet,
  useLocation,
  useMatch,
  useNavigationType,
} from 'react-router-dom';
import { siGithub, siQiita, siSpeakerdeck, siX } from 'simple-icons';
import avatar64 from '../assets/avatars/asari-avatar-64.webp?no-inline';
import avatar96 from '../assets/avatars/asari-avatar-96.webp?no-inline';
import { profile, socialLinks } from '../content/site';
import { usePublications } from '../model/usePublications';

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

function NavigationLink({ to, label }: (typeof navigation)[number]) {
  const current = useMatch(to);
  return (
    <Link to={to} aria-current={current ? 'page' : undefined}>
      {label}
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link className="wordmark" to="/" aria-label="asari ホーム">
          <img
            className="wordmark-avatar"
            src={avatar64}
            srcSet={`${avatar64} 64w, ${avatar96} 96w`}
            sizes="2rem"
            alt=""
            width={32}
            height={32}
          />
          {profile.name}
        </Link>
        <nav className="site-nav" aria-label="メイン">
          {navigation.map((item) => (
            <NavigationLink key={item.to} {...item} />
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const footer = useRef<HTMLElement>(null);
  const { status } = usePublications();

  useLayoutEffect(() => {
    if (status === 'loading') return;
    // Updating the archive can push the focused link below the viewport.
    footer.current
      ?.querySelector('a:focus-visible')
      ?.scrollIntoView({ block: 'nearest' });
  }, [status]);

  return (
    <footer className="site-footer" ref={footer}>
      <div className="container footer-inner">
        <span className="footer-name">{profile.name}</span>
        <nav aria-label="ソーシャルリンク">
          <ul className="footer-links">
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
    </footer>
  );
}

export function SiteShell() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    // Leave history traversal to the browser's scroll restoration.
    if (navigationType !== 'POP') window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname, navigationType]);

  return (
    <>
      <SiteHeader />
      <main id="main" ref={main} tabIndex={-1}>
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
