import { ArrowRight, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import avatar96 from '../assets/avatars/asari-avatar-96.webp?no-inline';
import avatar160 from '../assets/avatars/asari-avatar-160.webp?no-inline';
import avatar322 from '../assets/avatars/asari-avatar-322.webp?no-inline';
import { PageHead } from '../components/PageHead';
import { ProjectList } from '../components/ProjectList';
import { PublicationList } from '../components/PublicationList';
import { SectionHeading } from '../components/Sections';
import { pages } from '../content/pages';
import { profile } from '../content/site';
import { featuredProjects, latestPublications } from '../model/content';
import { usePublications } from '../model/usePublications';

export function Home() {
  const { items } = usePublications();
  const [itemsWhileFocused, setItemsWhileFocused] = useState<
    typeof items | null
  >(null);

  return (
    <div className="container home">
      <PageHead {...pages.home} />
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-identity">
          <h1 id="home-title">{profile.name}</h1>
          <p className="hero-role">{profile.role}</p>
        </div>
        <img
          className="hero-avatar"
          src={avatar160}
          srcSet={`${avatar96} 96w, ${avatar160} 160w, ${avatar322} 322w`}
          sizes="(max-width: 37rem) clamp(4.5rem, 22vw, 7rem), clamp(6rem, 14vw, 10rem)"
          alt="asariのプロフィールアイコン"
          width={322}
          height={322}
        />
        <div className="hero-profile">
          <p className="hero-location">
            <MapPin size={15} aria-hidden="true" /> {profile.location}
          </p>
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
        <ProjectList projects={featuredProjects()} />
      </section>

      <section className="home-section" aria-labelledby="recent-title">
        <SectionHeading
          id="recent-title"
          title="Writing & Talks"
          link={{ to: '/writing', label: '記事・登壇一覧' }}
        />
        <div
          onFocus={() => setItemsWhileFocused((snapshot) => snapshot ?? items)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setItemsWhileFocused(null);
            }
          }}
        >
          <PublicationList
            items={latestPublications(3, itemsWhileFocused ?? items)}
          />
        </div>
      </section>
    </div>
  );
}
