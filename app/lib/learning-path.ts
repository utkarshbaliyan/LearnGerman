export function learningPath(path: string) {
  return /^\/(?:stories|podcasts|video-course|course|books|vocabulary|grammar|active-learning|practice|review)(?:\/|$)/i.test(path);
}

export function learningDestination(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\s]/.test(value)) return null;
  const url = new URL(value, 'https://leselaut.com');
  if (url.origin !== 'https://leselaut.com' || url.pathname.startsWith('//')) return null;
  return learningPath(url.pathname) || url.pathname === '/' ? url.pathname + url.search + url.hash : null;
}
