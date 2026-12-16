// Stub only the identity verifier. Keep the actual route's authorization check.
export const learningAuthFixture = {
  name: 'learning-test-session',
  enforce: 'pre',
  load(id) {
    if (id.endsWith('/app/lib/supabase-auth.ts')) return `
      export async function getAuthenticatedUser(request) {
        return request.headers.get('authorization') === 'Bearer fixture' ? { id: 'learner' } : null;
      }`;
  },
};
export const memberHeaders = { authorization: 'Bearer fixture' };
