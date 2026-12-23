import { LearningSession } from './components/learning-session';
import type { Metadata, Viewport } from "next";
import { CloudProgressSync } from "@/app/components/cloud-progress-sync";
import { SiteFooter } from '@/app/components/site-footer';
import { OfflineSupport } from '@/app/components/offline-support';
import { RumMonitoring } from '@/app/components/rum-monitoring';
import { ResponsiveAudit } from '@/app/components/responsive-audit';
import "./globals.css";
import "./illustrated-ui.css";
import './learning.css';
import './recall-decks.css';
import './home-sections.css';
import './grammar-learning.css';
import './grammar-guide.css';
import './launch-readiness.css';
import './discovery.css';
import './site-menu.css';
import './account/account-simple.css';
import './vocabulary/word-list.css';
import './platform-colours.css';
import './exams/exams.css';
import './video-course/video-course.css';
import './stories/podcast-companion.css';
import './responsive.css';
import './typography.css';
import './home.css';
import { SITE_ORIGIN, SITE_DESCRIPTION } from './lib/seo';
import { isStaging } from './lib/staging-safety.mjs';
import analytics from '@/deploy/cloudflare/analytics-public.json';
import securityHeaders from '@/deploy/security-headers.json';
import { PUBLIC_ANALYTICS_PATH } from './lib/rum-privacy';

const analyticsStopPolicy = securityHeaders['Content-Security-Policy'].split(';').find(value => value.trim().startsWith('connect-src '))?.replace(' https://cloudflareinsights.com/cdn-cgi/rum', '').trim();

export const metadata: Metadata = {
  // Keep icon URLs relative in local dev so the dev CSP img-src 'self' allows them.
  ...(process.env.NODE_ENV === 'development' ? {} : { metadataBase: new URL(SITE_ORIGIN) }),
  applicationName: 'LeseLaut',
  appleWebApp: { capable: true, title: 'LeseLaut', statusBarStyle: 'default' },
  title: 'Learn German with Stories, Audio & Practice | LeseLaut',
  description: SITE_DESCRIPTION,
  ...(isStaging() ? { robots: { index: false, follow: false } } : {}),
  icons: {
    icon: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/favicon.svg', type: 'image/svg+xml' }],
    shortcut: "/favicon.svg",
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffdf9" },
    { media: "(prefers-color-scheme: dark)", color: "#141b1a" },
  ],
};

const themeScript = `(() => {
  try {
    const saved = localStorage.getItem("leselaut:theme");
    const theme = saved === "light" || saved === "dark"
      ? saved
      : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  } catch {}
})();`;

// Chrome can announce the install option before React starts, so keep the event for the menu.
const installScript = `addEventListener("beforeinstallprompt", event => { event.preventDefault(); window.leselautInstall = event; dispatchEvent(new Event("leselaut:install-change")); });
addEventListener("appinstalled", () => { window.leselautInstall = undefined; dispatchEvent(new Event("leselaut:install-change")); });`;

const speculationRules = JSON.stringify({
  prefetch: [
    {
      source: 'document',
      where: {
        and: [
          { href_matches: '/*' },
          { not: { href_matches: '/api/*' } },
          { not: { href_matches: '/account*' } },
          { not: { href_matches: '/auth/*' } },
          { not: { href_matches: '/admin/*' } },
          { not: { href_matches: '/active-learning*' } },
          { not: { selector_matches: '[rel~=nofollow]' } },
        ],
      },
      eagerness: 'moderate',
    },
  ],
});

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="text/markdown" href="/llms.txt" />
        <link rel="ai-catalog" href="/.well-known/ai-catalog.json" />
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: speculationRules }} />
        <link rel="preload" as="font" type="font/woff2" href="/fonts/noto-sans.woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: installScript }} />
        <script suppressHydrationWarning id="leselaut-analytics-boundary" src="/analytics-boundary.js" data-analytics-hosts={analytics.enabled && !isStaging() ? analytics.hosts.join(',') : ''} data-analytics-public-pattern={PUBLIC_ANALYTICS_PATH.source} data-analytics-stop-policy={analyticsStopPolicy} />
      </head>
      <body>
        {isStaging() && <aside role="status" style={{ padding: '12px 20px', background: '#fff2c7', color: '#322800', textAlign: 'center' }}>
          Test site — use a separate test account. Your main account is at <a href="https://leselaut.com" style={{ textDecoration: 'underline' }}>leselaut.com</a>.
        </aside>}
        <LearningSession /><CloudProgressSync /><OfflineSupport />{children}<SiteFooter><RumMonitoring /></SiteFooter>
        {process.env.NODE_ENV !== 'production' && process.env.LESELAUT_LAYOUT_AUDIT === '1' && <ResponsiveAudit />}
      </body>
    </html>
  );
}
