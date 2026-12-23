import { pageMetadata, breadcrumbs, faqPage } from '@/app/lib/seo';
import Link from "next/link";
import { SiteHeader } from "@/app/components/site-header";
import { StructuredData } from "@/app/components/structured-data";
import { RECALL_SHEETS } from "./sheets";

const CHEAT_SHEET_FAQS = [
  {
    question: 'What are the 4 German cases?',
    answer: 'German has four cases: Nominativ (the subject — who or what acts), Akkusativ (the direct object — whom or what is acted on), Dativ (the indirect object — to or for whom), and Genitiv (possession — whose).',
  },
  {
    question: 'How do der, die, das change across cases?',
    answer: 'In the accusative, only masculine changes: der becomes den (ein → einen). In the dative, all four change: der → dem, die → der, das → dem, and plural die → den (+ -n on most plural nouns).',
  },
  {
    question: 'Which German prepositions always take the dative?',
    answer: 'The core dative prepositions are aus, außer, bei, mit, nach, seit, von, and zu. Contractions like zum (zu dem), zur (zu der), beim (bei dem), and vom (von dem) are standard in everyday German.',
  },
  {
    question: 'When do two-way prepositions take accusative vs. dative?',
    answer: 'Use the accusative after in, an, auf, unter, über, vor, hinter, neben, and zwischen when showing movement toward a destination (wohin?). Use the dative when showing a static location (wo?).',
  },
];

export const metadata = pageMetadata('German Cases Cheat Sheet: der, die, das & Endings', 'Free German cases cheat sheet for nominative, accusative, dative and genitive: der/die/das article tables, pronouns, adjective endings and prepositions.', '/grammar/cheat-sheets');
export default function GrammarCheatSheets() {
  return <main className="site-shell grammar-page" id="top">
    <SiteHeader active="grammar" />
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'German grammar', path: '/grammar' }, { name: 'Case cheat sheets', path: '/grammar/cheat-sheets' }])} />
    <StructuredData data={faqPage(CHEAT_SHEET_FAQS)} />
    <div className="recall-page">
      <header className="recall-header"><Link href="/grammar">← Grammar lessons</Link><p className="recall-eyebrow">Grammar · Quick reference</p><h1>German cases cheat sheet: der, die, das &amp; endings</h1><p>Find a form, recall the pattern, then use it in your own sentence. Core A1–B1 German case tables for articles, pronouns, prepositions, and adjective endings, with rarer forms clearly marked.</p><div className="recall-case-key"><span>Nominativ · who?</span><span>Akkusativ · whom / what?</span><span>Dativ · to whom?</span><span>Genitiv · whose?</span></div></header>
      <div className="recall-layout">
        <nav className="recall-nav" aria-label="Cheat sheet topics"><h2>Jump to a table</h2>{RECALL_SHEETS.map((sheet, i) => <a key={sheet.id} href={`#${sheet.id}`}><span>{String(i + 1).padStart(2, "0")}</span>{sheet.title.split(" · ")[0]}</a>)}</nav>
        <div className="recall-sheets">{RECALL_SHEETS.map((sheet, i) => <section key={sheet.id} id={sheet.id} className="recall-sheet" aria-labelledby={`${sheet.id}-title`}>
          <div className="recall-sheet-heading"><span>{String(i + 1).padStart(2, "0")}</span><h2 id={`${sheet.id}-title`}>{sheet.title}</h2></div><p>{sheet.note}</p>
          <div className="recall-table-scroll" tabIndex={0} role="region" aria-label={`${sheet.title} table; scroll horizontally on smaller screens`}><table><caption>{sheet.title}</caption><thead><tr>{sheet.columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead><tbody>{sheet.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => index === 0 ? <th scope="row" key={index}>{cell}</th> : <td key={index}>{cell}</td>)}</tr>)}</tbody></table></div>
          {sheet.tip && <p className="recall-tip"><strong>Remember:</strong> {sheet.tip}</p>}<a className="recall-top" href="#top">Back to topics ↑</a>
        </section>)}
          <section className="recall-sheet" aria-labelledby="cheat-sheet-faq-title">
            <h2 id="cheat-sheet-faq-title">German cases: common questions</h2>
            {CHEAT_SHEET_FAQS.map((item) => <div key={item.question}><h3>{item.question}</h3><p>{item.answer}</p></div>)}
          </section>
          <section className="recall-sheet" aria-labelledby="cheat-sheet-lessons-title">
            <h2 id="cheat-sheet-lessons-title">Practise each case step by step</h2>
            <ul>
              <li><Link href="/grammar/lessons/der-die-das-gender">der, die, das: German noun gender rules</Link></li>
              <li><Link href="/grammar/lessons/accusative-case">German accusative case: articles &amp; examples</Link></li>
              <li><Link href="/grammar/lessons/dative-case">German dative case: articles, pronouns &amp; verbs</Link></li>
              <li><Link href="/grammar/lessons/dative-prepositions">German dative prepositions (aus, bei, mit, nach, seit, von, zu)</Link></li>
              <li><Link href="/grammar/lessons/two-way-prepositions-wechselpraepositionen">Two-way prepositions: accusative or dative?</Link></li>
              <li><Link href="/grammar/lessons/adjective-endings">German adjective endings: complete table</Link></li>
            </ul>
            <p>Prefer pictures? Get the <Link href="/maps">free one-page <span lang="de">den Tisch</span> or <span lang="de">dem Tisch</span> map (PDF)</Link>.</p>
          </section>
          <footer className="recall-sources"><h2>Reference sources</h2><p>For more detail, consult <a href="https://grammis.ids-mannheim.de/systematische-grammatik/373">IDS grammis on possessives</a>, <a href="https://deutsch.lingolia.com/en/grammar/declension">Lingolia on cases</a>, and <a href="https://deutsch.lingolia.com/en/grammar/adjectives/declension">Lingolia on adjective declension</a>. These sheets summarize common patterns; individual verbs, nouns and prepositions can have additional uses.</p><Link href="/grammar">Return to grammar practice →</Link></footer>
        </div>
      </div>
    </div>
  </main>;
}
