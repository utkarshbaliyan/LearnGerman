import { NextResponse } from 'next/server';
import { hasLearningAccess } from './app/lib/learning-access';
import { learningPath } from './app/lib/learning-path';

export async function middleware(request: Request) {
  const url = new URL(request.url);
  let path: string;
  try {
    path = decodeURIComponent(url.pathname).replace(/\.rsc$/, '').replace(/^\/+/, '/') || '/';
  } catch {
    return new Response(null, { status: 400 });
  }
  if (path === '/index') path = '/';
  const home = path === '/';
  if (!home && !learningPath(path)) return NextResponse.next();
  const headers = { 'cache-control': 'private, no-store' };
  if ((!home || url.searchParams.has('view')) && !await hasLearningAccess(request.headers)) {
    url.searchParams.delete('_rsc');
    const next = path + url.search;
    return new Response(null, { status: 307, headers: { ...headers, location: '/account?next=' + encodeURIComponent(next) } });
  }
  return NextResponse.next({ headers });
}
