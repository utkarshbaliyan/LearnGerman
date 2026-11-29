import Link from 'next/link';
import { SiteHeader } from '@/app/components/site-header';

export default function NotFound() {
  return (
    <div className="site-shell">
      <SiteHeader active="today" />
      <main className="discovery-page">
        <article className="discovery-guide">
          <span className="reading-eyebrow">404 · Page not found</span>
          <h1>We couldn&apos;t find that page.</h1>
          <p>The link may be outdated or the address may have moved. You can pick up your German practice from any of the main sections below.</p>
          <nav className="discovery-actions" aria-label="Explore LeseLaut">
            <Link href="/stories">Explore German stories →</Link>
            <Link href="/books">Read German books →</Link>
            <Link href="/grammar/lessons">Browse grammar lessons →</Link>
            <Link href="/vocabulary">Practise vocabulary →</Link>
            <Link href="/course">Follow the self-study course →</Link>
          </nav>
        </article>
      </main>
    </div>
  );
}
