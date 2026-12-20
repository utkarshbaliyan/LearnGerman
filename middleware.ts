import { NextResponse } from 'next/server';
import { hasLearningAccess } from './app/lib/learning-access';
import { learningPath, learningSignIn, requiresLearningAccount } from './app/lib/learning-path';

export async function middleware(request: Request) {
  const url = new URL(request.url);
  let path: string;
  try {
    path = decodeURIComponent(url.pathname).replace(/\.rsc$/, '').replace(/^\/+/, '/') || '/';
  } catch {
    return new Response(null, { status: 400 });
  }
  if (path === '/index') path = '/';
  // Public worksheet PDFs set their own Cache-Control in the route handler.
  if (/^\/video-course\/pdf\/[^/]+$/.test(path)) return NextResponse.next();
  const home = path === '/';
  if (!home && !learningPath(path)) return NextResponse.next();
  const headers = { 'cache-control': 'private, no-store' };
  if (requiresLearningAccount(path, url.searchParams) && !await hasLearningAccess(request.headers)) {
    url.searchParams.delete('_rsc');
    const next = path + url.search;
    return new Response(null, { status: 307, headers: { ...headers, location: learningSignIn(next) } });
  }
  return NextResponse.next({ headers });
}
