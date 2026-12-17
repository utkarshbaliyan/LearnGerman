import Link from 'next/link';

export function SiteFooter() {
  return <footer className="site-footer"><span>LeseLaut · Free German stories, grammar, vocabulary, video course &amp; podcasts · A1–C1</span><nav aria-label="Learning and help"><Link href="/about" prefetch={false}>About</Link><Link href="/privacy" prefetch={false}>Privacy</Link><Link href="/support" prefetch={false}>Help &amp; contact</Link></nav></footer>;
}
