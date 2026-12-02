import compatibleManifest from '../../content/books/compatible/audio-manifest.json';
import type { NarrationAsset } from './reading-narration';

type CompatibleBookEntry = {
  src: string;
  sourceSrc: string;
  textHash: string;
  duration: number;
};

const manifest = compatibleManifest as Record<string, CompatibleBookEntry>;

export function withCompatibleBookAudio(
  bookId: string,
  pageNumber: number,
  audio?: NarrationAsset,
): NarrationAsset | undefined {
  if (!audio) return audio;
  const compatible = manifest[`${bookId}/${pageNumber}`];
  const current = compatible?.sourceSrc === audio.src
    && compatible.textHash === audio.textHash
    && Math.abs(compatible.duration - audio.duration) <= 0.15;
  return current ? { ...audio, compatibleSrc: compatible.src } : audio;
}
