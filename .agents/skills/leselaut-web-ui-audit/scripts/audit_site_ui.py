#!/usr/bin/env python3
"""
LeseLaut Website UI, Content Hygiene & IA Auditor.

Runs a fast static audit across all public Next/Vinext pages in `app/`,
`SiteHeader`, and `SiteFooter`, flags unrelated/off-brand copy leaks,
navigation conflicts, visual parity gaps, hardcoded counts, and theme/a11y
issues, and computes a repeatable 0-100 baseline score.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple


REPO_ROOT = Path(__file__).resolve().parents[4]
APP_DIR = REPO_ROOT / "app"

# Routes that are internal/auth/admin and excluded from public UI scoring
EXCLUDED_PREFIXES = ("/admin", "/auth", "/api", "/active-learning")

# Copy-leak patterns: (regex, severity, category, reason)
COPY_LEAK_RULES: List[Tuple[str, str, str, str]] = [
    (
        r"automated schema|link checks before each release|source code on GitHub|github\.com/utkarshbaliyan",
        "P0",
        "dev-jargon-leak",
        "Internal engineering/CI/GitHub detail on a learner-facing page; remove or move to developer docs.",
    ),
    (
        r"IDS grammis|official German orthography rules",
        "P1",
        "academic-jargon",
        "Academic/internal reference jargon belongs on /grammar/reference, not brand overview pages.",
    ),
    (
        r"still needs independent teacher review|not independent CEFR certification|AI-assisted material and narration can contain errors",
        "P0",
        "trust-eroding-disclaimer",
        "Self-sabotaging beta/AI disclaimer hurts brand trust & viral shareability; replace with a concise feedback link on /support.",
    ),
    (
        r"This is a beta project|free during the beta|· beta\b|About this beta",
        "P1",
        "beta-apology",
        "Repeated 'beta' framing makes the product feel unfinished compared to viral competitors.",
    ),
    (
        r"\b(TODO|FIXME|TBD|Lorem ipsum)\b|placeholder text",
        "P0",
        "placeholder-text",
        "Unfinished placeholder text detected in rendered page source.",
    ),
]

# Hardcoded catalog numbers that drift out of sync with live content
HARDCODED_COUNT_PATTERN = re.compile(
    r"\b(654 stories|144 interactive grammar lessons|three 200-page novels)\b",
    re.IGNORECASE,
)

# Inline hex colors in TSX (outside <meta>/viewport/themeColor) that can break dark mode
INLINE_HEX_STYLE_PATTERN = re.compile(r"style=\{\{[^}]*#[0-9a-fA-F]{3,8}[^}]*\}\}")


@dataclass
class Finding:
    severity: str  # P0, P1, P2
    pillar: str  # ia, copy, visual, viral, a11y
    route: str
    file: str
    line: int
    code: str
    message: str
    snippet: str = ""


@dataclass
class PageAudit:
    route: str
    file: str
    active_nav: Optional[str] = None
    has_h1: bool = False
    h1_count: int = 0
    has_hero_or_visual: bool = False
    has_cta: bool = False
    is_text_wall: bool = False
    findings: List[Finding] = field(default_factory=list)
    score: int = 100


def route_from_page_path(page_path: Path) -> str:
    rel = page_path.relative_to(APP_DIR).parent
    if str(rel) == ".":
        return "/"
    return "/" + rel.as_posix()


def find_line_number(text: str, pos: int) -> int:
    return text.count("\n", 0, pos) + 1


def extract_snippet(text: str, line_no: int) -> str:
    lines = text.splitlines()
    if 1 <= line_no <= len(lines):
        s = lines[line_no - 1].strip()
        return s[:140] + ("…" if len(s) > 140 else "")
    return ""


def audit_header_and_footer(findings: List[Finding]) -> Dict[str, object]:
    meta: Dict[str, object] = {"nav_links": [], "footer_text": ""}

    header_path = APP_DIR / "components" / "site-header.tsx"
    if header_path.exists():
        text = header_path.read_text(encoding="utf-8", errors="replace")
        rel = header_path.relative_to(REPO_ROOT).as_posix()
        nav_match = re.search(r"<nav[^>]*className=\"topnav\"[^>]*>(.*?)</nav>", text, re.S)
        if nav_match:
            nav_body = nav_match.group(1)
            links = re.findall(r'<Link\s+href="([^"]+)"[^>]*>.*?<span>([^<]+)</span>', nav_body, re.S)
            meta["nav_links"] = [{"href": h, "label": lbl} for h, lbl in links]
            # Count always-visible or commonly-visible links (excluding feature-flagged Active Learning)
            active_links = [
                (h, lbl) for h, lbl in links if h != "/active-learning"
            ]
            if len(active_links) > 6:
                line_no = find_line_number(text, nav_match.start())
                findings.append(
                    Finding(
                        severity="P1",
                        pillar="ia",
                        route="(global-header)",
                        file=rel,
                        line=line_no,
                        code="topnav-overcrowded",
                        message=f"Top navigation has {len(active_links)} visible primary links (target <= 6 for fast scanning & mobile clarity).",
                        snippet=", ".join(lbl for _, lbl in active_links),
                    )
                )

    footer_path = APP_DIR / "components" / "site-footer.tsx"
    if footer_path.exists():
        text = footer_path.read_text(encoding="utf-8", errors="replace")
        rel = footer_path.relative_to(REPO_ROOT).as_posix()
        meta["footer_text"] = text.strip()
        for pattern, sev, code, reason in COPY_LEAK_RULES:
            for m in re.finditer(pattern, text, re.IGNORECASE):
                line_no = find_line_number(text, m.start())
                findings.append(
                    Finding(
                        severity=sev,
                        pillar="copy",
                        route="(global-footer)",
                        file=rel,
                        line=line_no,
                        code=f"footer-{code}",
                        message=f"Footer: {reason}",
                        snippet=extract_snippet(text, line_no),
                    )
                )
        if "stories" in text.lower() and "course" not in text.lower() and "podcast" not in text.lower():
            findings.append(
                Finding(
                    severity="P1",
                    pillar="viral",
                    route="(global-footer)",
                    file=rel,
                    line=4,
                    code="footer-outdated-positioning",
                    message="Footer tagline only mentions stories ('free German stories, A1–B2') and omits flagship Video Course & Podcasts.",
                    snippet=extract_snippet(text, 4),
                )
            )

    return meta


def audit_page(page_path: Path) -> PageAudit:
    route = route_from_page_path(page_path)
    rel = page_path.relative_to(REPO_ROOT).as_posix()
    text = page_path.read_text(encoding="utf-8", errors="replace")
    pa = PageAudit(route=route, file=rel)

    # 1. Active nav check
    m_nav = re.search(r'<SiteHeader\s+active="([^"]+)"', text)
    if m_nav:
        pa.active_nav = m_nav.group(1)
        # Utility pages should not highlight primary learning tabs
        if route in ("/about", "/privacy", "/support") and pa.active_nav in ("today", "account", "stories", "course"):
            line_no = find_line_number(text, m_nav.start())
            pa.findings.append(
                Finding(
                    severity="P0",
                    pillar="ia",
                    route=route,
                    file=rel,
                    line=line_no,
                    code="wrong-active-nav",
                    message=f"Utility page {route} sets SiteHeader active=\"{pa.active_nav}\", falsely highlighting a different section.",
                    snippet=extract_snippet(text, line_no),
                )
            )

    # 2. Copy leaks & off-brand text (deduplicated per line + rule code)
    seen_line_codes = set()
    for pattern, sev, code, reason in COPY_LEAK_RULES:
        for m in re.finditer(pattern, text, re.IGNORECASE):
            # Allow academic linguistic citations on /grammar/reference, /grammar/cheat-sheets, and /vocabulary/sources
            if code == "academic-jargon" and route in ("/grammar/reference", "/grammar/cheat-sheets", "/vocabulary/sources"):
                continue
            # Allow legally required CC BY-SA 4.0 dataset attribution links on /vocabulary/sources
            if code == "dev-jargon-leak" and route == "/vocabulary/sources":
                continue
            line_no = find_line_number(text, m.start())
            key = (line_no, code)
            if key in seen_line_codes:
                continue
            seen_line_codes.add(key)
            pa.findings.append(
                Finding(
                    severity=sev,
                    pillar="copy",
                    route=route,
                    file=rel,
                    line=line_no,
                    code=code,
                    message=reason,
                    snippet=extract_snippet(text, line_no),
                )
            )

    # 3. Hardcoded counts
    for m in HARDCODED_COUNT_PATTERN.finditer(text):
        line_no = find_line_number(text, m.start())
        pa.findings.append(
            Finding(
                severity="P1",
                pillar="copy",
                route=route,
                file=rel,
                line=line_no,
                code="hardcoded-catalog-count",
                message=f"Hardcoded count '{m.group(0)}' can drift out of sync; derive from live data exports.",
                snippet=extract_snippet(text, line_no),
            )
        )

    # 4. Flagship product omissions on /about
    if route == "/about":
        lower = text.lower()
        if "video-course" not in lower and "video course" not in lower:
            pa.findings.append(
                Finding(
                    severity="P1",
                    pillar="viral",
                    route=route,
                    file=rel,
                    line=21,
                    code="about-missing-flagship-course",
                    message="About page omits LeseLaut's flagship A1 Animated Video Course.",
                    snippet=extract_snippet(text, 22),
                )
            )
        if "podcast" not in lower:
            pa.findings.append(
                Finding(
                    severity="P1",
                    pillar="viral",
                    route=route,
                    file=rel,
                    line=21,
                    code="about-missing-podcasts",
                    message="About page omits LeseLaut Café Podcasts.",
                    snippet=extract_snippet(text, 22),
                )
            )

    # 5. Heading & visual structure
    h1_matches = list(re.finditer(r"<h1[\s>]", text))
    pa.h1_count = len(h1_matches)
    pa.has_h1 = pa.h1_count > 0
    # Pages that delegate their main UI to a client component or pure server redirects
    delegates_ui = bool(re.search(r"<(LearningHub|StoryReader|BookShelf|VocabularyHub|GrammarHub|PracticeHub|ReviewHub|AccountClient)", text))
    is_redirect_only = bool(re.search(r"\b(permanentRedirect|redirect)\(", text)) and "return <" not in text and "return (" not in text

    if not pa.has_h1 and not delegates_ui and not is_redirect_only and len(text.splitlines()) > 12:
        pa.findings.append(
            Finding(
                severity="P1",
                pillar="a11y",
                route=route,
                file=rel,
                line=1,
                code="missing-h1",
                message="Page source has no <h1> (verify delegated child component renders exactly one <h1>).",
            )
        )
    elif pa.h1_count > 1:
        line_no = find_line_number(text, h1_matches[1].start())
        pa.findings.append(
            Finding(
                severity="P1",
                pillar="a11y",
                route=route,
                file=rel,
                line=line_no,
                code="multiple-h1",
                message=f"Page has {pa.h1_count} <h1> elements; keep exactly one <h1> per page.",
                snippet=extract_snippet(text, line_no),
            )
        )

    pa.has_hero_or_visual = bool(
        re.search(r"vc-showcase-hero|discovery-intro|<img\b|<svg\b|illustrations/", text) or delegates_ui
    )
    pa.has_cta = bool(
        re.search(r"vc-hero-start|vc-btn|discovery-actions|discovery-more|Start |Explore ", text) or delegates_ui
    )

    # Detect plain text-wall utility/discovery pages
    if (
        re.search(r'className="(discovery-guide|information-page)"', text)
        and not re.search(r"vc-showcase-hero|discovery-levels|vc-thumb-grid", text)
        and route in ("/about", "/support", "/course")
    ):
        pa.is_text_wall = True
        pa.findings.append(
            Finding(
                severity="P1",
                pillar="visual",
                route=route,
                file=rel,
                line=1,
                code="text-wall-visual-gap",
                message=f"{route} renders as a plain text wall without hero/card visual hierarchy, clashing with modern showcase pages (/video-course, /podcasts).",
            )
        )

    if route in ("/about", "/course", "/video-course", "/podcasts", "/stories") and not pa.has_cta:
        pa.findings.append(
            Finding(
                severity="P1",
                pillar="viral",
                route=route,
                file=rel,
                line=1,
                code="missing-primary-cta",
                message=f"{route} has no clear primary CTA button inviting learners to start immediately.",
            )
        )

    # 6. Inline hardcoded hex styles (dark mode hazard)
    for m in INLINE_HEX_STYLE_PATTERN.finditer(text):
        line_no = find_line_number(text, m.start())
        pa.findings.append(
            Finding(
                severity="P1",
                pillar="visual",
                route=route,
                file=rel,
                line=line_no,
                code="inline-hex-color",
                message="Hardcoded inline hex color bypasses app/platform-colours.css and can break Dark Mode.",
                snippet=extract_snippet(text, line_no),
            )
        )

    # 7. Images missing alt or dimensions
    for m in re.finditer(r"<img\b[^>]*>", text, re.S):
        tag = m.group(0)
        line_no = find_line_number(text, m.start())
        if "alt=" not in tag:
            pa.findings.append(
                Finding(
                    severity="P0",
                    pillar="a11y",
                    route=route,
                    file=rel,
                    line=line_no,
                    code="img-missing-alt",
                    message="<img> element is missing an alt attribute.",
                    snippet=extract_snippet(text, line_no),
                )
            )
        if "width=" not in tag or "height=" not in tag:
            pa.findings.append(
                Finding(
                    severity="P2",
                    pillar="a11y",
                    route=route,
                    file=rel,
                    line=line_no,
                    code="img-missing-dimensions",
                    message="<img> is missing explicit width/height attributes (CLS risk).",
                    snippet=extract_snippet(text, line_no),
                )
            )

    # Score this page (deductions from 100)
    deductions = {"P0": 18, "P1": 8, "P2": 3}
    pa.score = max(0, 100 - sum(deductions.get(f.severity, 0) for f in pa.findings))
    return pa


def cross_page_checks(pages: List[PageAudit], global_findings: List[Finding]) -> None:
    by_route = {p.route: p for p in pages}

    # Check competing /course vs /video-course
    if "/course" in by_route and "/video-course" in by_route:
        c_nav = by_route["/course"].active_nav
        vc_nav = by_route["/video-course"].active_nav
        if c_nav == "course" and vc_nav == "course":
            global_findings.append(
                Finding(
                    severity="P0",
                    pillar="ia",
                    route="/course <-> /video-course",
                    file="app/course/page.tsx & app/video-course/page.tsx",
                    line=1,
                    code="duplicate-course-hub",
                    message="Both /course and /video-course claim active=\"course\", while top-nav 'Course' links to /video-course and /about links to /course. Consolidate or clearly differentiate.",
                )
            )


def compute_pillar_scores(all_findings: List[Finding]) -> Dict[str, int]:
    max_scores = {"ia": 20, "copy": 25, "visual": 20, "viral": 20, "a11y": 15}
    penalties = {"P0": 5, "P1": 2, "P2": 1}
    scores = dict(max_scores)
    for f in all_findings:
        if f.pillar in scores:
            scores[f.pillar] = max(0, scores[f.pillar] - penalties.get(f.severity, 1))
    return scores


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit LeseLaut website UI, IA, and copy hygiene.")
    parser.add_argument("--routes", nargs="*", help="Optional list of specific routes to audit (e.g. /about /course).")
    parser.add_argument("--json", dest="json_out", help="Write full audit report JSON to this path.")
    parser.add_argument("--save-baseline", help="Save baseline JSON snapshot for future diffs.")
    parser.add_argument("--compare", help="Compare against a previously saved baseline JSON.")
    args = parser.parse_args()

    page_files = sorted(APP_DIR.rglob("page.tsx"))
    pages: List[PageAudit] = []
    for pf in page_files:
        route = route_from_page_path(pf)
        if any(route.startswith(pref) for pref in EXCLUDED_PREFIXES):
            continue
        if args.routes and route not in args.routes:
            continue
        pages.append(audit_page(pf))

    global_findings: List[Finding] = []
    chrome_meta = audit_header_and_footer(global_findings)
    cross_page_checks(pages, global_findings)

    all_findings = list(global_findings) + [f for p in pages for f in p.findings]
    p0_count = sum(1 for f in all_findings if f.severity == "P0")
    p1_count = sum(1 for f in all_findings if f.severity == "P1")
    p2_count = sum(1 for f in all_findings if f.severity == "P2")

    pillars = compute_pillar_scores(all_findings)
    total_score = sum(pillars.values())
    if p0_count > 0 or total_score < 70:
        verdict = "HOLD"
    elif total_score >= 85:
        verdict = "SHIP"
    else:
        verdict = "POLISH"

    report = {
        "total_score": total_score,
        "verdict": verdict,
        "pillars": pillars,
        "counts": {"P0": p0_count, "P1": p1_count, "P2": p2_count, "pages_audited": len(pages)},
        "chrome": chrome_meta,
        "global_findings": [asdict(f) for f in global_findings],
        "pages": [asdict(p) for p in pages],
    }

    # Print compact terminal report
    print("=" * 72)
    print(f"LESELAUT WEBSITE UI & CONTENT AUDIT  |  SCORE: {total_score}/100  |  VERDICT: {verdict}")
    print("=" * 72)
    print(
        f"Pillars: IA {pillars['ia']}/20 | Copy {pillars['copy']}/25 | "
        f"Visual {pillars['visual']}/20 | Viral {pillars['viral']}/20 | A11y {pillars['a11y']}/15"
    )
    print(f"Findings: {p0_count} P0 blockers | {p1_count} P1 upgrades | {p2_count} P2 polish ({len(pages)} pages audited)")

    if args.compare:
        prev_path = Path(args.compare)
        if prev_path.exists():
            prev = json.loads(prev_path.read_text(encoding="utf-8"))
            delta = total_score - prev.get("total_score", 0)
            sign = "+" if delta >= 0 else ""
            print(f"Delta vs baseline ({prev_path.name}): {sign}{delta} pts (P0: {prev['counts']['P0']} -> {p0_count}, P1: {prev['counts']['P1']} -> {p1_count})")

    print("\n--- GLOBAL & CROSS-PAGE FINDINGS ---")
    if not global_findings:
        print("  None")
    for f in global_findings:
        print(f"  [{f.severity}] ({f.pillar.upper()}) {f.route} — {f.code}")
        print(f"       {f.file}:{f.line} | {f.message}")
        if f.snippet:
            print(f"       > {f.snippet}")

    print("\n--- FLAGGED PAGES (Sorted Lowest Score First) ---")
    flagged_pages = sorted([p for p in pages if p.findings], key=lambda x: x.score)
    if not flagged_pages:
        print("  All audited pages passed with zero findings!")
    for p in flagged_pages:
        print(f"\n  {p.route}  (Score: {p.score}/100 | active={p.active_nav})  [{p.file}]")
        for f in p.findings:
            print(f"    [{f.severity}] ({f.pillar.upper()}) L{f.line} {f.code}: {f.message}")
            if f.snippet:
                print(f"         > {f.snippet}")

    clean_pages = [p.route for p in pages if not p.findings]
    if clean_pages:
        print(f"\n--- CLEAN PAGES ({len(clean_pages)}) ---")
        print("  " + ", ".join(clean_pages))

    if args.json_out:
        Path(args.json_out).write_text(json.dumps(report, indent=2), encoding="utf-8")
    if args.save_baseline:
        Path(args.save_baseline).write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"\nSaved baseline snapshot to {args.save_baseline}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
