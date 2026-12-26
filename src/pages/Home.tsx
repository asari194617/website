import { ArrowRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProjectCard } from '../components/ProjectCard';
import { PublicationList } from '../components/PublicationList';
import { PageTitle, SectionHeading } from '../components/Sections';
import { profile } from '../content/site';
import { featuredProjects, latestPublications } from '../model/content';

export function Home() {
  return (
    <div className="container home">
      <PageTitle
        title={`${profile.name} | ${profile.role}`}
        description={profile.introduction}
      />
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-identity">
          <h1 id="home-title">{profile.name}</h1>
          <p className="hero-role">{profile.role}</p>
        </div>
        <img
          className="hero-avatar"
          src={profile.avatar}
          alt="asariのプロフィールアイコン"
          width={322}
          height={322}
        />
        <div className="hero-profile">
          <p className="hero-location">
            <MapPin size={15} aria-hidden="true" /> {profile.location}
          </p>
          <p className="hero-bio">{profile.introduction}</p>
          <Link className="text-link" to="/about">
            自己紹介 <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="home-section" aria-labelledby="selected-title">
        <SectionHeading
          id="selected-title"
          title="Projects"
          link={{ to: '/projects', label: 'すべてのプロジェクト' }}
        />
        <div className="projects-grid">
          {featuredProjects().map((project) => (
            <ProjectCard key={project.slug} project={project} />
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="recent-title">
        <SectionHeading
          id="recent-title"
          title="Writing & Talks"
          link={{ to: '/writing', label: '記事・登壇一覧' }}
        />
        <PublicationList items={latestPublications(3)} />
      </section>
    </div>
  );
}
