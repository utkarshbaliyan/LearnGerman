"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt: () => Promise<unknown> };
declare global { interface Window { leselautInstall?: InstallPrompt } }

export const INSTALL_EVENT = "leselaut:install-change";

/** iPads report themselves as Macs, but Macs have no touch screen. */
export function isAppleTouchDevice(userAgent: string, touchPoints: number) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
}

/** Shows only where installing works: Chromium browsers offer a prompt, iPhone and iPad need manual steps. */
export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [apple, setApple] = useState(false);
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    const refresh = () => setPrompt(window.leselautInstall ?? null);
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setApple(!installed && isAppleTouchDevice(navigator.userAgent, navigator.maxTouchPoints));
    refresh();
    window.addEventListener(INSTALL_EVENT, refresh);
    return () => window.removeEventListener(INSTALL_EVENT, refresh);
  }, []);

  async function install() {
    if (!prompt) { setSteps(value => !value); return; }
    // A browser prompt works once; Chrome sends a new event if the learner can be asked again.
    window.leselautInstall = undefined;
    setPrompt(null);
    try { await prompt.prompt(); } catch { /* The browser closed its own dialog. */ }
  }

  if (!prompt && !apple) return null;
  return <>
    <button type="button" className="site-menu-install" onClick={install} aria-expanded={prompt ? undefined : steps} aria-controls={prompt ? undefined : "site-menu-install-steps"}>
      <Download aria-hidden="true" /><span>Install app</span>
    </button>
    {!prompt && steps && <ol className="site-menu-install-steps" id="site-menu-install-steps">
      <li>Open this page in Safari and tap Share.</li>
      <li>Choose Add to Home Screen.</li>
      <li>Tap Add.</li>
    </ol>}
  </>;
}
