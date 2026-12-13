'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, HelpCircle, Sparkles } from 'lucide-react';
import type { PodcastCompanion } from '@/app/lib/podcast-companions';
import { VideoEmbed } from '@/app/video-course/video-embed';

const PODCAST_POSTERS: Record<string, string> = {
  'a1-first-24-hours-germany': '/video-course/thumbs/a1-p01.webp',
  'a2-german-landlord-trap': '/video-course/thumbs/a2-p01.webp',
  'b1-brutto-vs-netto-2027': '/video-course/thumbs/b1-p01.webp',
};

function formatMinutes(sec: number): number {
  return Math.max(1, Math.round(sec / 60));
}

function articleClass(article: string): string {
  const a = article.toLowerCase();
  if (a === 'der') return 'pod-art pod-art-der';
  if (a === 'die') return 'pod-art pod-art-die';
  if (a === 'das') return 'pod-art pod-art-das';
  if (a === 'plural' || a === 'pl') return 'pod-art pod-art-pl';
  return 'pod-art pod-art-verb';
}

export function PodcastCompanionView({
  companion,
  otherEpisodes,
}: {
  companion: PodcastCompanion;
  otherEpisodes: PodcastCompanion[];
}) {
  const [showEnglish, setShowEnglish] = useState(true);
  const [revealMistake, setRevealMistake] = useState(false);
  const [dilemmaChoice, setDilemmaChoice] = useState<number | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Group transcript lines by scene
  const scenes: { scene: string; lines: PodcastCompanion['transcript'] }[] = [];
  for (const line of companion.transcript) {
    const last = scenes[scenes.length - 1];
    if (last && last.scene === line.scene) {
      last.lines.push(line);
    } else {
      scenes.push({ scene: line.scene, lines: [line] });
    }
  }

  const quizScore = companion.quiz.reduce(
    (sum, q, idx) => sum + (quizAnswers[idx] === q.answerIndex ? 1 : 0),
    0,
  );
  const allQuizAnswered =
    companion.quiz.length > 0 &&
    companion.quiz.every((_, idx) => typeof quizAnswers[idx] === 'number');

  return (
    <main className="reading-reader pod-companion" data-level={companion.level.toLowerCase()}>
      <Link className="reading-back" href="/podcasts">
        <ArrowLeft size={17} />
        All LeseLaut Café podcasts
      </Link>

      <header className="pod-hero">
        <div className="pod-badges">
          <span className={`pod-level-badge pod-level-${companion.level.toLowerCase()}`}>
            {companion.level} Podcast Companion
          </span>
          <span className="pod-meta-pill">{companion.id}</span>
          <span className="pod-meta-pill">~{formatMinutes(companion.durationSec)} min</span>
          <span className="pod-meta-pill">{Math.round(companion.storySpeed * 100)}% story speed</span>
        </div>
        <h1>{companion.title}</h1>
        <p className="pod-subtitle">
          <strong>LeseLaut Café</strong> · Hosts: {companion.hosts.join(' & ')}
          {companion.guests.length > 0 ? ` · Guest: ${companion.guests.join(', ')}` : ''} · Grammar:{' '}
          <span>{companion.grammarFocus}</span>
        </p>
      </header>

      <section className="pod-video-section" aria-label="Podcast video player">
        <VideoEmbed
          youtubeId={companion.youtubeId ?? ''}
          title={companion.youtubeTitle}
          chapters={companion.chapters}
          posterUrl={PODCAST_POSTERS[companion.slug] ?? null}
          fallbackNote="Transcript, vocabulary, real Germany rules & quiz below are ready now."
        />
      </section>

      {/* Spot the Mistake */}
      {companion.spotTheMistake?.prompt && (
        <section className="pod-card pod-callout" aria-labelledby="spot-heading">
          <div className="pod-card-head">
            <Sparkles size={18} aria-hidden="true" />
            <h2 id="spot-heading">Spot the Mistake Challenge</h2>
          </div>
          <p>{companion.spotTheMistake.prompt}</p>
          {companion.spotTheMistake.reveal && (
            <div className="pod-reveal-wrap">
              <button
                type="button"
                className="pod-btn-secondary"
                onClick={() => setRevealMistake((prev) => !prev)}
                aria-expanded={revealMistake}
              >
                {revealMistake ? <EyeOff size={16} /> : <Eye size={16} />}
                {revealMistake ? 'Hide answer' : 'Reveal the mistake'}
              </button>
              {revealMistake && <p className="pod-reveal-box">{companion.spotTheMistake.reveal}</p>}
            </div>
          )}
        </section>
      )}

      {/* Visual Germany Evidence Cards */}
      {companion.evidenceCards.length > 0 && (
        <section className="pod-section" aria-labelledby="evidence-heading">
          <h2 id="evidence-heading">Real Germany Evidence Cards</h2>
          <div className="pod-evidence-grid">
            {companion.evidenceCards.map((card) => (
              <article key={card.id} className="pod-evidence-card">
                {card.badge && <span className="pod-evidence-badge">{card.badge}</span>}
                <h3>{card.title}</h3>
                {card.subtitle && <p className="pod-evidence-sub">{card.subtitle}</p>}
                {card.rows && card.rows.length > 0 && (
                  <dl className="pod-evidence-rows">
                    {card.rows.map(([label, value], i) => (
                      <div key={i}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Key Vocabulary */}
      {companion.vocab.length > 0 && (
        <section className="pod-section" aria-labelledby="vocab-heading">
          <div className="pod-section-head">
            <h2 id="vocab-heading">Key Vocabulary ({companion.vocab.length} words)</h2>
            <span className="pod-legend">
              <span className="pod-art pod-art-der">der</span>
              <span className="pod-art pod-art-die">die</span>
              <span className="pod-art pod-art-das">das</span>
            </span>
          </div>
          <ul className="pod-vocab-grid">
            {companion.vocab.map((item) => (
              <li key={item.de} className="pod-vocab-card">
                <div className="pod-vocab-top">
                  <strong lang="de">{item.de}</strong>
                  <span className={articleClass(item.article)}>{item.article}</span>
                </div>
                <p className="pod-vocab-en">{item.en}</p>
                {item.example_de && (
                  <p className="pod-vocab-ex" lang="de">
                    {item.example_de}
                    {showEnglish && item.example_en && (
                      <span className="pod-vocab-ex-en" lang="en">
                        {item.example_en}
                      </span>
                    )}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Interactive Story Transcript */}
      {scenes.length > 0 && (
        <section className="pod-section" aria-labelledby="transcript-heading">
          <div className="pod-section-head">
            <h2 id="transcript-heading">Interactive Episode Transcript</h2>
            <button
              type="button"
              className="pod-btn-secondary"
              onClick={() => setShowEnglish((prev) => !prev)}
              aria-pressed={!showEnglish}
            >
              {showEnglish ? <EyeOff size={16} /> : <Eye size={16} />}
              {showEnglish ? 'Switch to German-only challenge' : 'Show Dual Subtitles (DE + EN)'}
            </button>
          </div>
          <div className="pod-scenes">
            {scenes.map((sc, sIdx) => (
              <div key={sIdx} className="pod-scene-block">
                <h3 lang="de">{sc.scene}</h3>
                <ol className="pod-dialogue">
                  {sc.lines.map((ln, lIdx) => (
                    <li key={lIdx} className="pod-line">
                      <span className="pod-speaker">{ln.speaker}</span>
                      <div className="pod-line-body">
                        <p className="pod-line-de" lang="de">
                          {ln.de}
                        </p>
                        {showEnglish && ln.en && <p className="pod-line-en">{ln.en}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Dilemma */}
      {companion.dilemma && (
        <section className="pod-card pod-dilemma" aria-labelledby="dilemma-heading">
          <div className="pod-card-head">
            <HelpCircle size={18} aria-hidden="true" />
            <h2 id="dilemma-heading">What Would YOU Do in Germany?</h2>
          </div>
          <p className="pod-dilemma-prompt">{companion.dilemma.prompt_en}</p>
          <div className="pod-options" role="group" aria-label="Dilemma choices">
            {companion.dilemma.options.map((opt, idx) => {
              const selected = dilemmaChoice === idx;
              const isBest = idx === companion.dilemma?.best_index;
              const stateClass =
                dilemmaChoice === null
                  ? ''
                  : isBest
                    ? 'pod-opt-correct'
                    : selected
                      ? 'pod-opt-wrong'
                      : '';
              return (
                <button
                  key={idx}
                  type="button"
                  className={`pod-option-btn ${stateClass}`}
                  onClick={() => setDilemmaChoice(idx)}
                >
                  <span className="pod-opt-letter">{String.fromCharCode(65 + idx)}</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
          {dilemmaChoice !== null && companion.dilemma.reveal_lines && (
            <div className="pod-reveal-box">
              {companion.dilemma.reveal_lines.map((rl, i) => (
                <p key={i}>{rl.de}</p>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Authentic Spoken Phrases & Grammar */}
      {companion.breakdown.length > 0 && (
        <section className="pod-section" aria-labelledby="phrases-heading">
          <h2 id="phrases-heading">Authentic Spoken Phrases</h2>
          <ul className="pod-phrase-list">
            {companion.breakdown.map((item, idx) => (
              <li key={idx} className="pod-phrase-card">
                <p className="pod-phrase-de" lang="de">
                  {item.phrase_de}
                </p>
                <p className="pod-phrase-en">{item.phrase_en}</p>
                {item.note && <p className="pod-phrase-note">{item.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {companion.grammarTakeaway && (
        <section className="pod-card pod-grammar" aria-labelledby="grammar-heading">
          <h2 id="grammar-heading">Grammar Takeaway: {companion.grammarTakeaway.title}</h2>
          <p>{companion.grammarTakeaway.summary}</p>
          {companion.grammarTakeaway.examples && companion.grammarTakeaway.examples.length > 0 && (
            <ul className="pod-grammar-examples">
              {companion.grammarTakeaway.examples.map(([de, en], idx) => (
                <li key={idx}>
                  <strong lang="de">{de}</strong>
                  <span>{en}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Real Germany Survival Rules */}
      {companion.germanyFacts.length > 0 && (
        <section className="pod-section" aria-labelledby="facts-heading">
          <h2 id="facts-heading">Real Germany Survival Rules</h2>
          <ol className="pod-facts-list">
            {companion.germanyFacts.map((fact, idx) => (
              <li key={idx} className="pod-fact-card">
                <h3>{fact.title}</h3>
                <p>{fact.detail}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Kiki's Listening Sprint Quiz */}
      {companion.quiz.length > 0 && (
        <section className="reading-check pod-quiz" aria-labelledby="quiz-heading">
          <h2 id="quiz-heading">Kiki&apos;s Listening Sprint Quiz</h2>
          {companion.quiz.map((q, qIdx) => (
            <fieldset key={qIdx}>
              <legend>
                {qIdx + 1}. {q.question}
              </legend>
              {q.options.map((opt, oIdx) => {
                const checked = quizAnswers[qIdx] === oIdx;
                return (
                  <label key={oIdx}>
                    <input
                      type="radio"
                      name={`pod-quiz-${qIdx}`}
                      checked={checked}
                      onChange={() => {
                        setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }));
                        setQuizSubmitted(false);
                      }}
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
              {quizSubmitted && (
                <p
                  className={
                    quizAnswers[qIdx] === q.answerIndex ? 'reading-correct' : 'reading-retry'
                  }
                >
                  {quizAnswers[qIdx] === q.answerIndex
                    ? 'Correct!'
                    : `Best answer: ${q.options[q.answerIndex]}`}
                </p>
              )}
            </fieldset>
          ))}
          <div className="pod-quiz-actions">
            <button
              type="button"
              className="pod-btn-primary"
              disabled={!allQuizAnswered}
              onClick={() => setQuizSubmitted(true)}
            >
              Check my answers
            </button>
            {quizSubmitted && (
              <span className="pod-quiz-score">
                <CheckCircle2 size={18} aria-hidden="true" />
                Score: {quizScore} / {companion.quiz.length}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Continue Learning */}
      <section className="pod-card pod-next-box">
        <h2>Continue with LeseLaut</h2>
        <p>
          Want structured A1–B1 grammar, dialogues, and interactive drills? Start Episode 1 of our
          animated German Video Course or explore another LeseLaut Café Podcast companion.
        </p>
        <div className="pod-next-links">
          <Link className="pod-btn-primary" href="/video-course/a1/episode-1">
            Start A1 Video Course (Episode 1) <ArrowRight size={16} />
          </Link>
          <Link className="pod-btn-secondary" href="/stories">
            Browse all German stories
          </Link>
        </div>
        {otherEpisodes.length > 0 && (
          <div className="pod-more-eps">
            <h3>More LeseLaut Café Podcast Companions</h3>
            <ul>
              {otherEpisodes.map((ep) => (
                <li key={ep.slug}>
                  <Link href={`/stories/${ep.slug}`}>
                    <span className={`pod-level-badge pod-level-${ep.level.toLowerCase()}`}>
                      {ep.level}
                    </span>
                    <span>{ep.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </main>
  );
}
