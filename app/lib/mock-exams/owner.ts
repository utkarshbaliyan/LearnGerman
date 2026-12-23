import { getAuthenticatedUser } from "@/app/lib/supabase-auth";

const GUEST_HEADER = "x-exam-guest";
const GUEST_TOKEN = /^[0-9a-f]{32}$/;

/**
 * Signed-in learners keep account-owned attempts. Signed-out browsers use a
 * random guest token stored in localStorage, scoped to a "guest:" owner id.
 * A presented account Authorization header must still verify; otherwise an
 * invalid token cannot silently fall back to guest access.
 */
export async function examOwnerId(request: Request): Promise<string | null> {
  if (request.headers.get("authorization")) {
    const user = await getAuthenticatedUser(request);
    return user?.id ?? null;
  }
  const guest = request.headers.get(GUEST_HEADER)?.trim();
  return guest && GUEST_TOKEN.test(guest) ? `guest:${guest}` : null;
}
