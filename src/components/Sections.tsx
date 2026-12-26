import { useEffect, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PageTitle({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  useEffect(() => {
    document.title = title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', description);
  }, [title, description]);

  return null;
}

export function PageIntro({
  title,
  description,
  back,
  children,
}: {
  title: string;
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
      <h1>{title}</h1>
      {description && <p className="lead">{description}</p>}
      {children}
    </header>
  );
}

export function SectionHeading({
  id,
  title,
  link,
}: {
  id: string;
  title: string;
  link?: { to: string; label: string };
}) {
  return (
    <div className="section-heading">
      <h2 id={id}>{title}</h2>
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
