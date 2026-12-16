import { CLOUDFLARE_CONSENT_KEY } from './cloudflare-analytics';
import { observedPage, privacyRestricted, readAnalyticsConsent, RUM_CONSENT_KEY, saveAnalyticsConsent, type RumConsent } from './rum-privacy';

const KEY = 'leselaut:insights-choice:v1';
const ID = 'leselaut:insights-id:v1';
const LIFETIME = 90 * 86400_000;
let blocked = false;

export function insightsAvailable() {
  return typeof window !== 'undefined' && ['https://leselaut.com', 'https://www.leselaut.com'].includes(window.location.origin);
}

export function insightsChoice(now = Date.now()): RumConsent {
  try {
    if (blocked) return 'decline';
    const choice = readAnalyticsConsent(localStorage, KEY, now);
    const at = choice ? JSON.parse(localStorage.getItem(KEY)!).at : 0;
    // A later explicit choice here can enable learning measurement alone.
    const declined = [CLOUDFLARE_CONSENT_KEY, RUM_CONSENT_KEY].some(key =>
      readAnalyticsConsent(localStorage, key, now) === 'decline' &&
      JSON.parse(localStorage.getItem(key)!).at >= at);
    if (choice === 'allow' && now - at < LIFETIME && !declined) return choice;
    localStorage.removeItem(ID);
    if (choice === 'allow') localStorage.removeItem(KEY);
    return declined || choice === 'decline' ? 'decline' : null;
  } catch { return 'decline'; }
}

export function insightsSince(): number {
  try {
    return insightsChoice() === 'allow' ? JSON.parse(localStorage.getItem(KEY)!).at : 0;
  } catch { return 0; }
}

// First-party learning events have separate consent from the public-page beacon.
function learningMeasurementPage(path: string) {
  return observedPage(path) || path === '/' || (path.length <= 200 &&
    /^\/(?:course|stories|books|grammar|vocabulary|video-course)(?:\/[a-zA-Z0-9_-]+)*$/.test(path));
}

export function insightsAllowed(): boolean {
  if (!insightsAvailable() || !insightsSince() || privacyRestricted(navigator) || !learningMeasurementPage(window.location.pathname)) return false;
  const guard = document.getElementById('leselaut-analytics-boundary')?.dataset;
  return guard?.analyticsReady === '1' && guard.analyticsNavigating !== '1';
}

export function chooseInsights(next: Exclude<RumConsent, null>) {
  blocked = true;
  try {
    localStorage.removeItem(ID);
    if (!saveAnalyticsConsent(localStorage, KEY, next)) return false;
    blocked = false;
    return next === 'decline' || insightsChoice() === 'allow';
  } catch { return false; }
}
