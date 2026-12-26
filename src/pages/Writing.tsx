import { ArrowRight } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PublicationList } from '../components/PublicationList';
import {
  ExternalLink,
  PageIntro,
  PageTitle,
  SectionHeading,
} from '../components/Sections';
import { socialLinks } from '../content/site';
import { blogPosts } from '../content/writing';
import { findPost, latestPublications } from '../model/content';
import { NotFound } from './NotFound';

function BlogList() {
  return (
    <ul className="blog-list">
      {blogPosts.map((post) => (
        <li key={post.slug}>
          <Link to={`/blog/${post.slug}`}>
            <span>
              <strong>{post.title}</strong>
              <span>{post.summary}</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Writing() {
  const description = '技術記事、登壇資料、個人ブログ。';

  return (
    <div className="container page reading">
      <PageTitle title="Writing & Talks | asari" description={description} />
      <PageIntro title="Writing & Talks" description={description} />
      <section
        className="reading-section"
        aria-labelledby="publications-heading"
      >
        <SectionHeading id="publications-heading" title="記事・登壇" />
        <PublicationList items={latestPublications(Infinity)} />
        <div className="inline-links">
          {socialLinks
            .filter(
              ({ label }) => label === 'Qiita' || label === 'Speaker Deck',
            )
            .map(({ label, url }) => (
              <ExternalLink key={label} href={url}>
                {label}
              </ExternalLink>
            ))}
        </div>
      </section>
      <section className="reading-section" aria-labelledby="blog-heading">
        <SectionHeading
          id="blog-heading"
          title="Blog"
          link={{ to: '/blog', label: 'ブログ一覧' }}
        />
        <BlogList />
      </section>
    </div>
  );
}

export function Blog() {
  const description = '開発、AI、経済地理、生活と趣味のこと。';

  return (
    <div className="container page reading">
      <PageTitle title="Blog | asari" description={description} />
      <PageIntro
        title="Blog"
        description={description}
        back={{ to: '/writing', label: 'Writing' }}
      />
      <BlogList />
    </div>
  );
}

export function BlogPost() {
  const { slug } = useParams();
  const post = findPost(slug);

  if (!post) return <NotFound />;

  return (
    <article className="container page reading">
      <PageTitle title={`${post.title} | asari`} description={post.summary} />
      <PageIntro
        title={post.title}
        description={post.summary}
        back={{ to: '/blog', label: 'Blog' }}
      />
      <div className="reading-section">
        {post.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}
