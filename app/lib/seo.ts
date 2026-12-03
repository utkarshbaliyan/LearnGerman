import type { Metadata } from 'next';

export const SITE_ORIGIN = 'https://leselaut.com';
export const SITE_NAME = 'LeseLaut';
export const SITE_DESCRIPTION = 'Learn German with free A1–B2 stories, audio, English translations, vocabulary and grammar practice. Read at your level and save your progress.';
export const absoluteUrl = (path = '/') => new URL(path, SITE_ORIGIN).href;

export type PageImage = { url: string; width?: number; height?: number; alt?: string };

export function pageMetadata(title: string, description: string, path: string, image?: PageImage): Metadata {
  const url = absoluteUrl(path), fullTitle = `${title} | ${SITE_NAME}`;
  const ogImage = image
    ? { url: absoluteUrl(image.url), width: image.width ?? 1024, height: image.height ?? 1024, alt: image.alt ?? fullTitle }
    : { url: absoluteUrl('/social-card.png'), width: 1200, height: 630, alt: 'LeseLaut — German through stories' };
  return {
    title: { absolute: fullTitle }, description, alternates: { canonical: url },
    openGraph: { type: 'website', locale: 'en_US', siteName: SITE_NAME, title: fullTitle, description, url,
      images: [ogImage] },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: [ogImage.url] },
  };
}

export const PRIVATE_PAGE_METADATA: Metadata = { robots: { index: false, follow: true } };

export function bookPageMetadata(book: string, level: string, path: string, page: { number: number; title: string; paragraphs: string[] } | null): Metadata {
  if (!page) return { title: 'Page not found', ...PRIVATE_PAGE_METADATA };
  const excerpt = page.paragraphs.join(' ').replace(/\s+/g, ' ').slice(0, 90);
  // Single book pages are short (~120 words each). Keep them out of Google's index so hundreds of
  // thin pages do not weigh on the site; links stay followable and each book's contents page is indexed.
  return { ...pageMetadata(`${page.title} — ${level} German Reader, Page ${page.number}`,
    `${level} German reading with audio and English help. ${book}, page ${page.number}. ${excerpt}`.slice(0, 165).trimEnd() + '…', `${path}/${page.number}`),
    robots: { index: false, follow: true } };
}

export function breadcrumbs(items: { name: string; path: string }[]) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((item, index) => ({
    '@type': 'ListItem', position: index + 1, name: item.name, item: absoluteUrl(item.path),
  })) };
}

export function faqPage(items: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(item => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export const creator = {
  '@type': 'Person',
  '@id': `${SITE_ORIGIN}/about#creator`,
  name: 'Utkarsh Baliyan',
  url: 'https://github.com/utkarshbaliyan',
  sameAs: ['https://github.com/utkarshbaliyan/LearnGerman'],
  knowsAbout: ['German language learning', 'CEFR graded readers', 'German grammar', 'Spaced repetition vocabulary'],
  worksFor: { '@id': `${SITE_ORIGIN}/#organization` },
};

export function clampDescription(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const trimmed = (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\s-]+$/, '');
  return trimmed.endsWith('.') ? trimmed : `${trimmed}…`;
}

export const organization = { '@type': 'Organization', '@id': `${SITE_ORIGIN}/#organization`, name: SITE_NAME,
  alternateName: 'LeseLaut German', url: SITE_ORIGIN,
  logo: { '@type': 'ImageObject', url: absoluteUrl('/icon-192.png'), width: 192, height: 192 },
  email: 'leselaut.team@gmail.com',
  sameAs: ['https://github.com/utkarshbaliyan/LearnGerman', 'https://www.youtube.com/@LeseLaut'], founder: { '@id': creator['@id'] } };
export const website = { '@context': 'https://schema.org', '@graph': [organization, creator,
  { '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`, url: SITE_ORIGIN, name: SITE_NAME,
    alternateName: 'LeseLaut German', description: SITE_DESCRIPTION, inLanguage: ['en', 'de'], publisher: { '@id': organization['@id'] } },
] };
export const serializeStructuredData = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
