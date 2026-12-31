import { PublicationList } from '../components/PublicationList';
import { PageIntro, PageTitle } from '../components/Sections';
import { events, experience, profile, technologies } from '../content/site';
import { talksAndAwards } from '../content/writing';
import { formatDate } from '../model/content';

export default function About() {
  return (
    <div className="container page reading">
      <PageTitle title="About | asari" />
      <PageIntro title="About" titleLang="en" />
      <section className="reading-section" aria-labelledby="profile-heading">
        <h2 id="profile-heading">{profile.name}</h2>
        <p>{profile.role}</p>
        <p>{profile.bio}</p>
      </section>
      <section className="reading-section" aria-labelledby="tools-heading">
        <h2 id="tools-heading">よく使う技術</h2>
        <dl className="technology-list">
          {technologies.map(({ name, description }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="reading-section" aria-labelledby="experience-heading">
        <h2 id="experience-heading" lang="en">
          Experience
        </h2>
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
        <h2 id="talks-heading" lang="en">
          Talks & Awards
        </h2>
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
