// In-memory, privacy-preserving live traffic counter for the single AWS host.
// Daily history uses the separate SQLite store. Visitors are counted with a
// salted hash of a short-lived anonymous daily browser token (or address + user
// agent fallback) that rotates every few hours and is never exposed; query
// strings, IP addresses, account IDs and headers are never stored.
import { createHash, randomBytes } from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import {
  classify,
  createTrafficStore,
  isBotAgent,
  isInternalPath,
  isPrefetchRequest,
  isProbePath,
  isRealPageView,
  isRealVisitorEvent,
  isRscUrl,
  normalisePath,
  sectionForPath,
  summarizePaths,
} from './traffic-store.mjs';

export {
  classify,
  isBotAgent,
  isInternalPath,
  isPrefetchRequest,
  isProbePath,
  isRealPageView,
  isRealVisitorEvent,
  isRscUrl,
  normalisePath,
  sectionForPath,
  summarizePaths,
};

const MINUTES = 60, RECENT = 80, VISITOR_WINDOW_MS = 60 * 60_000, MAX_VISITORS = 50_000, MAX_PATHS_PER_MINUTE = 300;
const VISITOR_COOKIE = '__Host-leselaut-traffic';
const VISITOR_TOKEN = /^[A-Za-z0-9_-]{20,64}$/;
const OFFSET_MS = 330 * 60_000; // IST, matching the daily history

function readVisitorId(headers) {
  const raw = String(headers?.cookie ?? '');
  for (const part of raw.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== VISITOR_COOKIE) continue;
    const value = part.slice(index + 1).trim();
    return VISITOR_TOKEN.test(value) ? value : '';
  }
  return '';
}

function visitorCookie(id, time) {
  const dayStart = Math.floor((time + OFFSET_MS) / 86_400_000) * 86_400_000;
  const maxAge = Math.max(60, Math.ceil((dayStart + 86_400_000 - (time + OFFSET_MS)) / 1000) + 300);
  return `${VISITOR_COOKIE}=${id}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

// Safari can omit Sec-Fetch-User on address-bar loads. Limit the fallback
// to direct Safari HTML document requests with the remaining fetch metadata.
function browserNavigation(headers) {
  if (headers?.['sec-fetch-mode'] !== 'navigate' || headers['sec-fetch-dest'] !== 'document') return false;
  if (headers['sec-fetch-user'] !== undefined) return headers['sec-fetch-user'] === '?1';
  const agent = String(headers['user-agent'] ?? '');
  return headers['sec-fetch-site'] === 'none' && !headers.referer
    && /(?:^|,)\s*text\/html(?:[,;]|$)/i.test(headers.accept ?? '')
    && /AppleWebKit\/.*Version\/[\d.]+.*Safari\//i.test(agent)
    && !/Chrome|Chromium|CriOS|Edg|FxiOS|OPiOS|DuckDuckGo/i.test(agent);
}

// Only fixed categories are retained, never the referring URL.
export function navigationSource(headers, contentType) {
  if (!browserNavigation(headers) || !/^text\/html(?:;|$)/i.test(String(contentType))) return null;
  if (!headers.referer) return 'Direct or unknown';
  try {
    const host = new URL(headers.referer).hostname;
    if (/(^|\.)leselaut\.com$/.test(host)) return 'Internal';
    if (/(^|\.)google\.(com|de|co\.in|co\.uk)$/.test(host)) return 'Google';
    if (/(^|\.)(bing\.com|duckduckgo\.com|search\.yahoo\.com)$/.test(host)) return 'Other search';
    if (/(^|\.)(youtube\.com|youtu\.be|instagram\.com|facebook\.com|reddit\.com|linkedin\.com|t\.co)$/.test(host)) return 'Social';
    return 'Other referral';
  } catch { return 'Direct or unknown'; }
}

export function createTrafficRecorder({ now = () => Date.now(), saltHours = 6, store = null } = {}) {
  let salt = randomBytes(16), saltSince = now();
  const tokenSecret = randomBytes(32);
  const browsers = new Map(), minutes = new Map(), visitors = new Map(), recent = [];
  const startedAt = now();

  const minuteKey = time => Math.floor(time / 60_000) * 60_000;
  function bucket(time) {
    const key = minuteKey(time);
    let entry = minutes.get(key);
    if (!entry) {
      entry = { minute: key, requests: 0, pages: 0, api: 0, assets: 0, prefetches: 0, bots: 0, probes: 0, errors4xx: 0, errors5xx: 0, slow: 0, totalMs: 0, visitors: new Set(), paths: new Map() };
      minutes.set(key, entry);
      for (const old of minutes.keys()) if (old < key - MINUTES * 60_000) minutes.delete(old);
    }
    return entry;
  }
  function visitorKey(address, agent, time, visitorId = '') {
    if (time - saltSince > saltHours * 3_600_000) { salt = randomBytes(16); saltSince = time; visitors.clear(); browsers.clear(); }
    const hash = createHash('sha256').update(salt);
    if (visitorId) hash.update('browser\0').update(String(visitorId));
    else hash.update('network\0').update(String(address)).update('\0').update(String(agent).slice(0, 300));
    return hash.digest('base64url').slice(0, 16);
  }

  function record({ method = 'GET', url = '/', status = 200, durationMs = 0, address = '', userAgent = '', prefetch = false, rsc = undefined, headers, contentType, visitorId = '' }) {
    const rawRsc = rsc ?? isRscUrl(url);
    const path = normalisePath(url), kind = classify(path, { prefetch });
    if (kind === 'ignored') return;
    const upperMethod = String(method || 'GET').toUpperCase().slice(0, 8);
    const time = now(), entry = bucket(time);
    const probe = isProbePath(path);
    const bot = isBotAgent(userAgent) || probe;
    const source = !rawRsc && isRealPageView({ kind, method: upperMethod, status, bot, probe, path })
      ? navigationSource(headers, contentType) : null;
    if (source) {
      const key = visitorKey(address, userAgent, time, visitorId);
      browsers.delete(key);
      browsers.set(key, time);
      if (browsers.size > MAX_VISITORS) browsers.delete(browsers.keys().next().value);
    }
    if (store && kind !== 'prefetch') {
      try { store.add({ source, time, kind, method: upperMethod, status, bot, probe, address, userAgent, path, visitorId }); } catch { /* history is best effort */ }
    }
    entry.requests++; entry.totalMs += durationMs;
    if (durationMs > 1000) entry.slow++;
    if (status >= 500) entry.errors5xx++; else if (status >= 400) entry.errors4xx++;
    if (probe) entry.probes++;
    if (bot) entry.bots++;
    if (kind === 'api') entry.api++;
    else if (kind === 'asset') entry.assets++;
    else if (kind === 'prefetch') entry.prefetches++;

    const realPage = isRealPageView({ kind, method: upperMethod, status, bot, probe, path });
    const realVisitor = isRealVisitorEvent({ kind, method: upperMethod, status, bot, probe, path });
    if (realPage) {
      entry.pages++;
      if (entry.paths.has(path) || entry.paths.size < MAX_PATHS_PER_MINUTE) {
        entry.paths.set(path, (entry.paths.get(path) ?? 0) + 1);
      }
    }
    if (realVisitor) {
      const key = visitorKey(address, userAgent, time, visitorId);
      entry.visitors.add(key);
      visitors.set(key, time);
      if (visitors.size > MAX_VISITORS) {
        for (const [k, seen] of visitors) {
          if (time - seen > VISITOR_WINDOW_MS || visitors.size > MAX_VISITORS) visitors.delete(k); else break;
        }
      }
    }
    const realApi = kind === 'api' && status >= 200 && status < 300 && !bot && !probe && !isInternalPath(path);
    if (kind !== 'asset' && kind !== 'prefetch') {
      recent.push({
        at: time,
        method: upperMethod,
        path,
        status,
        ms: Math.round(durationMs),
        bot,
        probe,
        rsc: Boolean(rawRsc),
        real: realPage || realApi,
        section: kind === 'page' && !probe && !isInternalPath(path) ? sectionForPath(path) : null,
      });
      if (recent.length > RECENT) recent.shift();
    }
  }

  // Limit writes per viewer and globally. Keys expire each minute and
  // never enter the database or the dashboard.
  const limits = new Map();
  const secret = randomBytes(16);
  let minute = -1, writes = 0;
  function insight(signal, headers) {
    if (!store?.insight) return 503;
    if (isBotAgent(headers.get('user-agent'))) return 204;
    const bucket = Math.floor(now() / 60_000);
    if (bucket !== minute) {
      minute = bucket;
      writes = 0;
      limits.clear();
    }
    if (writes >= 1200) return 429;
    const chain = headers.get('x-forwarded-for') ?? '';
    const address = chain.includes(',') ? clientAddress({ 'x-forwarded-for': chain }) : '';
    const key = createHash('sha256').update(secret).update(address).digest('hex');
    const count = limits.get(key) ?? 0;
    if (count >= 120) return 429;
    limits.set(key, count + 1);
    writes++;
    store.insight(signal);
    return 204;
  }

  function snapshot() {
    const time = now(), current = minuteKey(time);
    for (const [key, seen] of browsers) if (seen < time - 300_000) browsers.delete(key);
    const series = [];
    for (let i = MINUTES - 1; i >= 0; i--) {
      const key = current - i * 60_000, entry = minutes.get(key);
      series.push({
        minute: key,
        requests: entry?.requests ?? 0,
        pages: entry?.pages ?? 0,
        visitors: entry?.visitors.size ?? 0,
        bots: entry?.bots ?? 0,
        errors: entry?.errors5xx ?? 0,
      });
    }
    const since = ms => [...minutes.values()].filter(entry => entry.minute >= current - ms + 60_000);
    const sum = (list, field) => list.reduce((total, entry) => total + entry[field], 0);
    const last5 = since(5 * 60_000), last60 = since(60 * 60_000);
    const active = cutoff => { let count = 0; for (const seen of visitors.values()) if (seen >= time - cutoff) count++; return count; };
    const paths = new Map();
    for (const entry of last60) {
      for (const [path, count] of entry.paths) paths.set(path, (paths.get(path) ?? 0) + count);
    }
    const { sections, topPages } = summarizePaths(paths, 30);
    const requests60 = sum(last60, 'requests');
    let daily = null;
    if (store) {
      try {
        if (typeof store.daily === 'function') daily = store.daily(14);
        else if (typeof store.history === 'function') {
          const recentHistory = store.history(14);
          if (Array.isArray(recentHistory?.series)) {
            daily = {
              days: recentHistory.days ?? recentHistory.series.length,
              today: recentHistory.to ?? recentHistory.series.at(-1)?.day ?? null,
              from: recentHistory.from ?? recentHistory.series[0]?.day ?? null,
              to: recentHistory.to ?? recentHistory.series.at(-1)?.day ?? null,
              series: recentHistory.series,
            };
          }
        }
      } catch { /* daily summary is best effort */ }
    }
    const insights = readInsights();
    return {
      insights,
      available: true,
      generatedAt: time,
      since: startedAt,
      windowMinutes: MINUTES,
      browserLast5: [...browsers.values()].filter(seen => seen >= time - 300_000).length,
      activeVisitors: { last1: active(60_000), last5: active(5 * 60_000), last30: active(30 * 60_000), last60: active(60 * 60_000) },
      last5: {
        requests: sum(last5, 'requests'),
        pages: sum(last5, 'pages'),
        api: sum(last5, 'api'),
        bots: sum(last5, 'bots'),
        probes: sum(last5, 'probes'),
        errors5xx: sum(last5, 'errors5xx'),
        errors4xx: sum(last5, 'errors4xx'),
        slow: sum(last5, 'slow'),
      },
      lastHour: {
        requests: requests60,
        pages: sum(last60, 'pages'),
        bots: sum(last60, 'bots'),
        probes: sum(last60, 'probes'),
        errors4xx: sum(last60, 'errors4xx'),
        errors5xx: sum(last60, 'errors5xx'),
        avgMs: requests60 ? Math.round(sum(last60, 'totalMs') / requests60) : 0,
      },
      series,
      ...(daily ? { daily } : {}),
      sections,
      topPages,
      recent: [...recent].reverse(),
    };
  }

  function history(days) { return store ? store.history(days) : null; }
  function readInsights() { try { return store?.insights?.(); } catch { return undefined; } }
  // Deterministic per-process token for cookie-less clients on one network, so
  // a blocking browser still collapses to one daily browser instead of minting
  // a new identity on every request. Cookie clients keep this token across networks.
  function browserToken(address, agent) {
    return createHash('sha256').update(tokenSecret).update('issue\0')
      .update(String(address)).update('\0').update(String(agent).slice(0, 300))
      .digest('base64url').slice(0, 24);
  }

  return { record, snapshot, history, insights: readInsights, insight, browserToken, progress: account => store?.progress(account) };
}

// Wraps Node's HTTP request handler without changing responses.
function defaultRecorder() {
  let store = null;
  const database = process.env.LESELAUT_SQLITE_PATH;
  if (database) {
    try {
      store = createTrafficStore(join(dirname(database), 'traffic.sqlite'));
      const timer = setInterval(() => { try { store.flush(); } catch (error) { console.error(JSON.stringify({ event: 'traffic_flush_failed', message: String(error?.message ?? error).slice(0, 200) })); } }, 60_000);
      timer.unref();
      process.once('exit', () => { try { store.flush(); } catch { /* shutting down */ } });
    } catch (error) {
      store = null;
      console.error(JSON.stringify({ event: 'traffic_store_unavailable', message: String(error?.message ?? error).slice(0, 200) }));
    }
  }
  return createTrafficRecorder({ store });
}

// CloudFront appends the real viewer IP and Nginx appends CloudFront's edge IP
// (`client-spoofed..., viewer, cloudfront-edge`), so the second-to-last hop
// prevents callers from forging arbitrary leftmost X-Forwarded-For addresses.
export function clientAddress(headers, remoteAddress = '') {
  const raw = Array.isArray(headers?.['x-forwarded-for'])
    ? headers['x-forwarded-for'].join(',')
    : String(headers?.['x-forwarded-for'] ?? '');
  const hops = raw.split(',').map(part => part.trim()).filter(Boolean);
  if (hops.length >= 2) return hops[hops.length - 2];
  if (hops.length === 1) return hops[0];
  return String(remoteAddress || '');
}

export function installTrafficRecorder(http, recorder = defaultRecorder()) {
  globalThis.__leselautTraffic = recorder;
  const original = http.createServer;
  http.createServer = function createServer(...args) {
    const index = args.findIndex(arg => typeof arg === 'function');
    if (index >= 0) {
      const handler = args[index];
      args[index] = function trafficHandler(request, response) {
        const started = process.hrtime.bigint();
        const userAgent = String(request.headers['user-agent'] ?? '');
        const prefetch = isPrefetchRequest(request.headers);
        const path = normalisePath(request.url);
        const address = clientAddress(request.headers, request.socket?.remoteAddress);
        const probe = isProbePath(path);
        const bot = isBotAgent(userAgent) || probe;
        // Issue a short-lived anonymous daily browser token on real page
        // requests only. It is not an account identifier and expires at IST
        // midnight; the history store only keeps a salted digest.
        let visitorId = readVisitorId(request.headers);
        if (!visitorId && !bot && !isInternalPath(path) && !prefetch
          && String(request.method || 'GET').toUpperCase() === 'GET'
          && classify(path) === 'page') {
          visitorId = recorder.browserToken
            ? recorder.browserToken(address, userAgent)
            : randomBytes(18).toString('base64url');
          const cookie = visitorCookie(visitorId, Date.now());
          if (typeof response.appendHeader === 'function') response.appendHeader('Set-Cookie', cookie);
          else response.setHeader('Set-Cookie', cookie);
        }
        // Node may skip the header cache for writeHead(status, headers).
        let explicitType;
        if (browserNavigation(request.headers)) {
          const writeHead = response.writeHead;
          response.writeHead = function (...args) {
            const fields = args.at(-1);
            if (Array.isArray(fields)) {
              for (let i = 0; i < fields.length; i += 2) {
                if (String(fields[i]).toLowerCase() === 'content-type') explicitType = fields[i + 1];
              }
            } else if (fields && typeof fields === 'object') {
              explicitType = fields[Object.keys(fields).find(key => key.toLowerCase() === 'content-type')];
            }
            return writeHead.apply(this, args);
          };
        }
        response.once('finish', () => {
          try {
            const rsc = isRscUrl(request.url) || String(request.headers?.rsc ?? '') === '1';
            recorder.record({
              headers: request.headers,
              contentType: explicitType ?? response.getHeader('content-type'),
              method: request.method,
              url: request.url,
              status: response.statusCode,
              durationMs: Number(process.hrtime.bigint() - started) / 1e6,
              address,
              userAgent,
              prefetch,
              rsc,
              visitorId,
            });
          } catch { /* never affect serving */ }
        });
        return handler.call(this, request, response);
      };
    }
    return original.apply(this, args);
  };
  // Vinext imports { createServer } from "node:http"; refresh that live binding.
  syncBuiltinESMExports();
  return recorder;
}
