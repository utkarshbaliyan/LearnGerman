'use client';
import { useEffect, useState } from 'react';
import { browserSession } from '@/app/lib/browser-session';
import { PROGRESS_SYNCED_EVENT } from '@/app/lib/cloud-progress-keys';
import { claimGuestDrafts, GUEST } from '@/app/lib/output-drafts';

/** null while loading, '' when this browser cannot tell whose drafts to open. */
export function useDraftOwner() {
  const [owner, setOwner] = useState<string | null>(null);
  useEffect(() => {
    let request = 0;
    const refresh = async () => {
      const current = ++request;
      let next = '';
      try {
        next = (await browserSession(AbortSignal.timeout(5_000)))?.user.id ?? GUEST;
        if (current !== request) return;
        claimGuestDrafts(localStorage, next);
      } catch { /* Blocked storage or an unreadable session: practise without saving. */ }
      if (current === request) setOwner(next);
    };
    void refresh();
    // Fired after sign-in, account switch and sign-out.
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    return () => { request = -1; window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh); };
  }, []);
  return owner;
}
