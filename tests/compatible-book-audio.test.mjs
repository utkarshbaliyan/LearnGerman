import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { allowedCompatibleBookMedia, compatibleBookMediaResponse } from '../app/lib/compatible-book-media.mjs';

const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));

test('all 600 A1, A2, and B1 book recordings have source-pinned AAC alternatives with matching durations', () => {
  const books = [
    { id: 'der-schluessel-im-blauen-korb', manifest: read('app/lib/book-audio-manifest.json') },
    { id: 'nicht-nur-ein-profil', manifest: read('content/books/nicht-nur-ein-profil/audio-manifest.json') },
    { id: 'zwischen-hoersaal-und-arbeitswelt', manifest: read('content/books/zwischen-hoersaal-und-arbeitswelt/object-manifest.json') },
  ];
  const compatible = read('content/books/compatible/audio-manifest.json');
  const registry = read('content/books/compatible/media-registry.json');
  const expectedKeys = [];
  for (const book of books) {
    for (const page of Object.keys(book.manifest)) expectedKeys.push(`${book.id}/${page}`);
  }
  assert.equal(expectedKeys.length, 600);
  assert.deepEqual(Object.keys(compatible).sort(), expectedKeys.sort());
  assert.equal(Object.keys(registry).length, 600);

  for (const book of books) {
    for (const [page, source] of Object.entries(book.manifest)) {
      const id = `${book.id}/${page}`;
      const converted = compatible[id];
      assert.equal(converted.textHash, source.textHash, id);
      assert.equal(converted.sourceSrc, source.src, id);
      assert.match(converted.sourceSha256, /^[a-f0-9]{64}$/, id);
      assert.ok(Math.abs(converted.duration - source.duration) <= 0.15, `${id}: full recording duration`);
      const key = converted.src.replace(/^\/media\//, '');
      const allowed = allowedCompatibleBookMedia(key.split('/').at(-1), registry);
      assert.equal(allowed?.key, key, `${id}: immutable, registered audio/mp4 object`);
    }
  }
});

test('compatible book audio supports Safari byte probes, tail ranges, seeks, HEAD, 304 and integrity checks', async () => {
  const bytes = Buffer.from('complete AAC book page recording fixture');
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const asset = `der-schluessel-im-blauen-korb-p001-1a6ad65abb64-aac48-${sha256.slice(0, 12)}.m4a`;
  const key = 'books/compatible/' + asset;
  const entry = { bytes: bytes.length, sha256, contentType: 'audio/mp4' };
  const registry = { [key]: entry };
  let hash = sha256;
  const bucket = {
    head: async () => ({ size: bytes.length, customMetadata: { sha256: hash }, httpEtag: '"book-aac"' }),
    get: async (_key, { range } = {}) => ({ body: range ? bytes.subarray(range.offset, range.offset + range.length) : bytes }),
  };
  const serve = (method = 'GET', headers = {}) =>
    compatibleBookMediaResponse(new Request('https://example.test/media/' + key, { method, headers }), asset, { bucket, registry });

  for (const [range, start, end] of [
    ['bytes=0-1', 0, 1],
    ['bytes=8-17', 8, 17],
    ['bytes=-4', bytes.length - 4, bytes.length - 1],
  ]) {
    const response = await serve('GET', { range });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('content-type'), 'audio/mp4');
    assert.equal(response.headers.get('accept-ranges'), 'bytes');
    assert.equal(response.headers.get('content-range'), `bytes ${start}-${end}/${bytes.length}`);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes.subarray(start, end + 1));
  }

  const head = await serve('HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-length'), String(bytes.length));
  assert.equal(await head.text(), '');
  assert.equal((await serve('GET', { range: 'bytes=999-' })).status, 416);
  assert.equal((await serve('GET', { 'if-none-match': '"book-aac"' })).status, 304);
  assert.equal((await serve('PUT')).status, 503, 'read-only route has no upload credential');
  hash = 'wrong';
  assert.equal((await serve()).status, 503);

  for (const invalid of [
    '../secret',
    asset.replace(sha256.slice(0, 12), '0'.repeat(12)),
    asset.replace('.m4a', '.webm'),
    asset.replace('-p001-', '-p000-'),
    asset.replace('-p001-', '-p201-'),
    asset.replace('der-schluessel-im-blauen-korb', 'unknown-book'),
  ]) {
    assert.equal(allowedCompatibleBookMedia(invalid, registry), null, `reject invalid asset: ${invalid}`);
  }
});

test('A1, A2, and B1 book pages render MP4 compatibleSrc before WebM fallback in BookPageReader', async () => {
  const vite = await createServer({
    configFile: false,
    resolve: { alias: { '@': process.cwd() } },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    const { default: A1Page } = await vite.ssrLoadModule('/app/books/a1/der-schluessel-im-blauen-korb/[page]/page.tsx');
    const { default: A2Page } = await vite.ssrLoadModule('/app/books/a2/nicht-nur-ein-profil/[page]/page.tsx');
    const { default: B1Page } = await vite.ssrLoadModule('/app/books/b1/zwischen-hoersaal-und-arbeitswelt/[page]/page.tsx');

    for (const [label, Page, slug] of [
      ['A1', A1Page, 'der-schluessel-im-blauen-korb'],
      ['A2', A2Page, 'nicht-nur-ein-profil'],
      ['B1', B1Page, 'zwischen-hoersaal-und-arbeitswelt'],
    ]) {
      for (const pageNum of ['1', '100', '200']) {
        const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ page: pageNum }) }));
        const mp4Index = html.indexOf(`src="/media/books/compatible/${slug}-p${pageNum.padStart(3, '0')}-`);
        const webmIndex = html.indexOf('type="audio/webm"');
        assert.ok(mp4Index > 0, `${label} page ${pageNum}: renders compatible MP4 source`);
        assert.ok(webmIndex > mp4Index, `${label} page ${pageNum}: MP4 source precedes WebM fallback`);
        assert.match(html, /type="audio\/mp4"/, `${label} page ${pageNum}: explicit audio/mp4 MIME type`);
      }
    }
  } finally {
    await vite.close();
  }
});
