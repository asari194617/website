import { useEffect } from 'react';
import { pages, shareImage, siteURL, type PageInfo } from '../content/pages';
import { profile } from '../content/site';

type HeadElement = {
  tag: 'title' | 'meta' | 'link';
  attributes?: Record<string, string>;
  text?: string;
};

export function pageHeadElements({ title, description, path }: PageInfo) {
  const pageTitle =
    path === pages.home.path ? title : `${title} | ${profile.name}`;
  const elements: HeadElement[] = [
    { tag: 'title', text: pageTitle },
    { tag: 'meta', attributes: { name: 'description', content: description } },
  ];

  if (!path) {
    elements.push({
      tag: 'meta',
      attributes: { name: 'robots', content: 'noindex' },
    });
    return elements;
  }

  const canonical = siteURL(path);
  elements.push({
    tag: 'link',
    attributes: { rel: 'canonical', href: canonical },
  });
  const openGraph = {
    title: pageTitle,
    description,
    url: canonical,
    type: 'website',
    image: siteURL(shareImage),
  };
  for (const [property, content] of Object.entries(openGraph)) {
    elements.push({
      tag: 'meta',
      attributes: { property: `og:${property}`, content },
    });
  }

  return elements;
}

export function PageHead({ title, description, path }: PageInfo) {
  useEffect(() => {
    // The build ships Preact, so synchronize the document head after navigation.
    document.head
      .querySelectorAll('[data-page-head]')
      .forEach((tag) => tag.remove());
    for (const { tag, attributes, text } of pageHeadElements({
      title,
      description,
      path,
    })) {
      const element = document.createElement(tag);
      element.setAttribute('data-page-head', '');
      if (text) element.textContent = text;
      for (const [name, value] of Object.entries(attributes ?? {})) {
        element.setAttribute(name, value);
      }
      document.head.append(element);
    }
  }, [title, description, path]);

  return null;
}
