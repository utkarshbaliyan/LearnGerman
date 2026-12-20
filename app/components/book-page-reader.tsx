'use client';

import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, Plus, RotateCcw, Undo2, Volume2 } from 'lucide-react';
import { createNarrationHighlighter, narrationTokens, spokenWordAt, validNarrationTiming, type NarrationAsset, type NarrationTiming } from '@/app/lib/reading-narration';
import { normalizeNarrationSpeed, readSavedNarrationSpeed, writeSavedNarrationSpeed } from '@/app/components/reading-narration';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useReaderWordStack } from './reader-word-stack';
import type { WordSource } from '@/app/lib/progress-sync';

const wordKey = (word: string) => word.toLowerCase().replace(/[^a-zäöüßé]/g, '');
const ALLOWED_SPEEDS = [.75, .85, 1, 1.15, 1.25, 1.5];

function clock(seconds: number) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function BookAudioPlayer({ audio, setActiveWord, registerSeeker, onTimingReady }: {
  audio?: NarrationAsset;
  setActiveWord: (word: number) => void;
  registerSeeker: (seeker: ((wordIndex: number) => void) | null) => void;
  onTimingReady: (ready: boolean) => void;
}) {
  const player = useRef<HTMLAudioElement>(null);
  const timing = useRef<NarrationTiming | null>(null);
  const pendingSeek = useRef<number | null>(null);
  const frame = useRef(0);
  const [audioError, setAudioError] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [timingError, setTimingError] = useState(false);
  const [timingRetry, setTimingRetry] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [length, setLength] = useState(audio?.duration ?? 0);
  const [speed, setSpeed] = useState(.85);

  const syncWord = useCallback(() => {
    const el = player.current;
    const data = timing.current;
    if (el) setPosition(el.currentTime);
    setActiveWord(el && data ? spokenWordAt(data.starts, el.currentTime, data.duration) : -1);
  }, [setActiveWord]);

  const follow = useCallback(function followFrame() {
    cancelAnimationFrame(frame.current);
    syncWord();
    if (player.current && !player.current.paused && !player.current.ended) {
      frame.current = requestAnimationFrame(followFrame);
    }
  }, [syncWord]);

  const stopFollowing = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setPlaying(false);
    setBuffering(false);
    setActiveWord(-1);
  }, [setActiveWord]);

  const startPlayback = useCallback((el: HTMLAudioElement) => {
    setAudioError(false);
    if (el.error || el.networkState === 3) {
      el.load();
    }
    const activeRate = readSavedNarrationSpeed() ?? speed;
    el.preservesPitch = true;
    el.defaultPlaybackRate = activeRate;
    el.playbackRate = activeRate;
    if (el.readyState < 3) setBuffering(true);
    el.play().catch(err => {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setBuffering(false);
      setPlaying(false);
      setAudioError(true);
    });
  }, [speed]);

  useEffect(() => {
    const saved = readSavedNarrationSpeed();
    const activeRate = saved ?? .85;
    if (saved !== null) setSpeed(saved);
    setAudioError(false);
    setBuffering(false);
    setPlaying(false);
    setPosition(0);
    setLength(audio?.duration ?? 0);
    pendingSeek.current = null;
    const el = player.current;
    if (el) {
      el.preservesPitch = true;
      el.defaultPlaybackRate = activeRate;
      el.playbackRate = activeRate;
    }
    return () => {
      cancelAnimationFrame(frame.current);
      el?.pause();
      setActiveWord(-1);
    };
  }, [audio?.src, audio?.duration, setActiveWord]);

  useEffect(() => {
    if (!audio) {
      timing.current = null;
      onTimingReady(false);
      return;
    }
    const controller = new AbortController();
    timing.current = null;
    onTimingReady(false);
    fetch(audio.timingSrc, { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Timing unavailable'); return response.json(); })
      .then(value => {
        if (controller.signal.aborted) return;
        if (!validNarrationTiming(value, audio)) throw new Error('Invalid timing');
        timing.current = value;
        setTimingError(false);
        onTimingReady(true);
        syncWord();
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          onTimingReady(false);
          setTimingError(true);
        }
      });
    return () => { controller.abort(); onTimingReady(false); };
  }, [audio, timingRetry, onTimingReady, syncWord]);

  useEffect(() => {
    registerSeeker((wordIndex: number) => {
      const el = player.current;
      const data = timing.current;
      if (!el || !data || wordIndex < 0 || wordIndex >= data.starts.length) return;
      const target = Math.max(0, data.starts[wordIndex]);
      setPosition(target);
      if (el.readyState >= 1 && !el.error) {
        el.currentTime = target;
        syncWord();
      } else {
        pendingSeek.current = target;
      }
      if (el.paused || el.ended) startPlayback(el);
    });
    return () => registerSeeker(null);
  }, [registerSeeker, syncWord, startPlayback]);

  useEffect(() => {
    if (player.current && !player.current.paused) frame.current = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame.current);
  }, [follow]);

  return <>
    <div className="book-page-audio reading-audio">
      {audio ? <>
        <audio key={`${audio.compatibleSrc ?? ''}|${audio.src}`} ref={player} playsInline preload="metadata" aria-label="Play this whole page in German"
          onLoadedMetadata={event => {
            const el = event.currentTarget;
            const activeRate = readSavedNarrationSpeed() ?? speed;
            el.preservesPitch = true;
            el.defaultPlaybackRate = activeRate;
            el.playbackRate = activeRate;
            const d = el.duration;
            if (d && Number.isFinite(d)) setLength(d);
            if (pendingSeek.current !== null) {
              el.currentTime = pendingSeek.current;
              pendingSeek.current = null;
              syncWord();
            }
          }}
          onDurationChange={() => { const d = player.current?.duration; if (d && Number.isFinite(d)) setLength(d); }}
          onPlay={() => { setAudioError(false); setPlaying(true); follow(); }}
          onPlaying={() => { setAudioError(false); setBuffering(false); setPlaying(true); follow(); }}
          onCanPlay={() => setBuffering(false)}
          onWaiting={() => { if (player.current && !player.current.paused) setBuffering(true); }}
          onStalled={() => { if (player.current && !player.current.paused) setBuffering(true); }}
          onTimeUpdate={syncWord} onSeeking={syncWord} onSeeked={syncWord}
          onPause={() => { setPlaying(false); setBuffering(false); cancelAnimationFrame(frame.current); syncWord(); }}
          onEnded={stopFollowing}
          onRateChange={() => setSpeed(normalizeNarrationSpeed(player.current?.playbackRate ?? .85))}
          onError={() => { stopFollowing(); setAudioError(true); }}>
          {audio.compatibleSrc && <source src={audio.compatibleSrc} type="audio/mp4" />}
          <source src={audio.src} type={audio.src.endsWith('.webm') ? 'audio/webm' : 'audio/mp4'} onError={() => { stopFollowing(); setAudioError(true); }} />
        </audio>
        <div className="narration-player">
          <button type="button" className="narration-play" aria-label={playing ? 'Pause page narration' : 'Play page narration'} onClick={() => {
            const el = player.current;
            if (!el) return;
            if (el.paused || el.ended) startPlayback(el);
            else el.pause();
          }}>{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}</button>
          <input type="range" className="narration-seek" aria-label="Page narration position" aria-valuetext={`${clock(position)} of ${clock(length)}`} min={0} max={length || 0} step={0.1} value={Math.min(position, length || 0)} onChange={event => {
            const time = Number(event.target.value);
            setPosition(time);
            if (player.current) {
              if (player.current.readyState >= 1) { player.current.currentTime = time; syncWord(); }
              else pendingSeek.current = time;
            }
          }} style={{ '--narration-progress': `${length ? Math.min(100, position / length * 100) : 0}%` } as CSSProperties} />
          <span className="narration-time" aria-hidden="true">{clock(position)} / {clock(length)}</span>
        </div>
        <div className="narration-options">
          <label>Speed <select aria-label="Page narration speed" value={speed} onChange={event => {
            const value = Number(event.target.value);
            setSpeed(value);
            writeSavedNarrationSpeed(value);
            if (player.current) { player.current.preservesPitch = true; player.current.defaultPlaybackRate = value; player.current.playbackRate = value; }
          }}>{ALLOWED_SPEEDS.map(rate => <option key={rate} value={rate}>{rate}×{rate === 1 ? ' · Normal' : ''}</option>)}</select></label>
          <Button variant="outline" onClick={() => { if (player.current) { player.current.currentTime = Math.max(0, player.current.currentTime - 5); syncWord(); } }}><Undo2 size={16} aria-hidden="true" />Back 5s</Button>
          <Button variant="outline" onClick={() => { if (player.current) { player.current.currentTime = 0; syncWord(); } }}><RotateCcw size={16} aria-hidden="true" />Restart</Button>
        </div>
      </> : <span role="status">Recording unavailable</span>}
    </div>
    {buffering && !audioError && <p className="book-audio-status" role="status">Buffering audio…</p>}
    {audioError && <p className="book-audio-error" role="alert">The recording could not load. Please try again. <button type="button" onClick={() => { setAudioError(false); player.current?.load(); }}>Reload audio</button></p>}
    {timingError && !audioError && <p className="book-audio-status" role="status">Word highlighting could not load. <button type="button" onClick={() => { setTimingError(false); setTimingRetry(value => value + 1); }}>Retry highlighting</button></p>}
  </>;
}

export function BookPageReader({ paragraphs, translations, glosses, audio, source }: {
  paragraphs: string[];
  translations: string[];
  glosses: Record<string, string>;
  audio?: NarrationAsset;
  source: WordSource;
}) {
  const [highlighter] = useState(createNarrationHighlighter);
  const seekerRef = useRef<((wordIndex: number) => void) | null>(null);
  const [hasTiming, setHasTiming] = useState(false);
  const [showTranslations, setShowTranslations] = useState(false);
  const words = useMemo(() => narrationTokens(paragraphs.join('\n\n')), [paragraphs]);
  const { collect, isSavedWord, saveSingleWord, stack } = useReaderWordStack(source);
  const [openedGloss, setOpenedGloss] = useState<string | null>(null);

  const registerSeeker = useCallback((seeker: ((wordIndex: number) => void) | null) => {
    seekerRef.current = seeker;
  }, []);
  const seekToWord = useCallback((wordIndex: number) => {
    seekerRef.current?.(wordIndex);
  }, []);

  return <TooltipProvider delayDuration={100}><div className="book-page-sheet reading-with-stack"><div className="reading-copy">
    <p className="reading-help">Hover or tap a word for its meaning.</p>
    <BookAudioPlayer audio={audio} setActiveWord={highlighter.setActiveWord} registerSeeker={registerSeeker} onTimingReady={setHasTiming} />
    {translations.length === paragraphs.length && <button type="button" className="reading-translation-toggle" aria-pressed={showTranslations} onClick={() => setShowTranslations(value => !value)}>{showTranslations ? 'Hide English translations' : 'Show English translations'}</button>}
    <div ref={highlighter.registerText}>{paragraphs.map((paragraph, index) => {
      const firstWord = words[index].find(part => part.wordIndex !== null)?.wordIndex ?? null;
      return <section className="book-paragraph" aria-label={`Paragraph ${index + 1}`} key={index}>
        <p lang="de" className="reading-prose reading-prose-a1">{hasTiming && firstWord !== null && <button type="button" className="sentence-seek-btn" aria-label={`Play from paragraph ${index + 1}`} title="Play from here" onClick={() => seekToWord(firstWord)}><Volume2 size={14} aria-hidden="true" /></button>}{words[index].map((part, partIndex) => <span key={partIndex} data-reading-word={part.wordIndex ?? undefined}>
          {part.text.split(/([\p{L}]+(?:[-’'][\p{L}]+)*)/gu).map((token, tokenIndex) => {
            const meaning = glosses[wordKey(token)];
            const glossId = `${part.wordIndex}-${tokenIndex}`;
            if (!meaning) return <span key={tokenIndex}>{token}</span>;
            const saved = isSavedWord(token, meaning);
            return <Tooltip key={tokenIndex} open={openedGloss === glossId} onOpenChange={open => setOpenedGloss(current => open ? glossId : current === glossId ? null : current)}><TooltipTrigger asChild><button type="button" className="reading-word" aria-label={`${token}: ${meaning}`} onClick={() => { setOpenedGloss(glossId); collect(token, meaning, paragraph); }}>{token}</button></TooltipTrigger><TooltipContent className="story-word-gloss"><span className="gloss-tooltip-row"><strong lang="en">{meaning}</strong><button type="button" className="gloss-save-btn" aria-label={saved ? `${token} saved for review` : `Save ${token} for review`} onClick={event => { event.stopPropagation(); saveSingleWord(token, meaning, paragraph); }}>{saved ? <><Check size={12} aria-hidden="true" /> Saved</> : <><Plus size={12} aria-hidden="true" /> Save</>}</button></span></TooltipContent></Tooltip>;
          })}</span>)}</p>
        {showTranslations && <p lang="en" className="book-paragraph-translation">{translations[index]}</p>}
      </section>;
    })}</div>
  </div>{stack}</div></TooltipProvider>;
}
