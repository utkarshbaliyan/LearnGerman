import Link from 'next/link';
import { ArrowRight, Mail, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { pageMetadata, breadcrumbs } from '@/app/lib/seo';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { ACTIVE_LEARNING_ENABLED } from '@/app/lib/feature-availability';

export const metadata = pageMetadata(
  'LeseLaut Help and Contact',
  'Get help with your LeseLaut account, saved progress and German learning materials. Contact the team or suggest a content fix.',
  '/support',
);

export default function SupportPage() {
  return (
    <div className="site-shell">
      <SiteHeader active="info" />
      <main className="discovery-page">
        <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Help & contact', path: '/support' }])} />

        <header className="discovery-intro">
          <span className="reading-eyebrow">Help &amp; Contact</span>
          <h1>How can we help?</h1>
          <p>
            Have a question about your account, synced progress, or a German lesson? Reach out anytime — we read every message and keep improving the library.
          </p>
          <div className="discovery-actions">
            <a className="discovery-action-primary" href="mailto:leselaut.team@gmail.com">
              <Mail size={16} aria-hidden="true" className="ll-inline-icon" /> Email leselaut.team@gmail.com
            </a>
            <Link href="/account">Manage account</Link>
          </div>
        </header>

        <section className="discovery-levels" aria-label="Support topics">
          <article className="discovery-level">
            <h2><UserCheck size={18} aria-hidden="true" className="ll-inline-icon" /> Account &amp; synced progress</h2>
            <p>
              Use “Forgot password?” on the <Link href="/account">account page</Link> for a recovery email, and open the link in the same browser where you requested it. Sign in with the same account on each device to sync your stories, streaks, and vocabulary deck.
            </p>
            <Link className="discovery-more" href="/account">Go to Account →</Link>
          </article>

          <article className="discovery-level">
            <h2><Sparkles size={18} aria-hidden="true" className="ll-inline-icon" /> Spot a typo or translation issue?</h2>
            <p>
              If a German sentence, English gloss, word gender, or audio clip looks off, email <a href="mailto:leselaut.team@gmail.com">leselaut.team@gmail.com</a> with the page URL and the line you noticed so we can fix it promptly.
            </p>
            <a className="discovery-more" href="mailto:leselaut.team@gmail.com?subject=LeseLaut%20content%20feedback">Send feedback <ArrowRight size={14} aria-hidden="true" className="ll-inline-icon" /></a>
          </article>

          <article className="discovery-level">
            <h2><ShieldCheck size={18} aria-hidden="true" className="ll-inline-icon" /> Privacy &amp; data export</h2>
            <p>
              You can download a copy of your learning data or delete your account anytime. When emailing support, please leave out passwords, API keys, or private personal documents.
            </p>
            <Link className="discovery-more" href="/privacy">Privacy &amp; your data →</Link>
          </article>

          <article className="discovery-level">
            <h2><ArrowRight size={18} aria-hidden="true" className="ll-inline-icon" /> Self-study guidance</h2>
            <p>
              Not sure whether to start with the A1 Animated Video Course, LeseLaut Café Podcasts, or leveled stories? Follow our step-by-step roadmap to pick your starting point.
            </p>
            <Link className="discovery-more" href="/course">Open self-study roadmap →</Link>
          </article>
        </section>

        {ACTIVE_LEARNING_ENABLED && (
          <section className="discovery-guide">
            <h2>Practice limits</h2>
            <p>Writing and speaking checks have a shared daily limit. If it runs out, reading, audio, and your saved vocabulary still work as normal.</p>
          </section>
        )}
      </main>
    </div>
  );
}
