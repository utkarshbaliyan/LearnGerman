import Link from "next/link";

import { SiteMenu, type SiteMenuLink } from "@/app/components/site-menu";
import { ACTIVE_LEARNING_ENABLED, VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';

type SiteHeaderProps = {
  active: "today" | "review" | "active-learning" | "course" | "podcasts" | "stories" | "books" | "vocabulary" | "grammar" | "exams" | "output" | "account" | "info";
};

export function SiteHeader({ active }: SiteHeaderProps) {
  const mobileLinks: SiteMenuLink[] = [
    ...(VIDEO_COURSE_PUBLIC ? [{ href: "/video-course", label: "Video course", active: active === "course" }] : []),
    { href: "/podcasts", label: "Podcasts", active: active === "podcasts" },
    { href: "/stories", label: "Stories", active: active === "stories" },
    { href: "/books", label: "Books", active: active === "books" },
    ...(ACTIVE_LEARNING_ENABLED ? [{ href: "/active-learning", label: "Active Learning", active: active === "active-learning" }] : []),
    { href: "/vocabulary", label: "Vocabulary", active: active === "vocabulary" },
    { href: "/grammar", label: "Grammar", active: active === "grammar" },
    { href: "/writing-speaking", label: "Writing & speaking", active: active === "output" },
    { href: "/exams", label: "Mock exams", active: active === "exams" },
  ];
  return (
    <header className="topbar" data-section={active}>
      <Link href="/" prefetch={false} className="brand" aria-label="LeseLaut home" aria-current={active === 'today' || active === 'review' ? 'page' : undefined}>
        <span className="brand-mark" aria-hidden="true">ä</span>
        <span><strong>LeseLaut</strong><small>German through stories</small></span>
      </Link>
      <nav className="topnav" aria-label="Main navigation">
        {VIDEO_COURSE_PUBLIC && <Link href="/video-course" prefetch={false} aria-current={active === "course" ? "page" : undefined}><span>Video course</span></Link>}
        <Link href="/podcasts" prefetch={false} aria-current={active === "podcasts" ? "page" : undefined}><span>Podcasts</span></Link>
        <Link href="/stories" prefetch={false} aria-current={active === "stories" ? "page" : undefined}><span>Stories</span></Link>
        <Link href="/books" prefetch={false} aria-current={active === "books" ? "page" : undefined}><span>Books</span></Link>
        {ACTIVE_LEARNING_ENABLED && <Link href="/active-learning" prefetch={false} aria-current={active === "active-learning" ? "page" : undefined}><span>Active Learning</span></Link>}
        <Link href="/vocabulary" prefetch={false} aria-current={active === "vocabulary" ? "page" : undefined}><span>Vocabulary</span></Link>
        <Link href="/grammar" prefetch={false} aria-current={active === "grammar" ? "page" : undefined}><span>Grammar</span></Link>
        <Link href="/exams" prefetch={false} aria-current={active === "exams" ? "page" : undefined}><span>Exams</span></Link>
      </nav>
      <SiteMenu accountActive={active === "account"} links={mobileLinks} />
    </header>
  );
}
