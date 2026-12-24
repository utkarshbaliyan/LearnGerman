// Writing drafts stay in this browser. Keys use the shared `leselaut-draft:<owner>:` prefix, so
// clearAccountDrafts removes a learner's texts on sign-out, account switch and account deletion.
export type OutputDraft = { text: string; done: boolean };
type DraftStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

export const GUEST = 'guest';
export const OUTPUT_TEXT_LIMIT = 4000;
const prefix = (owner: string) => `leselaut-draft:${owner}:output:`;

export function readOutputDraft(storage: Pick<Storage, 'getItem'>, owner: string, taskId: string): OutputDraft {
  try {
    const saved = JSON.parse(storage.getItem(prefix(owner) + taskId) ?? 'null');
    return { text: typeof saved?.text === 'string' ? saved.text.slice(0, OUTPUT_TEXT_LIMIT) : '', done: saved?.done === true };
  } catch { return { text: '', done: false }; }
}

/** Returns false when the browser refuses to store the draft. */
export function writeOutputDraft(storage: Pick<Storage, 'setItem' | 'removeItem'>, owner: string, taskId: string, draft: OutputDraft) {
  try {
    if (draft.text || draft.done) storage.setItem(prefix(owner) + taskId, JSON.stringify(draft));
    else storage.removeItem(prefix(owner) + taskId);
    return true;
  } catch { return false; }
}

/** Moves texts written before signing in to the account. An existing account draft is never replaced. */
export function claimGuestDrafts(storage: DraftStorage, owner: string) {
  if (owner === GUEST) return;
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(key => key?.startsWith(prefix(GUEST))) as string[];
  for (const key of keys) {
    const target = prefix(owner) + key.slice(prefix(GUEST).length);
    if (storage.getItem(target) !== null) continue;
    storage.setItem(target, storage.getItem(key)!);
    storage.removeItem(key);
  }
}
