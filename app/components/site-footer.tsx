import type { ReactNode } from 'react';
import Link from 'next/link';

export function SiteFooter({ children }: { children?: ReactNode }) {
  return <footer className="site-footer">
    <div className="site-footer-meta">
      <span>LeseLaut · Free German video course, podcasts, stories &amp; practice · A1–C1 vocabulary &amp; grammar</span>
      <nav aria-label="Learning and help"><Link href="/about" prefetch={false}>About</Link><Link href="/privacy" prefetch={false}>Privacy</Link><Link href="/support" prefetch={false}>Help &amp; contact</Link></nav>
    </div>
    {children}
  </footer>;
}
