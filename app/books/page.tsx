import { absoluteUrl, pageMetadata, breadcrumbs } from '@/app/lib/seo';
import Link from 'next/link';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { TopicArt } from '@/app/components/topic-art';
import { BOOK_CATALOG } from '@/app/lib/book-catalog';

export const metadata = pageMetadata('Free German Books with Audio — A1, A2 and B1', 'Read German books at A1, A2 and B1, with audio, English translations and word meanings. Explore three free 200-page readers and save your place.', '/books');

const booksCollectionSchema = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Free German Books with Audio — A1, A2 and B1',
  url: absoluteUrl('/books'),
  mainEntity: {
    '@type': 'ItemList',
    itemListElement: BOOK_CATALOG.map((book, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: `${book.title} (${book.level})`,
      url: absoluteUrl(book.path),
    })),
  },
};

export default function BooksPage() {
  return <div className="site-shell"><link rel="preload" as="image" href="/illustrations/topic-atlas.webp" fetchPriority="high" /><SiteHeader active="books" /><main className="book-library">
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'German books', path: '/books' }])} />
    <StructuredData data={booksCollectionSchema} />
    <header className="illustrated-intro"><div><h1>German books.<br /><em>Your next chapter.</em></h1><p>Three German readers. 200 pages each — about one minute per page. Read, listen, tap any word, and pick up where you left off.</p></div><TopicArt kind="learn" className="topic-art--intro" /></header>
    <div className="illustrated-bookshelf">
    {BOOK_CATALOG.map(book => <section className="book-shelf" key={book.id} aria-labelledby={`${book.level.toLowerCase()}-books-heading`}>
      <h2 id={`${book.level.toLowerCase()}-books-heading`}>{book.level}</h2>
      <Link className="book-shelf-item" href={book.path} aria-label={`Open ${book.title}`}>
        <span className={`book-cover book-cover--shelf book-cover--illustrated${book.level === 'B1' ? ' book-cover--b1' : ''}`} aria-hidden="true">
          <span className="book-cover-level">{book.level}</span>
          <TopicArt kind={book.artKind} />
          <strong lang="de">{book.title}</strong>
          <span className="book-cover-en">{book.englishTitle}</span>
          <span className="book-cover-hook">{book.hook}</span>
          <small>200 pages · Read & listen</small>
        </span>
      </Link>
    </section>)}
    </div>
    <section className="discovery-guide" aria-labelledby="how-german-books-work">
      <h2 id="how-german-books-work">How LeseLaut graded German novels work</h2>
      <p>Reading a full-length graded novel builds German intuition faster than isolated sentences because recurring characters, settings, and vocabulary repeat naturally across 200 short pages. Each volume is written specifically for its CEFR band — A1 beginner, A2 elementary, or B1 intermediate — so you can follow a real story without stopping every line for a dictionary.</p>
      <p>Every page pairs German text with audio narration, adjustable playback speed, paragraph-level English translations on demand, and one-tap word saving into your spaced-repetition vocabulary deck. Bookmarks save automatically in your browser or sync when you sign in.</p>
      <p>Prefer shorter standalone narratives first? Explore <Link href="/stories">654 German stories with audio</Link>, study core words in our <Link href="/vocabulary">A1–C1 German vocabulary lists</Link>, or follow the <Link href="/course">German self-study course</Link>.</p>
    </section>
  </main></div>;
}
