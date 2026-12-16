import { getAuthenticatedUser } from '@/app/lib/supabase-auth';
import { accessCookie, hasLearningAccess } from '@/app/lib/learning-access';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'private, no-store' };

function sessionResponse(token: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return new Response(null, { status: 204, headers: {
    ...headers,
    'set-cookie': `${accessCookie}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? 3600 : 0}${secure}`,
  } });
}

export async function POST(request: Request) {
  const token = request.headers.get('authorization')?.slice(7);
  if (!token || token.length > 4000 || !/^[\w.-]+$/.test(token) || !await getAuthenticatedUser(request)) {
    return new Response(null, { status: 401, headers });
  }
  return sessionResponse(token);
}

export async function DELETE() {
  return sessionResponse('');
}

// Confirm the browser returned the HttpOnly cookie before navigating to a lesson.
export async function GET(request: Request) {
  return new Response(null, { status: await hasLearningAccess(request.headers) ? 204 : 401, headers });
}
