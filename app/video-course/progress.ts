'use client';
import { recordLearningActivity } from '@/app/lib/learning-activity';
// Progress lives in this browser for now; server sync comes with accounts for the paid course.
export const KEY = 'leselaut.videoCourse.v3';
export const LEGACY_V2_KEY = 'leselaut.videoCourse.v2';
const META_KEY = 'leselaut.videoCourse.meta.v1';
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type BlockScore = { score: number; total: number };
export type EpisodeProgress = {
  blocks: Record<string, BlockScore>;
  lastBlocks?: Record<string, BlockScore>;
  cards?: { known: number; total: number };
  mistakes?: Record<string, unknown>;
  updatedAt?: number;
  passedAt?: number;
  firstPassedAt?: number;
  lastReviewedAt?: number;
};
type Store = Record<string, EpisodeProgress>;
export type CourseMeta = {
  activeDays: string[];
  last?: { episode: number; block: string; at: number };
};

export function localDay(d = new Date()): string {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeRecord<T>(raw: unknown, mapVal: (v: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = Object.create(null);
  if (!isPlainObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    const mapped = mapVal(v);
    if (mapped !== null) out[k] = mapped;
  }
  return out;
}

function sanitizeBlockScore(v: unknown): BlockScore | null {
  if (!isPlainObject(v)) return null;
  const score = Number(v.score), total = Number(v.total);
  if (!Number.isFinite(score) || !Number.isFinite(total) || total < 0 || score < 0) return null;
  return { score: Math.min(score, total), total };
}

function isTestPassed(ep: EpisodeProgress): boolean {
  const t = ep.blocks?.test;
  return Boolean(t && t.total > 0 && t.score / t.total >= 0.8);
}

export function sanitizeStore(raw: unknown): Store {
  const out: Store = {};
  if (!isPlainObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(k) || !/^\d+$/.test(k) || !isPlainObject(v)) continue;
    const blocks = sanitizeRecord(v.blocks, sanitizeBlockScore);
    const lastBlocks = isPlainObject(v.lastBlocks) ? sanitizeRecord(v.lastBlocks, sanitizeBlockScore) : undefined;
    const ep: EpisodeProgress = { blocks: { ...blocks } };
    if (lastBlocks && Object.keys(lastBlocks).length > 0) ep.lastBlocks = { ...lastBlocks };
    if (isPlainObject(v.cards) && Number.isFinite(Number(v.cards.known)) && Number.isFinite(Number(v.cards.total))) {
      ep.cards = { known: Math.max(0, Number(v.cards.known)), total: Math.max(0, Number(v.cards.total)) };
    }
    if (isPlainObject(v.mistakes)) {
      const m = sanitizeRecord(v.mistakes, val => val);
      if (Object.keys(m).length > 0) ep.mistakes = { ...m };
    }
    if (typeof v.updatedAt === 'number' && Number.isFinite(v.updatedAt)) ep.updatedAt = v.updatedAt;
    if (typeof v.passedAt === 'number' && Number.isFinite(v.passedAt)) ep.passedAt = v.passedAt;
    if (typeof v.firstPassedAt === 'number' && Number.isFinite(v.firstPassedAt)) ep.firstPassedAt = v.firstPassedAt;
    if (typeof v.lastReviewedAt === 'number' && Number.isFinite(v.lastReviewedAt)) ep.lastReviewedAt = v.lastReviewedAt;
    // Backfill firstPassedAt once for legacy passed episodes so updatedAt stops resetting review timers.
    if (isTestPassed(ep) && !ep.firstPassedAt) {
      const backfill = ep.passedAt ?? ep.updatedAt;
      if (backfill) {
        ep.firstPassedAt = backfill;
        ep.passedAt = backfill;
      }
    }
    out[k] = ep;
  }
  return out;
}

export function loadFromStorage(storage: Pick<Storage, 'getItem' | 'setItem'>): Store {
  try {
    const rawV3 = storage.getItem(KEY);
    const rawV2 = storage.getItem(LEGACY_V2_KEY);
    if (rawV3 !== null) {
      const v3 = sanitizeStore(JSON.parse(rawV3));
      if (rawV2 !== null) {
        const v2 = sanitizeStore(JSON.parse(rawV2));
        let merged = false;
        for (const [k, ep] of Object.entries(v2)) {
          if ((ep.updatedAt ?? 0) > (v3[k]?.updatedAt ?? 0)) {
            v3[k] = ep;
            merged = true;
          }
        }
        if (merged) {
          try { storage.setItem(KEY, JSON.stringify(v3)); } catch { /* survive full-storage write error */ }
        }
      }
      return v3;
    }
    if (rawV2 === null) return {};
    const migrated = sanitizeStore(JSON.parse(rawV2));
    try {
      // Idempotent migration: write v3 while preserving v2 for at least one release.
      storage.setItem(KEY, JSON.stringify(migrated));
    } catch { /* survive full-storage write error */ }
    return migrated;
  } catch {
    return {};
  }
}

function load(): Store {
  if (typeof localStorage === 'undefined') return {};
  return loadFromStorage(localStorage);
}
function save(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    window.dispatchEvent(new Event('vc-progress'));
  } catch { /* storage unavailable */ }
}
function loadMeta(): CourseMeta {
  try {
    const raw = JSON.parse(localStorage.getItem(META_KEY) ?? '{}');
    if (!isPlainObject(raw)) return { activeDays: [] };
    const activeDays = Array.isArray(raw.activeDays) ? raw.activeDays.filter((d): d is string => typeof d === 'string') : [];
    const last = isPlainObject(raw.last) && typeof raw.last.episode === 'number' && typeof raw.last.block === 'string' && typeof raw.last.at === 'number'
      ? { episode: raw.last.episode, block: raw.last.block, at: raw.last.at }
      : undefined;
    return { activeDays, last };
  } catch { return { activeDays: [] }; }
}
function saveMeta(m: CourseMeta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(m)); window.dispatchEvent(new Event('vc-progress')); } catch { /* storage unavailable */ }
}
function episode(s: Store, n: number) { return (s[n] ??= { blocks: {} }); }

export function touchActivity(n: number, block?: string) {
  const m = loadMeta();
  const today = localDay();
  if (!m.activeDays.includes(today)) m.activeDays = [...m.activeDays.slice(-59), today];
  m.last = { episode: n, block: block ?? m.last?.block ?? 'words', at: Date.now() };
  saveMeta(m);
}

export const readEpisode = (n: number): EpisodeProgress => load()[n] ?? { blocks: {} };
export const readAllEpisodes = (): Store => load();
export const readCourseMeta = (): CourseMeta => loadMeta();

export function saveBlock(n: number, block: string, score: number, total: number, now = Date.now()) {
  if (FORBIDDEN_KEYS.has(block)) return;
  const s = load(), e = episode(s, n), prev = e.blocks[block];
  const wasPassed = isTestPassed(e);
  e.lastBlocks = { ...(e.lastBlocks ?? {}), [block]: { score, total } };
  if (!prev || (total > 0 && score / total >= (prev.total > 0 ? prev.score / prev.total : 0))) {
    e.blocks[block] = { score, total };
  }
  e.updatedAt = now;
  if (block === 'test' && total > 0 && score / total >= 0.8) {
    if (!e.firstPassedAt) e.firstPassedAt = e.passedAt ?? now;
    if (!e.passedAt) e.passedAt = e.firstPassedAt;
    if (wasPassed) e.lastReviewedAt = now;
  } else if (block !== 'test' && wasPassed && total > 0 && score / total >= 0.8) {
    e.lastReviewedAt = now;
  }
  save(s);
  touchActivity(n, block);
  if (total > 0 && score / total >= 0.8) recordLearningActivity('video', `${n}:${block}`, now);
}
export function saveCards(n: number, known: number, total: number, now = Date.now()) {
  const s = load(), e = episode(s, n);
  if (!e.cards || known >= e.cards.known) e.cards = { known, total };
  e.updatedAt = now;
  if (isTestPassed(e)) e.lastReviewedAt = now;
  save(s);
  touchActivity(n, 'words');
}
/** Wrong answers are kept until answered correctly, so learners can retry just those. */
export function recordAnswers(n: number, results: { id: string; item: unknown; correct: boolean }[], block?: string) {
  const s = load(), e = episode(s, n), m = (e.mistakes ??= {});
  for (const r of results) {
    if (FORBIDDEN_KEYS.has(r.id)) continue;
    if (r.correct) delete m[r.id]; else m[r.id] = r.item;
  }
  e.updatedAt = Date.now();
  save(s);
  touchActivity(n, block);
}
export function onProgressChange(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('vc-progress', cb); window.addEventListener('storage', cb);
  return () => { window.removeEventListener('vc-progress', cb); window.removeEventListener('storage', cb); };
}

/** Pick the oldest due passed episode for spaced review (rotates once reviewed). */
export function selectReviewDue<T extends { n: number }>(
  passedEps: T[],
  store: Store,
  now = Date.now(),
  intervalMs = 2 * 24 * 60 * 60 * 1000,
): T | undefined {
  let oldest: { ep: T; ts: number } | undefined;
  for (const ep of passedEps) {
    const rec = store[ep.n];
    const ts = rec?.lastReviewedAt ?? rec?.firstPassedAt ?? rec?.passedAt ?? 0;
    if (ts > 0 && now - ts >= intervalMs) {
      if (!oldest || ts < oldest.ts) oldest = { ep, ts };
    }
  }
  return oldest?.ep;
}
