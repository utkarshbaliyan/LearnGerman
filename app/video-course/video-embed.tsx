'use client';
import { useEffect, useRef, useState } from 'react';
import { PlayCircle } from 'lucide-react';

export const toSeconds = (t: string) => t.split(':').reduce((s, p) => s * 60 + Number(p), 0);
/** Ask the episode video to jump to a timestamp ("12:39"). */
export function seekVideo(t: string) { window.dispatchEvent(new CustomEvent('vc-seek', { detail: toSeconds(t) })); }

// Click-to-load: nothing is requested from YouTube until the learner presses play or jumps to a moment.
export function VideoEmbed({
  youtubeId,
  title,
  chapters = [],
  posterUrl,
}: {
  youtubeId: string;
  title: string;
  chapters?: { t: string; title: string }[];
  posterUrl?: string | null;
}) {
  const [start, setStart] = useState<number | null>(null);
  const [fallbackPoster, setFallbackPoster] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onSeek = (e: Event) => { setStart((e as CustomEvent<number>).detail); box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    window.addEventListener('vc-seek', onSeek);
    return () => window.removeEventListener('vc-seek', onSeek);
  }, []);

  const posterSrc = posterUrl
    ? posterUrl
    : youtubeId
      ? `https://i.ytimg.com/vi/${youtubeId}/${fallbackPoster ? 'hqdefault' : 'maxresdefault'}.jpg`
      : null;

  let player;
  if (!youtubeId) {
    player = posterSrc ? (
      <div className="vc-video-soon-preview" role="note">
        <img src={posterSrc} alt={`Episode preview: ${title}`} width={1280} height={720} loading="eager" decoding="async" />
        <div className="vc-video-soon-overlay">
          <PlayCircle aria-hidden="true" />
          <div>
            <strong>Video premiering soon on YouTube</strong>
            <span>All interactive exercises, audio flashcards &amp; PDF worksheet below are ready now.</span>
          </div>
        </div>
      </div>
    ) : (
      <div className="vc-video-soon-bar" role="note">
        <PlayCircle aria-hidden="true" />
        <span><strong>Video coming soon</strong> — all interactive practice below is ready now.</span>
      </div>
    );
  } else if (start !== null) {
    player = <div className="vc-video"><iframe key={start} src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&start=${start}`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin" /></div>;
  } else {
    player = <button type="button" className="vc-video vc-video-poster" onClick={() => setStart(0)} aria-label={`Play video: ${title}`}>
      <img
        src={posterSrc ?? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
        alt={`Video preview: ${title}`}
        width={1280}
        height={720}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        onError={() => { if (!posterUrl && !fallbackPoster) setFallbackPoster(true); }}
      />
      <PlayCircle aria-hidden="true" />
      <span>Play · loads YouTube</span>
    </button>;
  }

  return <div ref={box} className="vc-video-wrap">
    {player}
    {youtubeId && chapters.length > 0 && <details className="vc-chapters"><summary>Chapters ({chapters.length})</summary><ol>
      {chapters.map(c => <li key={c.t}><button type="button" onClick={() => setStart(toSeconds(c.t))}><span>{c.t}</span>{c.title}</button></li>)}
    </ol></details>}
  </div>;
}
