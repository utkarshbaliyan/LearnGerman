import { getAuthenticatedUser } from './supabase-auth';

export const accessCookie = 'll-access';

export async function hasLearningAccess(headers: Pick<Headers, 'get'>) {
  const token = headers.get('cookie')?.match(/(?:^|;\s*)ll-access=([\w.-]{1,4000})(?:;|$)/)?.[1];
  if (!token) return false;
  // Only page reads accept this cookie. Account and learning APIs still require a bearer.
  return !!await getAuthenticatedUser(new Request('https://leselaut.com/', {
    headers: { authorization: 'Bearer ' + token },
  }));
}
