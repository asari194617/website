import { PageHead } from '../components/PageHead';
import { PublicationList } from '../components/PublicationList';
import { PageIntro } from '../components/Sections';
import { pages } from '../content/pages';
import { events, experience, profile } from '../content/site';
import { award, publications } from '../content/writing';
import { formatDate } from '../model/content';

const talksAndAwards = [
  ...publications.filter(({ kind }) => kind === '登壇'),
  award,
];

export default function About() {
  return (
    <div className="container page reading">
      <PageHead {...pages.about} />
      <PageIntro title={pages.about.title} />
      <section className="reading-section" aria-labelledby="profile-heading">
        <h2 id="profile-heading">{profile.name}</h2>
        <p>{profile.role}</p>
        <p>
          バックエンド、SRE、Kubernetes、Developer
          Experience、AIエージェントに関心があります。
          趣味はアニメと技術カンファレンスへの参加。好きな作品は『【推しの子】』です。
        </p>
      </section>
      <section className="reading-section" aria-labelledby="tools-heading">
        <h2 id="tools-heading">よく使う技術</h2>
        <dl className="technology-list">
          <div>
            <dt>Go</dt>
            <dd>
              Tasklyと企業ガイダンス支援のAPI、Tasklyの認証サービスを開発しています。Audacity
              ToolsではCLIとMCPサーバーにも使っています。
            </dd>
          </div>
          <div>
            <dt>TypeScript / React</dt>
            <dd>
              Webの画面を作るときに使っています。TasklyはAstro、企業ガイダンス支援はNext.js、このサイトはViteで構築しています。
            </dd>
          </div>
          <div>
            <dt>MySQL・Docker Compose・GitHub Actions</dt>
            <dd>
              TasklyなどのサービスではMySQLでデータを管理しています。Docker
              Composeで実行環境を構成し、GitHub
              Actionsでテストや配備を自動化しています。
            </dd>
          </div>
        </dl>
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
