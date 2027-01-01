'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Check, Headphones, Languages, NotebookText, CheckCircle2, Eye, EyeOff, HelpCircle, Sparkles } from 'lucide-react';
import type { PodcastCompanion } from '@/app/lib/podcast-companions';
import { VideoEmbed } from '@/app/video-course/video-embed';
import { PROGRESS_SYNCED_EVENT } from '@/app/lib/cloud-progress-keys';
import { queueCloudProgress } from '@/app/lib/cloud-progress-save';
import { PODCAST_PROGRESS_STORAGE_KEY, markPodcastEpisode, podcastEpisodeProgress, readPodcastProgress, type PodcastProgress } from '@/app/lib/podcast-progress';
import { recordLearningActivity } from '@/app/lib/learning-activity';

const PODCAST_POSTERS: Record<string, string> = {
  'a1-karte-ab-10-euro-baeckerei': '/video-course/thumbs/a1-p01.webp',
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
  episodePermalink,
}: {
  companion: PodcastCompanion;
  otherEpisodes: Pick<PodcastCompanion, 'slug' | 'title' | 'level'>[];
  episodePermalink?: string;
}) {
  const [showEnglish, setShowEnglish] = useState(true);
  const [revealMistake, setRevealMistake] = useState(false);
  const [dilemmaChoice, setDilemmaChoice] = useState<number | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [podcastProgress, setPodcastProgress] = useState<PodcastProgress>({ episodes: {} });
  const [progressReady, setProgressReady] = useState(false);

  useEffect(() => {
    const refresh = () => {
      try { setPodcastProgress(readPodcastProgress(JSON.parse(localStorage.getItem(PODCAST_PROGRESS_STORAGE_KEY) ?? '{}'))); }
      catch { setPodcastProgress({ episodes: {} }); }
      setProgressReady(true);
    };
    const frame = requestAnimationFrame(refresh);
    const onStorage = (event: StorageEvent) => {
      if (event.key === PODCAST_PROGRESS_STORAGE_KEY || event.key === null) refresh();
    };
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const listened = podcastEpisodeProgress(podcastProgress, companion.slug)?.completed === true;
  function markListened(completed = true) {
    try {
      const latest = readPodcastProgress(JSON.parse(localStorage.getItem(PODCAST_PROGRESS_STORAGE_KEY) ?? '{}'));
      const next = markPodcastEpisode(latest, companion.slug, completed, Date.now());
      if (next === latest) return;
      queueCloudProgress('podcasts', next);
      setPodcastProgress(next);
      if (completed) recordLearningActivity('podcast', companion.slug);
    } catch { /* local progress remains optional if storage is blocked */ }
  }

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

  const hasVideo = !!companion.youtubeId;

  const quizScore = companion.quiz.reduce(
    (sum, q, idx) => sum + (quizAnswers[idx] === q.answerIndex ? 1 : 0),
    0,
  );
  const allQuizAnswered =
    companion.quiz.length > 0 &&
    companion.quiz.every((_, idx) => typeof quizAnswers[idx] === 'number');

  return (
    <main className="pod-companion">
      <header className="pod-hero">
        <span className="pod-series"><Headphones aria-hidden="true" /> LeseLaut Café · Podcasts</span>
        <h1>{companion.title}</h1>
        <div className="pod-meta">
          <span className={`pod-level-badge pod-level-${companion.level.toLowerCase()}`}>{companion.level}</span>
          {hasVideo && `${formatMinutes(companion.durationSec)} min · `}{companion.hosts.join(' & ')}
        </div>
        {companion.videoPending && !hasVideo && <p className="pod-meta">Text version only. There is no audio for this episode right now.</p>}
        {hasVideo && <div className="pod-episode-progress">
          {progressReady && (listened
            ? <span className="pod-listened"><Check aria-hidden="true" /> Episode listened</span>
            : <button type="button" className="pod-btn-secondary" onClick={() => markListened(true)}><Check aria-hidden="true" /> Mark episode listened</button>)}
        </div>}
      </header>
      <div className="pod-workspace">
        {companion.youtubeId && (
          <VideoEmbed
            youtubeId={companion.youtubeId}
            title={companion.youtubeTitle}
            chapters={companion.chapters}
            posterUrl={PODCAST_POSTERS[companion.slug]}
          />
        )}
        <div className="pod-tools">
          {scenes.length > 0 && (
            <details>
              <summary><BookOpen aria-hidden="true" />Transcript <small>DE / EN</small></summary>
              <div className="pod-section-head">
                <button
                  type="button"
                  className="pod-btn-secondary"
                  onClick={() => setShowEnglish((prev) => !prev)}
                  aria-pressed={!showEnglish}
                >
                  {showEnglish ? <EyeOff size={16} /> : <Eye size={16} />}
                  {showEnglish ? 'Hide English' : 'Show English'}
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
            </details>
          )}
          {companion.vocab.length > 0 && (
            <details>
              <summary><Languages aria-hidden="true" />Vocabulary <small>{companion.vocab.length} words</small></summary>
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
                        {item.example_en && (
                          <span className="pod-vocab-ex-en" lang="en">
                            {item.example_en}
                          </span>
                        )}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <details>
            <summary><CheckCircle2 aria-hidden="true" />{hasVideo ? 'Listening practice' : 'Practice'}</summary>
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
            {companion.dilemma && (
              <section className="pod-card pod-dilemma" aria-labelledby="dilemma-heading">
                <div className="pod-card-head">
                  <HelpCircle size={18} aria-hidden="true" />
                  <h2 id="dilemma-heading">What would you do?</h2>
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
            {companion.quiz.length > 0 && (
              <section className="reading-check pod-quiz" aria-labelledby="quiz-heading">
                <h2 id="quiz-heading">{hasVideo ? 'Listening quiz' : 'Story quiz'}</h2>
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
                    onClick={() => { setQuizSubmitted(true); if (hasVideo && !listened) markListened(true); }}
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
          </details>
          <details>
            <summary><NotebookText aria-hidden="true" />Episode notes</summary>
            {companion.breakdown && companion.breakdown.length > 0 && (
              <section className="pod-section" aria-labelledby="phrases-heading">
                <h2 id="phrases-heading">Useful phrases</h2>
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
            {companion.evidenceCards.length > 0 && (
              <section className="pod-section" aria-labelledby="evidence-heading">
                <h2 id="evidence-heading">Everyday examples</h2>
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
            {companion.germanyFacts.length > 0 && (
              <section className="pod-section" aria-labelledby="facts-heading">
                <h2 id="facts-heading">Life in Germany</h2>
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
          </details>
        </div>
      </div>
      {(otherEpisodes.length > 0 || episodePermalink) && (
        <nav className="pod-more-eps" aria-label={otherEpisodes.length > 0 ? 'More podcasts' : 'Episode link'}>
          <h2>{otherEpisodes.length > 0 ? 'More episodes' : 'Episode permalink'}</h2>
          <ul>
            {episodePermalink && (
              <li>
                <Link href={episodePermalink}>
                  <span className={`pod-level-badge pod-level-${companion.level.toLowerCase()}`}>{companion.level}</span>
                  {companion.title}
                </Link>
              </li>
            )}
            {otherEpisodes.map((ep) => (
              <li key={ep.slug}>
                <Link href={`/podcasts/${ep.slug}`}>
                  <span className={`pod-level-badge pod-level-${ep.level.toLowerCase()}`}>{ep.level}</span>
                  {ep.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </main>
  );
}
