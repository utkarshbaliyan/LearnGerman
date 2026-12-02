import { immutableMediaResponse } from './book-object-media.mjs';

const FILE = /^(?:der-schluessel-im-blauen-korb|nicht-nur-ein-profil|zwischen-hoersaal-und-arbeitswelt)-p(\d{3})-[a-f0-9]{12}-aac48-([a-f0-9]{12})\.m4a$/;

export function allowedCompatibleBookMedia(asset, registry) {
  const match = typeof asset === 'string' && asset.match(FILE);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 200) return null;
  const key = 'books/compatible/' + asset;
  const entry = registry[key];
  return entry && Number.isSafeInteger(entry.bytes) && entry.bytes > 0 && entry.bytes <= 4 * 1024 ** 2
    && /^[a-f0-9]{64}$/.test(entry.sha256) && entry.sha256.slice(0, 12) === match[2]
    && entry.contentType === 'audio/mp4' ? { key, entry } : null;
}

export function compatibleBookMediaResponse(request, asset, options) {
  return immutableMediaResponse(request, allowedCompatibleBookMedia(asset, options.registry), options);
}
