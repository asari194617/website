import { PublicationList } from '../components/PublicationList';
import { PageIntro, PageTitle } from '../components/Sections';
import { events, experience, profile } from '../content/site';
import { award, publications } from '../content/writing';
import { formatDate } from '../model/content';

export function About() {
  return (
    <div className="container page reading">
      <PageTitle title="About | asari" description={profile.introduction} />
      <PageIntro title="About" description={profile.introduction} />
      <section className="reading-section" aria-labelledby="profile-heading">
        <h2 id="profile-heading">asari</h2>
        <p>
          {profile.role} / {profile.location}
        </p>
        <p>
          バックエンド、SRE、Kubernetes、Developer
          Experience、AIエージェントに関心があります。
          趣味はアニメ、経済地理学、技術カンファレンスへの参加。好きな作品は『【推しの子】』です。
          個別の事例から共通する構造を見つけ、一般化して考えるのが好きです。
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
        <div className="award">
          <span>{award.date}</span>
          <h3>{award.title}</h3>
          <p>{award.event}</p>
        </div>
        <PublicationList
          items={publications.filter(({ kind }) => kind === '登壇')}
        />
      </section>
      <section className="reading-section" aria-labelledby="events-heading">
        <h2 id="events-heading">2026年に参加した技術イベント</h2>
        <ul className="event-list">
          {events.map(({ date, title }) => (
            <li key={date}>
              <time dateTime={date}>{formatDate(date)}</time>
              <span>{title}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
