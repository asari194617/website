import { PublicationList } from '../components/PublicationList';
import { PageIntro, PageTitle } from '../components/Sections';
import { events, experience, profile } from '../content/site';
import { award, publications } from '../content/writing';
import { formatDate } from '../model/content';

const talksAndAwards = [
  ...publications.filter(({ kind }) => kind === '登壇'),
  award,
];

export function About() {
  return (
    <div className="container page reading">
      <PageTitle
        title="About | asari"
        description="asari の経歴、登壇・受賞、参加した技術イベント。"
      />
      <PageIntro title="About" />
      <section className="reading-section" aria-labelledby="profile-heading">
        <h2 id="profile-heading">{profile.name}</h2>
        <p>{profile.role}</p>
        <p>
          バックエンド、SRE、Kubernetes、Developer
          Experience、AIエージェントに関心があります。
          趣味はアニメと技術カンファレンスへの参加。好きな作品は『【推しの子】』です。
        </p>
      </section>
      <section className="reading-section" aria-labelledby="experience-heading">
        <h2 id="experience-heading">Experience</h2>
        <ul className="timeline">
          {experience.map(({ period, title, description }) => (
            <li key={title}>
              <span className="timeline-date">{period}</span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="reading-section" aria-labelledby="talks-heading">
        <h2 id="talks-heading">Talks & Awards</h2>
        <PublicationList items={talksAndAwards} />
      </section>
      <section className="reading-section" aria-labelledby="events-heading">
        <h2 id="events-heading">参加した技術イベント</h2>
        <ul className="event-list">
          {events.map(({ date, title }) => (
            <li key={title}>
              <time dateTime={date}>{formatDate(date)}</time>
              <span>{title}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
