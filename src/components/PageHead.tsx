import { pages, siteURL, type PageInfo } from '../content/pages';
import { profile } from '../content/site';

export function PageHead({ title, description, path }: PageInfo) {
  const pageTitle =
    path === pages.home.path ? title : `${title} | ${profile.name}`;
  const canonical = path ? siteURL(path) : undefined;

  return (
    <>
      <title data-page-head="">{pageTitle}</title>
      <meta data-page-head="" name="description" content={description} />
      {canonical ? (
        <>
          <link data-page-head="" rel="canonical" href={canonical} />
          <meta data-page-head="" property="og:title" content={pageTitle} />
          <meta
            data-page-head=""
            property="og:description"
            content={description}
          />
          <meta data-page-head="" property="og:url" content={canonical} />
          <meta data-page-head="" property="og:type" content="website" />
          <meta
            data-page-head=""
            property="og:image"
            content={siteURL(profile.avatar)}
          />
        </>
      ) : (
        <meta data-page-head="" name="robots" content="noindex" />
      )}
    </>
  );
}
