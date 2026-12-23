"use client";

import { Activity, CircleUserRound, Menu, PlayCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { InstallApp } from "@/app/components/install-app";
import { ThemeToggle } from "@/app/components/theme-toggle";
import { browserSession } from "@/app/lib/browser-session";
import { VIDEO_COURSE_PUBLIC } from "@/app/lib/feature-availability";
import { isSiteOwnerEmail } from "@/app/lib/site-owner";

export type SiteMenuLink = { href: string; label: string; active?: boolean };

export function SiteMenu({ accountActive, links = [] }: { accountActive: boolean; links?: SiteMenuLink[] }) {
  const [open, setOpen] = useState(false);
  const [owner, setOwner] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // Only a link: /api/admin/live checks the signed-in account on the server.
  useEffect(() => {
    let cancelled = false;
    browserSession(AbortSignal.timeout(5_000)).then(session => {
      if (cancelled) return;
      setSignedIn(Boolean(session));
      setOwner(isSiteOwnerEmail(session?.user?.email));
    }, () => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return <div className="site-menu" ref={menu}>
    <Link className="site-menu-account" href="/account" prefetch={false} aria-current={accountActive ? "page" : undefined} onClick={() => setOpen(false)}>
      <CircleUserRound aria-hidden="true" /><span>{signedIn || accountActive ? 'Account' : 'Sign in'}</span>
    </Link>
    <button ref={trigger} className="site-menu-trigger" type="button" aria-label="Menu"
      aria-expanded={open} aria-controls="site-menu-panel" onClick={() => setOpen(value => !value)}>
      <Menu aria-hidden="true" />
    </button>
    {open && <div id="site-menu-panel" className="site-menu-panel" aria-label="Site menu">
      {links.map(link => <Link key={link.href} className="site-menu-mobile-link" href={link.href} prefetch={false} aria-current={link.active ? "page" : undefined} onClick={() => setOpen(false)}>
        <span>{link.label}</span>
      </Link>)}
      {links.length > 0 && <span className="site-menu-divider" aria-hidden="true" />}
      <Link href="/account" prefetch={false} aria-current={accountActive ? "page" : undefined} onClick={() => setOpen(false)}>
        <CircleUserRound aria-hidden="true" /><span>{accountActive ? 'Account' : 'Sign in / Account'}</span>
      </Link>
      {owner && !VIDEO_COURSE_PUBLIC && <Link href="/video-course" prefetch={false} onClick={() => setOpen(false)}>
        <PlayCircle aria-hidden="true" /><span>Video course (preview)</span>
      </Link>}
      {owner && <Link href="/admin/live" prefetch={false} onClick={() => setOpen(false)}>
        <Activity aria-hidden="true" /><span>Live traffic</span>
      </Link>}
      <InstallApp />
      <ThemeToggle />
    </div>}
  </div>;
}
