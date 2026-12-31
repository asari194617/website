import { useEffect, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PageTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = title;
  }, [title]);

  return null;
}

export function PageIntro({
  title,
  titleLang,
  description,
  back,
  children,
}: {
  title: string;
  titleLang?: string;
  description?: string;
  back?: { to: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="page-intro">
      {back && (
        <Link className="text-link back-link" to={back.to}>
          <ArrowLeft size={16} aria-hidden="true" /> {back.label}
        </Link>
      )}
      <h1 lang={titleLang}>{title}</h1>
      {description && <p className="lead">{description}</p>}
      {children}
    </header>
  );
}

export function SectionHeading({
  id,
  title,
  titleLang,
  link,
}: {
  id: string;
  title: string;
  titleLang?: string;
  link?: { to: string; label: string };
}) {
  return (
    <div className="section-heading">
      <h2 id={id} lang={titleLang}>
        {title}
      </h2>
      {link && (
        <Link className="text-link" to={link.to}>
          {link.label} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a className="text-link" href={href}>
      {children} <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  );
}
