export function learningPath(path: string) {
  return /^\/(?:stories|podcasts|video-course|course|books|vocabulary|grammar|active-learning|practice|review)(?:\/|$)/i.test(path);
}

export function learningDestination(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\s]/.test(value)) return null;
  const url = new URL(value, 'https://leselaut.com');
  if (url.origin !== 'https://leselaut.com' || url.pathname.startsWith('//')) return null;
  return learningPath(url.pathname) || url.pathname === '/' ? url.pathname + url.search + url.hash : null;
}

export const PUBLIC_VIDEO_COURSE_PDFS = new Set(['a1-first-week-starter-pack.pdf']);

export function requiresLearningAccount(path: string, search: URLSearchParams) {
  if (path === '/') return search.get('view') === 'review';
  const pdfMatch = /^\/video-course\/pdf\/([^/]+)$/i.exec(path);
  if (pdfMatch) return !PUBLIC_VIDEO_COURSE_PDFS.has(pdfMatch[1].toLowerCase());
  return /^\/(?:review|active-learning|practice)(?:\/|$)/i.test(path) ||
    /^\/stories\/practice\/[^/]/i.test(path) ||
    /^\/books\/[^/]+\/[^/]+\/[^/]/i.test(path) ||
    /^\/video-course\/(?:a1|pdf)\/[^/]/i.test(path);
}

export function learningSignIn(destination: string) {
  const params = new URLSearchParams({ next: destination, mode: 'signin' });
  return '/account?' + params;
}
