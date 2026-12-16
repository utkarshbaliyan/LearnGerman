'use client';

import { browserSession } from './browser-session';
import { insightsAllowed, insightsSince } from './insights-consent';

const idKey = 'leselaut:insights-id:v1';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
type Insight = 'visit' | 'story' | 'practice' | 'signup' | 'active';
let signupSent: string | undefined;

function source() {
  // Only fixed labels leave the browser. An opt-in on a later document
  // cannot reconstruct the visitor's original acquisition source.
  const campaign = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
  const known = ['Google', 'Instagram', 'YouTube', 'Facebook'].find(name => name.toLowerCase() === campaign);
  if (known) return known;
  if (!document.referrer) return 'Direct';
  const host = new URL(document.referrer).hostname;
  if (/(^|\.)leselaut\.com$/.test(host)) return 'Internal';
  if (/(^|\.)google\.(com|de|co\.in|co\.uk)$/.test(host)) return 'Google';
  if (/(^|\.)instagram\.com$/.test(host)) return 'Instagram';
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return 'YouTube';
  if (/(^|\.)facebook\.com$/.test(host)) return 'Facebook';
  return 'Other';
}

async function record(event: Exclude<Insight, 'signup'>) {
  if (!insightsAllowed()) return;
  const since = insightsSince();
  const path = location.pathname;
  const session = await browserSession();
  // Auth initialization may outlive a navigation, withdrawal or new consent.
  if (path !== location.pathname || !insightsAllowed() || since !== insightsSince()) return;
  let id = localStorage.getItem(idKey);
  if (!id || !uuid.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(idKey, id);
  }
  const payload = { id, member: !!session?.user, source: source() };
  const post = (event: Insight) => fetch('/api/insights', {
    method: 'POST', credentials: 'omit', referrer: '', referrerPolicy: 'origin', redirect: 'error',
    headers: { 'Content-Type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ ...payload, event }),
  });
  const result = await post(event);
  if (!result.ok || !session?.user.email_confirmed_at || signupSent === id) return;
  const created = Date.parse(session.user.created_at);
  if (!(since > 0 && created >= since && created <= Date.now())) return;
  if (!insightsAllowed() || since !== insightsSince() || localStorage.getItem(idKey) !== id) return;
  signupSent = id;
  try {
    if (!(await post('signup')).ok) signupSent = undefined;
  } catch { signupSent = undefined; }
}

// Optional measurement must never turn a successful learner action into an error.
export function trackInsight(event: Exclude<Insight, 'signup'>) {
  void record(event).catch(() => {});
}

export function startInsights(): () => void {
  if (!insightsAllowed()) return () => {};
  trackInsight('visit');
  if (!/^\/(stories|books|grammar|vocabulary|course|video-course)(\/|$)/.test(location.pathname)) return () => {};

  // Count whole focused intervals only, excluding hidden tabs and idle readers.
  let lastInput = performance.now();
  let started = document.hasFocus() && !document.hidden ? lastInput : null;
  const interact = () => { lastInput = performance.now(); };
  const pause = () => { started = null; };
  const resume = () => {
    if (document.hasFocus() && !document.hidden) started = lastInput = performance.now();
    else pause();
  };
  const inputs = ['pointerdown', 'keydown', 'scroll'];
  for (const type of inputs) window.addEventListener(type, interact, true);
  window.addEventListener('blur', pause);
  window.addEventListener('focus', resume);
  document.addEventListener('visibilitychange', resume);
  const timer = window.setInterval(() => {
    const now = performance.now();
    if (started === null || document.hidden || !document.hasFocus()) return;
    if (now - started >= 15_000 && now - lastInput <= 60_000) trackInsight('active');
    started = now;
  }, 15_000);
  return () => {
    window.clearInterval(timer);
    for (const type of inputs) window.removeEventListener(type, interact, true);
    window.removeEventListener('blur', pause);
    window.removeEventListener('focus', resume);
    document.removeEventListener('visibilitychange', resume);
  };
}
