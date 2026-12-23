import Link from 'next/link';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs } from '@/app/lib/seo';
import { grammarLessonPath } from '@/app/grammar/seo';

const MAP_PDF = '/maps/den-tisch-dem-tisch-v1.pdf';

export const metadata = pageMetadata('Free German Grammar Maps (PDF)', 'Free one-page German grammar map: den Tisch or dem Tisch? See when all nine two-way prepositions take Akkusativ or Dativ. No sign-up needed.', '/maps');

export default function GrammarMaps() {
  return <div className="site-shell"><SiteHeader active="grammar" /><main className="discovery-page">
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'German grammar', path: '/grammar' }, { name: 'Free grammar maps', path: '/maps' }])} />
    <header className="discovery-intro"><h1>Free German grammar maps</h1><p>One page, one question, lots of pictures. Open the PDF, save it or print it. No sign-up needed.</p></header>
    <section className="grammar-map" aria-labelledby="map-den-dem">
      <div>
        <h2 id="map-den-dem"><span lang="de">den Tisch</span> or <span lang="de">dem Tisch</span>?</h2>
        <p>Ask one question: is it going somewhere new?</p>
        <div className="discovery-actions"><a className="discovery-action-primary" href={MAP_PDF}>Open the free PDF</a><Link href={grammarLessonPath('a2-1-2')}>Practise the rule</Link></div>
        <p className="grammar-map-note">A1–A2 · 1 page · A4</p>
        <dl>
          <div><dt><span lang="de">Wohin?</span> Yes, to a new place. Use Akkusativ.</dt><dd><span lang="de">Kiki fliegt auf <strong>den</strong> Tisch.</span> Kiki flies onto the table.</dd></div>
          <div><dt><span lang="de">Wo?</span> No, it’s already there. Use Dativ.</dt><dd><span lang="de">Kiki sitzt auf <strong>dem</strong> Tisch.</span> Kiki is sitting on the table.</dd></div>
        </dl>
        <p>The map covers all nine two-way prepositions: <span lang="de">an, auf, hinter, in, neben, über, unter, vor</span> and <span lang="de">zwischen</span>. It also has the short forms, one common trap and a quick quiz.</p>
      </div>
      <a className="grammar-map-preview" href={MAP_PDF} aria-label="Open the den Tisch or dem Tisch map (PDF)">
        <img src="/maps/den-tisch-dem-tisch-v1.webp" alt="" width={960} height={1359} decoding="async" />
      </a>
    </section>
    <p>Want every case in one place? Open the <Link href="/grammar/cheat-sheets">German case tables</Link>.</p>
  </main></div>;
}
