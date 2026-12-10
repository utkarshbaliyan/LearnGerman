import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Download, FileText, Headphones, Layers, PlayCircle, Sparkles } from 'lucide-react';
import starter from '@/app/video-course/data/first-week-starter.json';

const TOTAL_WORDS = starter.vocabGroups.reduce((sum, group) => sum + group.words.length, 0);

function resourceIcon(href: string) {
  if (href.includes('episode-0')) return <PlayCircle size={18} aria-hidden="true" />;
  if (href.includes('/stories')) return <BookOpen size={18} aria-hidden="true" />;
  if (href.includes('/podcasts')) return <Headphones size={18} aria-hidden="true" />;
  if (href.includes('/vocabulary')) return <Layers size={18} aria-hidden="true" />;
  if (href.includes('/grammar')) return <FileText size={18} aria-hidden="true" />;
  return <Sparkles size={18} aria-hidden="true" />;
}

export function FirstWeekStarter({ showHeader = true }: { showHeader?: boolean } = {}) {
  return (
    <section id="first-week" className="vc-first-week" aria-labelledby="vc-first-week-heading">
      {showHeader && (
        <div className="vc-section-head">
          <div>
            <span className="reading-eyebrow">For Absolute Beginners · Day 1 to Day {starter.days.length}</span>
            <h2 id="vc-first-week-heading">{starter.title}</h2>
            <p>
              Starting German from zero? Grab the free printable starter PDF, follow this calm 15-minute-a-day plan,
              and pair it with our free audio and interactive tools on leselaut.com.
            </p>
          </div>
        </div>
      )}

      <div className="vc-starter-pdf-card">
        <div className="vc-starter-pdf-copy">
          <span className="vc-starter-badge">
            <FileText size={14} aria-hidden="true" /> Free Printable Starter PDF · A4
          </span>
          <h3>Absolute Beginner Starter Pack ({TOTAL_WORDS} A1 Words + Alphabet &amp; Numbers)</h3>
          <p>
            Everything a day-1 learner needs in one clean guide: the German alphabet with pronunciation cues,
            numbers 0–1,000, {starter.survivalPhrases.length} survival phrases, and {TOTAL_WORDS} essential A1 words
            color-coded by <strong lang="de">der / die / das</strong> with real example sentences.
          </p>
          <ul className="vc-starter-checks" aria-label="Included in the PDF">
            <li><CheckCircle2 size={15} aria-hidden="true" /> 7-day study checklist</li>
            <li><CheckCircle2 size={15} aria-hidden="true" /> Alphabet &amp; 7 tricky sounds</li>
            <li><CheckCircle2 size={15} aria-hidden="true" /> Numbers 0–1,000 + reverse rule</li>
            <li><CheckCircle2 size={15} aria-hidden="true" /> {TOTAL_WORDS} core words &amp; sentences</li>
          </ul>
        </div>
        <div className="vc-starter-pdf-actions">
          <a
            className="vc-btn vc-hero-start"
            href={starter.pdfPath}
            download={starter.pdfFileName}
          >
            <Download size={16} aria-hidden="true" /> Download Free Starter PDF
          </a>
          <a
            className="vc-btn-ghost vc-download-ghost"
            href={starter.pdfPath}
            target="_blank"
            rel="noopener noreferrer"
          >
            Preview PDF in browser
          </a>
        </div>
      </div>

      <div className="vc-week-block">
        <div className="vc-week-subhead">
          <h3><CalendarDays size={18} aria-hidden="true" /> Your 7-Day Beginner Roadmap</h3>
          <span>15–20 min/day · Zero login required</span>
        </div>
        <ol className="vc-week-grid">
          {starter.days.map((item) => (
            <li key={item.day} className="vc-day-card">
              <div className="vc-day-top">
                <span className="vc-day-pill">Day {item.day}</span>
                <span className="vc-day-time">{item.minutes}</span>
              </div>
              <h4>{item.title}</h4>
              <p>{item.goal}</p>
              <Link className="vc-day-link" href={item.actionHref}>
                {item.actionLabel} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </div>

      <div className="vc-resources-block">
        <div className="vc-week-subhead">
          <h3>Free On-Site Resources for Absolute Beginners</h3>
          <span>Hear every word spoken aloud &amp; practise interactively</span>
        </div>
        <div className="vc-resource-grid">
          {starter.onSiteResources.map((res) => (
            <Link
              key={res.title}
              href={res.href}
              className={`vc-resource-card vc-tone-${res.tone}`}
            >
              <span className="vc-resource-top">
                <span className="vc-resource-icon">{resourceIcon(res.href)}</span>
                <span className="vc-resource-tag">{res.tag}</span>
              </span>
              <h4>{res.title}</h4>
              <p>{res.description}</p>
              <span className="vc-resource-cta">
                {res.cta} <ArrowRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
