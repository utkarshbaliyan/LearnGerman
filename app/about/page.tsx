import Link from 'next/link';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs, creator, organization, absoluteUrl } from '@/app/lib/seo';
export const metadata = pageMetadata('About LeseLaut — German through Stories', 'Learn about LeseLaut, its creator, editorial workflow, and how free German stories, audio, vocabulary and grammar practice are maintained.', '/about');
const aboutSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'AboutPage', '@id': `${absoluteUrl('/about')}#webpage`, url: absoluteUrl('/about'), name: 'About LeseLaut', isPartOf: { '@id': `${absoluteUrl('/')}#website` }, about: { '@id': organization['@id'] }, author: { '@id': creator['@id'] } },
    organization,
    creator,
  ],
};
export default function AboutPage() {
  return <div className="site-shell"><SiteHeader active="today" /><main className="discovery-page">
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }])} />
    <StructuredData data={aboutSchema} />
    <article className="discovery-guide">
      <h1>About LeseLaut</h1>
      <p>LeseLaut is a German-learning project built around stories you can read, hear and revisit. The goal is to make everyday German easier to approach through context, English support and regular practice.</p>
      <h2>What you can study</h2>
      <p>Explore <Link href="/stories">German stories from A1 to B2</Link>, three <Link href="/books">longer readers</Link>, <Link href="/stories/practice">everyday reading and listening practice</Link>, vocabulary cards and <Link href="/grammar">grammar practice</Link>. The <Link href="/course">self-study course guide</Link> explains how to combine them.</p>
      <h2>Creator and editorial process</h2>
      <p>LeseLaut is independently designed, built and maintained by <strong>Utkarsh Baliyan</strong> as an open, free self-study project (<a href="https://github.com/utkarshbaliyan/LearnGerman" rel="noreferrer">source code on GitHub</a>). Every lesson and story follows an explicit CEFR-informed progression from A1 fundamentals through B2 reading and C1 grammar reference, with automated schema, audio, and link checks before each release.</p>
      <p>Grammar explanations are cross-checked against primary German linguistic references including IDS grammis and the official German orthography rules. Vocabulary lists include noun genders (<em>der / die / das</em>), English glosses, and credit their underlying open dictionary sources so learners can verify every entry.</p>
      <h2>How the learning method fits together</h2>
      <p>LeseLaut combines comprehensible input with active recall: you read and listen to leveled German texts (654 stories and three 200-page novels), check English translations only when needed, save unfamiliar words with one tap into a spaced-repetition (FSRS) review deck, and reinforce sentence structure across 144 interactive grammar lessons. No paywall or sign-up is required to start learning.</p>
      <h2>Content and level labels</h2>
      <p>This is a beta project. AI-assisted material and narration can contain errors. The level labels are editorial guides to practice; they are not independent CEFR certification. The material still needs independent teacher review and learner testing. Use the <Link href="/vocabulary/sources">vocabulary source notes</Link> and <Link href="/grammar/reference#sources">grammar references</Link> to inspect the underlying sources.</p>
      <h2>Help improve the material</h2>
      <p>If a sentence, translation, word meaning or recording seems wrong, email <a href="mailto:leselaut.team@gmail.com">leselaut.team@gmail.com</a> with the page address and the specific issue. Avoid including passwords or private learner work.</p>
      <p><Link href="/support">Help and contact</Link> · <Link href="/privacy">Privacy and learning data</Link></p>
    </article>
  </main></div>;
}
