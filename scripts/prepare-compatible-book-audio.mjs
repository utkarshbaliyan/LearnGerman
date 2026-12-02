// Transcode all existing book recordings locally to fast-start AAC-LC MP4 (.m4a);
// never regenerate speech or call AI.
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';

const run = promisify(execFile);
const option = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index < 0 ? fallback : process.argv[index + 1];
};
const ffmpeg = option('--ffmpeg', '/opt/homebrew/bin/ffmpeg');
const stage = option('--output');
const origin = option('--origin', 'https://leselaut.com');
const concurrency = Math.max(1, Math.min(12, Number(option('--concurrency', '6')) || 6));

if (!ffmpeg || !stage) throw new Error('Supply --ffmpeg PATH --output DIRECTORY.');
if (new URL(origin).origin !== origin || new URL(origin).protocol !== 'https:') {
  throw new Error('Supply an HTTPS source origin.');
}

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const sha = data => createHash('sha256').update(data).digest('hex');

const books = [
  { id: 'der-schluessel-im-blauen-korb', manifest: readJson('app/lib/book-audio-manifest.json') },
  { id: 'nicht-nur-ein-profil', manifest: readJson('content/books/nicht-nur-ein-profil/audio-manifest.json') },
  { id: 'zwischen-hoersaal-und-arbeitswelt', manifest: readJson('content/books/zwischen-hoersaal-und-arbeitswelt/object-manifest.json') },
];
const b1Registry = readJson('content/books/zwischen-hoersaal-und-arbeitswelt/media-registry.json');

mkdirSync(stage, { recursive: true });
mkdirSync('content/books/compatible', { recursive: true });

const entries = [];
for (const book of books) {
  for (const [page, asset] of Object.entries(book.manifest)) {
    entries.push({ bookId: book.id, page, id: `${book.id}/${page}`, asset });
  }
}

const manifest = {};
const registry = {};
let next = 0;
let completed = 0;

async function loadSourceBytes({ id, asset }) {
  if (asset.src.startsWith('/audio/books/')) {
    const localPath = join('public', asset.src);
    if (existsSync(localPath)) {
      return readFileSync(localPath);
    }
    return execFileSync('git', ['show', `HEAD:public${asset.src}`], { maxBuffer: 8 * 1024 ** 2 });
  }
  const key = asset.src.replace(/^\/media\//, '');
  const expected = b1Registry[key];
  if (!expected) throw new Error(`Unregistered source: ${id}`);
  let response;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      response = await fetch(origin + asset.src, { signal: AbortSignal.timeout(60000) });
      if (response.ok) break;
      await response.body?.cancel();
    } catch (err) {
      if (attempt === 3) throw err;
    }
    await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt));
  }
  if (!response?.ok) throw new Error(`Source unavailable (${response?.status}): ${id}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length !== expected.bytes || sha(bytes) !== expected.sha256) {
    throw new Error(`Source integrity failure: ${id}`);
  }
  return bytes;
}

await Promise.all(Array.from({ length: concurrency }, async () => {
  while (next < entries.length) {
    const item = entries[next++];
    const { bookId, page, id, asset } = item;
    const padded = `p${String(Number(page)).padStart(3, '0')}`;
    const stem = `${bookId}-${padded}`;
    const checkpoint = join(stage, `${stem}.json`);

    if (existsSync(checkpoint)) {
      const saved = readJson(checkpoint);
      const file = join(stage, saved.filename);
      if (saved.manifest.sourceSrc === asset.src && saved.manifest.textHash === asset.textHash && existsSync(file)) {
        const bytes = readFileSync(file);
        if (bytes.length === saved.entry.bytes && sha(bytes) === saved.entry.sha256) {
          manifest[id] = saved.manifest;
          registry[saved.key] = saved.entry;
          completed++;
          continue;
        }
      }
    }

    const input = join(stage, `${stem}.webm`);
    const temporary = join(stage, `${stem}.m4a`);
    const bytes = await loadSourceBytes(item);
    const sourceSha256 = sha(bytes);
    writeFileSync(input, bytes);

    await run(ffmpeg, [
      '-hide_banner', '-loglevel', 'error', '-xerror', '-y',
      '-i', input, '-vn', '-map_metadata', '-1',
      '-c:a', 'aac', '-b:a', '48k', '-ar', '24000', '-ac', '1',
      '-movflags', '+faststart', temporary,
    ], { timeout: 120000 });

    const probe = await run(ffmpeg, ['-hide_banner', '-i', temporary, '-f', 'null', '-'], {
      timeout: 120000, maxBuffer: 1024 ** 2,
    });
    const match = probe.stderr.match(/Duration: (\d+):(\d+):(\d+\.\d+)/);
    if (!match) throw new Error(`Missing encoded duration: ${id}`);
    const duration = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
    if (Math.abs(duration - asset.duration) > 0.15) {
      throw new Error(`Truncated or shifted recording: ${id} (${duration} / ${asset.duration})`);
    }

    const encoded = readFileSync(temporary);
    const digest = sha(encoded);
    if (
      encoded.subarray(4, 8).toString() !== 'ftyp' ||
      encoded.indexOf(Buffer.from('moov')) < 0 ||
      encoded.indexOf(Buffer.from('moov')) > encoded.indexOf(Buffer.from('mdat'))
    ) {
      throw new Error(`Not a fast-start MP4: ${id}`);
    }

    const filename = `${stem}-${asset.textHash.slice(0, 12)}-aac48-${digest.slice(0, 12)}.m4a`;
    const key = `books/compatible/${filename}`;
    renameSync(temporary, join(stage, filename));
    registry[key] = { bytes: encoded.length, sha256: digest, contentType: 'audio/mp4' };
    manifest[id] = { src: `/media/${key}`, sourceSrc: asset.src, sourceSha256, textHash: asset.textHash, duration };
    writeFileSync(checkpoint, JSON.stringify({ filename, key, entry: registry[key], manifest: manifest[id] }));

    completed++;
    if (completed % 50 === 0 || completed === entries.length) {
      console.log(`${completed}/${entries.length} book recordings encoded and decoded successfully`);
    }
  }
}));

const sorted = value => Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync('content/books/compatible/audio-manifest.json', JSON.stringify(sorted(manifest), null, 2) + '\n');
writeFileSync('content/books/compatible/media-registry.json', JSON.stringify(sorted(registry), null, 2) + '\n');
const encoder = execFileSync(ffmpeg, ['-version'], { encoding: 'utf8' }).split('\n')[0];
writeFileSync('content/books/compatible/validation.json', JSON.stringify({
  format: 'AAC-LC in fast-start MP4',
  bitrate: 48000,
  sampleRate: 24000,
  channels: 1,
  encoder,
  recordings: completed,
  books: books.map(book => book.id),
  source: 'Existing release book recordings; source SHA-256 pinned per manifest entry',
  checks: ['Source integrity', 'Full AAC decode', 'Duration within 150 ms of original', 'moov precedes mdat'],
}, null, 2) + '\n');
console.log('Compatible book recordings prepared. Upload and verify before deployment.');
