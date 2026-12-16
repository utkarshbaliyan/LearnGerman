'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/app/lib/supabase-client';
import { learningDestination, learningPath } from '@/app/lib/learning-path';

const returnKey = 'leselaut:learning-return';
let pending = Promise.resolve();

// Serialize refresh and logout so a late token cannot overwrite a cleared cookie.
export function updateLearningSession(token: string | null) {
  const result = pending.then(async () => {
    const response = await fetch('/api/auth/learning', {
      method: token ? 'POST' : 'DELETE',
      headers: token ? { authorization: 'Bearer ' + token } : {},
      signal: AbortSignal.timeout(15000),
      keepalive: true,
    });
    if (!response.ok) throw new Error('Session unavailable');
  });
  pending = result.catch(() => {});
  return result;
}

export function LearningSession() {
  const pathname = usePathname();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const account = location.pathname === '/account';
    const next = account ? learningDestination(new URLSearchParams(location.search).get('next')) : null;
    try {
      if (next) sessionStorage.setItem(returnKey, next);
      else if (account && !location.search) sessionStorage.removeItem(returnKey);
    } catch {}
    let revision = 0;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const current = ++revision;
      const landing = !!document.querySelector('[data-guest-home]');
      const memberPage = learningPath(location.pathname) || (location.pathname === '/' && !landing);
      if (!session && event !== 'SIGNED_OUT' && !memberPage && !account) return;
      if (event === 'INITIAL_SESSION' && session && memberPage) return;
      void updateLearningSession(session?.access_token ?? null).then(async () => {
        if (current !== revision) return;
        setFailed(false);
        if (!session) {
          if (memberPage) location.replace('/account');
          return;
        }
        if (account || landing) {
          const check = await fetch('/api/auth/learning', { cache: 'no-store', signal: AbortSignal.timeout(15000) });
          if (current !== revision) return;
          if (!check.ok) throw new Error('Check cookies');
        }
        if (account) {
          let destination = next;
          try {
            destination ??= learningDestination(sessionStorage.getItem(returnKey));
            sessionStorage.removeItem(returnKey);
          } catch {}
          if (destination) location.replace(destination);
        } else if (landing) location.reload();
      }).catch(() => { if (current === revision) setFailed(true); });
    });
    const restore = (event: PageTransitionEvent) => { if (event.persisted) location.reload(); };
    window.addEventListener('pageshow', restore);
    return () => { ++revision; data.subscription.unsubscribe(); window.removeEventListener('pageshow', restore); };
  }, [pathname]);
  return failed ? <p role="alert">Couldn’t verify your session. Check that cookies are enabled. <button onClick={() => location.reload()}>Retry</button></p> : null;
}
