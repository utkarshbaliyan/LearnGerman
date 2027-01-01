'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bookmark, Check, CheckCircle2, Layers, List, Volume2 } from 'lucide-react';
import starter from '@/app/video-course/data/first-week-starter.json';
import { ALPHABET_EXERCISES, BASICS_EXERCISES, NUMBERS_EXERCISES, PHRASES_EXERCISES } from '@/app/video-course/data/first-week-exercises';
import type { CourseWord } from '@/app/video-course/course-vocab';
import { GermanWord, useCourseWords, type CourseSource } from '@/app/video-course/course-words';
import { Flashcards } from '@/app/video-course/flashcards';
import { ExerciseSet } from '@/app/video-course/exercise-set';
import { playLine } from '@/app/video-course/audio';
import { onProgressChange, readEpisode, type EpisodeProgress } from '@/app/video-course/progress';

const TABS = [
  { id: 'alpha', label: 'Alphabet', n: 1 },
  { id: 'numbers', label: 'Numbers', n: 2 },
  { id: 'phrases', label: 'Phrases', n: 3 },
  { id: 'vocab', label: 'Vocabulary', n: 4 },
  { id: 'basics', label: 'Basics & Check', n: 5 },
] as const;

type TabId = (typeof TABS)[number]['id'];

const STARTER_SOURCE: CourseSource = {
  episode: 0,
  title: 'Absolute Beginner Starter Course',
  href: '/video-course/first-week',
};

function passed(p: EpisodeProgress, block: string) {
  const b = p.blocks?.[block];
  return !!b && b.total > 0 && b.score / b.total >= 0.8;
}

export function StarterCourse({ words }: { words: CourseWord[] }) {
  const [tab, setTab] = useState<TabId>('alpha');
  const [prog, setProg] = useState<EpisodeProgress>({ blocks: {} });
  const [phraseFilter, setPhraseFilter] = useState<string>('All');
  const [groupId, setGroupId] = useState<string>(starter.vocabGroups[0].id);
  const [vocabMode, setVocabMode] = useState<'list' | 'cards'>('list');

  const sync = useCourseWords(STARTER_SOURCE);

  useEffect(() => {
    const refresh = () => setProg(readEpisode(0));
    refresh();
    return onProgressChange(refresh);
  }, []);

  const wordsByGroup = useMemo(() => {
    const map = new Map<string, CourseWord[]>();
    for (const w of words) {
      const list = map.get(w.section) ?? [];
      list.push(w);
      map.set(w.section, list);
    }
    return map;
  }, [words]);

  const learnedTotal = useMemo(
    () => (sync.hydrated ? words.filter(w => sync.status(w) === 'learned').length : 0),
    [sync, words],
  );
  const reviewTotal = useMemo(
    () => (sync.hydrated ? words.filter(w => sync.status(w) === 'review').length : 0),
    [sync, words],
  );

  const tabDone: Record<TabId, boolean> = {
    alpha: passed(prog, 'alpha'),
    numbers: passed(prog, 'numbers'),
    phrases: passed(prog, 'phrases'),
    vocab: learnedTotal >= 10 || (prog.cards?.known ?? 0) >= 10,
    basics: passed(prog, 'basics'),
  };
  const doneCount = Object.values(tabDone).filter(Boolean).length;
  const pct = Math.round((doneCount / TABS.length) * 100);

  const phraseUses = useMemo(
    () => ['All', ...Array.from(new Set(starter.survivalPhrases.map(p => p.use)))],
    [],
  );
  const visiblePhrases = useMemo(
    () => (phraseFilter === 'All' ? starter.survivalPhrases : starter.survivalPhrases.filter(p => p.use === phraseFilter)),
    [phraseFilter],
  );

  const activeGroup = starter.vocabGroups.find(g => g.id === groupId) ?? starter.vocabGroups[0];
  const activeGroupWords = wordsByGroup.get(activeGroup.id) ?? [];

  function go(next: TabId) {
    setTab(next);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="vc-starter-app">
      <div className="vc-starter-tracker" aria-label="Course progress">
        <div className="vc-starter-tracker-top">
          <div>
            <strong>{pct}% completed</strong>
            <span> · {doneCount} of {TABS.length} sections done</span>
          </div>
          <div className="vc-starter-vocab-stat">
            <span>
              <strong>{learnedTotal}</strong> / {words.length} learned
              {reviewTotal > 0 ? ` · ${reviewTotal} in review` : ''}
            </span>
            <Link href="/vocabulary">Word library →</Link>
          </div>
        </div>
        <div className="vc-stat-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Starter course completion">
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>

      <nav className="vc-steps" aria-label="Starter course sections">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? 'step' : undefined}
            className={tabDone[t.id] ? 'is-done' : undefined}
            onClick={() => setTab(t.id)}
          >
            <span className="vc-step-n">
              {tabDone[t.id] ? <Check size={13} aria-hidden="true" /> : t.n}
            </span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {tab === 'alpha' && (
        <section className="vc-starter-panel" aria-labelledby="st-alpha-h">
          <div className="vc-starter-panel-head">
            <h2 id="st-alpha-h">1. Alphabet &amp; Sounds</h2>
            <p>Tap any letter or word to hear how it sounds in German, then take the quick check below.</p>
          </div>

          <div className="vc-alpha-grid">
            {starter.alphabet.map(a => {
              const spoken = a.example.replace(/\s*\(.*?\)\s*/g, '').trim();
              return (
                <button
                  key={a.letter}
                  type="button"
                  className="vc-sound-tile"
                  onClick={() => playLine({ who: 'T', text: spoken })}
                  aria-label={`Listen to ${a.letter} as in ${spoken}`}
                >
                  <span className="vc-tile-main" lang="de">{a.letter}</span>
                  <span className="vc-tile-cue">{a.name}</span>
                  <span className="vc-tile-ex" lang="de">{a.example} <Volume2 size={12} aria-hidden="true" /></span>
                </button>
              );
            })}
          </div>

          <div className="vc-cheat-grid">
            <article className="vc-cheat-card">
              <span className="vc-cheat-kicker">4 Special Letters</span>
              <h3>Ä, Ö, Ü &amp; ß</h3>
              <dl className="vc-cheat-list">
                {starter.specialLetters.map(item => (
                  <div key={item.letter}>
                    <dt lang="de">{item.letter}</dt>
                    <dd>
                      <span>{item.cue}</span>
                      <button
                        type="button"
                        className="vc-inline-play"
                        onClick={() => playLine({ who: 'T', text: item.example.split(',')[0].trim() })}
                      >
                        <Volume2 size={13} aria-hidden="true" /> <span lang="de">{item.example}</span>
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>
            </article>

            <article className="vc-cheat-card">
              <span className="vc-cheat-kicker">Aussprache</span>
              <h3>7 Tricky Sounds</h3>
              <dl className="vc-cheat-list">
                {starter.trickySounds.map(item => (
                  <div key={item.pair}>
                    <dt lang="de">{item.pair}</dt>
                    <dd>
                      <span>{item.rule}</span>
                      <em lang="de">{item.example}</em>
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          </div>

          <ExerciseSet episode={0} block="alpha" sections={ALPHABET_EXERCISES} />

          <div className="vc-next">
            <button type="button" className="vc-btn vc-hero-start" onClick={() => go('numbers')}>
              Next: Numbers 0–1,000 <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {tab === 'numbers' && (
        <section className="vc-starter-panel" aria-labelledby="st-num-h">
          <div className="vc-starter-panel-head">
            <h2 id="st-num-h">2. Numbers 0–1,000</h2>
            <p>Tap any number to hear it pronounced aloud, then test yourself on the reverse rule.</p>
          </div>

          <div className="vc-num-grid">
            {starter.numbers.zeroToTwelve.map(n => (
              <button
                key={n.n}
                type="button"
                className="vc-sound-tile"
                onClick={() => playLine({ who: 'T', text: n.de })}
              >
                <span className="vc-tile-main">{n.n}</span>
                <span className="vc-tile-ex" lang="de">{n.de} <Volume2 size={12} aria-hidden="true" /></span>
                <span className="vc-tile-cue">{n.say}</span>
              </button>
            ))}
          </div>

          <div className="vc-cheat-grid">
            <article className="vc-cheat-card">
              <span className="vc-cheat-kicker">13–19 (-zehn)</span>
              <h3>Teens</h3>
              <div className="vc-pill-bank">
                {starter.numbers.teens.map(t => (
                  <button key={t.n} type="button" className="vc-mini-pill" onClick={() => playLine({ who: 'T', text: t.de })}>
                    <strong>{t.n}</strong> <span lang="de">{t.de}</span>
                  </button>
                ))}
              </div>
            </article>

            <article className="vc-cheat-card">
              <span className="vc-cheat-kicker">20–1,000 (-zig)</span>
              <h3>Tens &amp; Hundreds</h3>
              <div className="vc-pill-bank">
                {starter.numbers.tens.map(t => (
                  <button key={t.n} type="button" className="vc-mini-pill" onClick={() => playLine({ who: 'T', text: t.de })}>
                    <strong>{t.n}</strong> <span lang="de">{t.de}</span>
                  </button>
                ))}
              </div>
            </article>

            <article className="vc-cheat-card vc-cheat-card-wide">
              <span className="vc-cheat-kicker">21–99 · The Reverse Rule</span>
              <h3>Say ones + und + tens (as one word)</h3>
              <div className="vc-reverse-grid">
                {starter.numbers.reverseExamples.map(r => (
                  <button key={r.n} type="button" className="vc-sound-tile" onClick={() => playLine({ who: 'T', text: r.de })}>
                    <span className="vc-tile-main">{r.n}</span>
                    <span className="vc-tile-ex" lang="de">{r.de} <Volume2 size={12} aria-hidden="true" /></span>
                    <span className="vc-tile-cue">&ldquo;{r.literal}&rdquo;</span>
                  </button>
                ))}
              </div>
            </article>
          </div>

          <ExerciseSet episode={0} block="numbers" sections={NUMBERS_EXERCISES} />

          <div className="vc-next">
            <button type="button" className="vc-btn vc-hero-start" onClick={() => go('phrases')}>
              Next: Survival Phrases <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {tab === 'phrases' && (
        <section className="vc-starter-panel" aria-labelledby="st-phr-h">
          <div className="vc-starter-panel-head">
            <h2 id="st-phr-h">3. {starter.survivalPhrases.length} Survival Phrases</h2>
            <p>Tap any phrase to hear it aloud, filter by situation, and complete the quick practice.</p>
          </div>

          <div className="vc-bank-filters" role="tablist" aria-label="Filter phrases by situation">
            {phraseUses.map(u => (
              <button
                key={u}
                type="button"
                role="tab"
                aria-selected={phraseFilter === u}
                className="vc-chip"
                onClick={() => setPhraseFilter(u)}
              >
                {u}
              </button>
            ))}
          </div>

          <ul className="vc-phrase-list">
            {visiblePhrases.map(p => (
              <li key={p.de} className="vc-phrase-item">
                <div>
                  <strong lang="de">{p.de}</strong>
                  <span>{p.en}</span>
                </div>
                <div className="vc-phrase-right">
                  <span className="vc-tag">{p.use}</span>
                  <button
                    type="button"
                    className="vc-word-play"
                    aria-label={`Listen: ${p.de}`}
                    onClick={() => playLine({ who: 'T', text: p.de })}
                  >
                    <Volume2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <ExerciseSet episode={0} block="phrases" sections={PHRASES_EXERCISES} />

          <div className="vc-next">
            <button type="button" className="vc-btn vc-hero-start" onClick={() => go('vocab')}>
              Next: {words.length} Core A1 Words <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {tab === 'vocab' && (
        <section className="vc-starter-panel" aria-labelledby="st-voc-h">
          <div className="vc-starter-panel-head">
            <h2 id="st-voc-h">4. Core A1 Vocabulary ({words.length} words)</h2>
            <p>
              Pick one topic at a time. Every word you mark <strong>Learned</strong> or <strong>Review</strong> syncs straight to your{' '}
              <Link href="/vocabulary">Vocabulary</Link> and <Link href="/review">Review</Link> deck.
            </p>
          </div>

          <div className="vc-bank-filters" role="tablist" aria-label="Vocabulary themes">
            {starter.vocabGroups.map(g => {
              const gWords = wordsByGroup.get(g.id) ?? [];
              const gDone = sync.hydrated ? gWords.filter(w => sync.status(w) === 'learned').length : 0;
              return (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={groupId === g.id}
                  className="vc-chip"
                  onClick={() => setGroupId(g.id)}
                >
                  {g.title.replace(/^\d+\.\s*/, '')} <small>{gDone}/{gWords.length}</small>
                </button>
              );
            })}
          </div>

          <div className="vc-vocab-toolbar">
            <div>
              <h3>{activeGroup.title}</h3>
              <p className="vc-note">{activeGroup.tip}</p>
            </div>
            <div className="vc-seg" role="group" aria-label="Study mode">
              <button type="button" aria-pressed={vocabMode === 'list'} onClick={() => setVocabMode('list')}>
                <List size={14} aria-hidden="true" /> Word list
              </button>
              <button type="button" aria-pressed={vocabMode === 'cards'} onClick={() => setVocabMode('cards')}>
                <Layers size={14} aria-hidden="true" /> Flashcards
              </button>
            </div>
          </div>

          {vocabMode === 'cards' ? (
            <Flashcards key={activeGroup.id} episode={0} words={activeGroupWords} source={STARTER_SOURCE} />
          ) : (
            <ul className="vc-bank-grid">
              {activeGroupWords.map(w => {
                const s = sync.status(w);
                return (
                  <li key={`${activeGroup.id}-${w.de}`} className={`vc-word is-${s}`}>
                    <div className="vc-word-top">
                      <strong><GermanWord text={w.de} /></strong>
                      <button
                        type="button"
                        className="vc-word-play"
                        aria-label={`Listen: ${w.de}`}
                        onClick={() => playLine({ who: 'T', text: w.de })}
                      >
                        <Volume2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <span className="vc-word-en">{w.en}</span>
                    <div className="vc-word-actions">
                      <button
                        type="button"
                        aria-pressed={s === 'review'}
                        className="vc-mark-review"
                        onClick={() => sync.mark(w, s === 'review' ? 'new' : 'review')}
                      >
                        <Bookmark size={14} aria-hidden="true" /> Review
                      </button>
                      <button
                        type="button"
                        aria-pressed={s === 'learned'}
                        className="vc-mark-learned"
                        onClick={() => sync.mark(w, s === 'learned' ? 'new' : 'learned')}
                      >
                        <Check size={14} aria-hidden="true" /> Learned
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="vc-sentence-box">
            <h4>Practice sentences for this topic</h4>
            <ul>
              {activeGroup.sentences.map(s => (
                <li key={s.de}>
                  <div>
                    <strong lang="de">{s.de}</strong>
                    <span>{s.en}</span>
                  </div>
                  <button
                    type="button"
                    className="vc-word-play"
                    aria-label={`Listen: ${s.de}`}
                    onClick={() => playLine({ who: 'T', text: s.de })}
                  >
                    <Volume2 size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="vc-next">
            <button type="button" className="vc-btn vc-hero-start" onClick={() => go('basics')}>
              Next: Basics &amp; Final Check <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {tab === 'basics' && (
        <section className="vc-starter-panel" aria-labelledby="st-bas-h">
          <div className="vc-starter-panel-head">
            <h2 id="st-bas-h">5. Basics &amp; Sentence Check</h2>
            <p>Sort der/die/das nouns, build real German sentences, and complete the starter check.</p>
          </div>

          <ExerciseSet episode={0} block="basics" sections={BASICS_EXERCISES} />

          {tabDone.basics && (
            <div className="vc-starter-done-banner" role="status">
              <CheckCircle2 size={20} aria-hidden="true" />
              <div>
                <strong>Starter Check passed!</strong> You&apos;re ready for{' '}
                <Link href="/video-course/a1/episode-0">Episode 0 (Cheat sheet)</Link> or{' '}
                <Link href="/video-course/a1/episode-1">Episode 1 (Im Café)</Link>.
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
