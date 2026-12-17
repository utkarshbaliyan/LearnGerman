'use client';
import { type ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { authenticatedFetch } from '@/app/lib/authenticated-fetch';

type Minute = { minute: number; requests: number; pages: number; visitors: number; bots?: number; errors: number };
type SectionSummary = { section: string; views: number; share: number };
type TopPage = { path: string; views: number; section?: string; share?: number };
type RecentRequest = {
  at: number; method: string; path: string; status: number; ms: number;
  bot: boolean; probe?: boolean; rsc?: boolean; real?: boolean; section?: string | null;
};
type Insights = {
  today: number; week: number; month: number; fresh: number; guests: number; members: number;
  seconds: number; stories: number; practice: number; signups: number; sources: Record<string, number>;
  retention: { day: number; eligible: number; returned: number }[];
};
type Snapshot = {
  insights?: Insights;
  available: true; generatedAt: number; since: number; windowMinutes?: number;
  browserLast5?: number;
  activeVisitors: { last1: number; last5: number; last30: number; last60?: number };
  last5: { requests: number; pages: number; api: number; bots: number; probes?: number; errors5xx: number; errors4xx: number; slow: number };
  lastHour: { requests: number; pages: number; bots?: number; probes?: number; errors4xx?: number; errors5xx: number; avgMs: number };
  series: Minute[];
  daily?: DailySummary | null;
  sections?: SectionSummary[];
  topPages: TopPage[];
  recent: RecentRequest[];
};
type DayMetrics = { browsers: number; syncing: number; sources: Record<string, number> };
type Day = { metrics?: DayMetrics | null; day: string; visitors: number; pageviews: number; requests: number; errors4xx?: number; errors5xx: number; bots: number };
type DailySummary = { days: number; today?: string | null; from?: string | null; to?: string | null; series: Day[] };
type History = {
  insights?: Insights;
  days: number; from: string; to: string; series: Day[];
  totals: {
    visitorDays: number; pageviews: number; cleanPageviews?: number; requests: number;
    errors4xx?: number; errors5xx: number; bots: number; activeDays: number;
    averageDailyVisitors: number; peakDay: { day: string; visitors: number } | null;
  };
  sections?: SectionSummary[];
  topPages: TopPage[];
};
type Range = 'live' | '7d' | '30d' | '90d';
type State = { kind: 'loading' } | { kind: 'signin' } | { kind: 'denied' } | { kind: 'unavailable' } | { kind: 'error' } | { kind: 'ok'; data: Snapshot } | { kind: 'history'; data: History };
const RANGES: { value: Range; label: string }[] = [{ value: 'live', label: 'Live' }, { value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }, { value: '90d', label: '90 days' }];

const REFRESH_MS = 10_000, HISTORY_REFRESH_MS = 60_000;
const dayLabel = (day: string, long = false, withYear = false) => new Date(`${day}T00:00:00Z`).toLocaleDateString([], {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  ...(long ? { weekday: 'short' } : {}),
  ...(withYear ? { year: 'numeric' } : {}),
});
const time = (value: number) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const shortTime = (value: number) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const count = (value: number) => value.toLocaleString('en');

function RangeTabs({ range, onChange }: { range: Range; onChange: (next: Range) => void }) {
  return (
    <div className="live-traffic-ranges" role="group" aria-label="Time range">
      {RANGES.map(option => (
        <button key={option.value} type="button" aria-pressed={range === option.value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function MethodCards() {
  return (
    <section className="live-traffic-method" aria-label="How users are counted">
      <article className="live-traffic-method-card">
        <span className="live-traffic-kicker">Server estimate</span>
        <h2>Unique browsers</h2>
        <p>Real page views from non-bot visitors, deduplicated per day with an anonymous browser token that expires at IST midnight (network hash fallback). Includes guests and signed-in learners. Network or cookie changes can still split or merge browsers.</p>
      </article>
      <article className="live-traffic-method-card live-traffic-method-card--account">
        <span className="live-traffic-kicker">Account-based</span>
        <h2>Signed-in learners</h2>
        <p>Distinct signed-in accounts that synced or saved progress that day, counted with a separate daily hash. Exact for this action; guests and visitors who never sync are not included.</p>
      </article>
      <article className="live-traffic-method-card live-traffic-method-card--sample">
        <span className="live-traffic-kicker">Consent sample</span>
        <h2>Opted-in browsers</h2>
        <p>Only visitors who explicitly allowed learning analytics in Privacy. This is a small sample, never total traffic. A zero here usually means nobody opted in yet, not that nobody visited.</p>
      </article>
    </section>
  );
}

function DailyTotalsPanel({
  title,
  series,
  today,
  initialLimit = 14,
  onSelectRange,
}: {
  title: string;
  series: Day[];
  today?: string;
  initialLimit?: number;
  onSelectRange?: (next: Range) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const ordered = [...series].reverse();
  const spansMultipleYears = series.length > 1 && series[0].day.slice(0, 4) !== series[series.length - 1].day.slice(0, 4);
  const todayRow = today ? series.find(row => row.day === today) : undefined;
  const completedDays = today ? ordered.filter(row => row.day !== today) : ordered;
  const yesterdayRow = completedDays[0];
  const peakCompleted = completedDays.reduce<Day | null>((best, row) => (row.visitors > (best?.visitors ?? 0) ? row : best), null);
  const maxVisitors = Math.max(1, ...ordered.map(row => row.visitors));
  const visible = expanded ? ordered : ordered.slice(0, initialLimit);
  const canExpand = ordered.length > initialLimit;

  return (
    <section className="live-traffic-panel" aria-labelledby="traffic-daily-totals-title">
      <div className="live-traffic-panel-head">
        <div>
          <span className="live-traffic-kicker">Daily totals · IST</span>
          <h2 id="traffic-daily-totals-title">{title}</h2>
        </div>
        <div className="live-traffic-daily-actions">
          {onSelectRange && (
            <>
              <button type="button" className="live-traffic-clear" onClick={() => onSelectRange('30d')}>
                30 days
              </button>
              <button type="button" className="live-traffic-clear" onClick={() => onSelectRange('90d')}>
                90 days
              </button>
            </>
          )}
          {canExpand && (
            <button type="button" className="live-traffic-clear" onClick={() => setExpanded(value => !value)}>
              {expanded ? `Show last ${initialLimit} days` : `Show all ${ordered.length} days`}
            </button>
          )}
        </div>
      </div>

      {ordered.length ? (
        <>
          {(todayRow || yesterdayRow || peakCompleted) && (
            <div className="live-traffic-daily-cards">
              {todayRow && (
                <div className="live-traffic-daily-card">
                  <span>Today so far</span>
                  <strong>{count(todayRow.visitors)}</strong>
                  <small>unique browsers · {count(todayRow.pageviews)} page views · {todayRow.metrics?.syncing ?? 0} signed-in learners</small>
                </div>
              )}
              {yesterdayRow && (
                <div className="live-traffic-daily-card">
                  <span>Yesterday · full day</span>
                  <strong>{count(yesterdayRow.visitors)}</strong>
                  <small>unique browsers · {count(yesterdayRow.pageviews)} page views · {yesterdayRow.metrics?.syncing ?? 0} signed-in learners</small>
                </div>
              )}
              {peakCompleted && peakCompleted.visitors > 0 && (
                <div className="live-traffic-daily-card">
                  <span>Peak completed day</span>
                  <strong>{count(peakCompleted.visitors)}</strong>
                  <small>{dayLabel(peakCompleted.day, true, spansMultipleYears)} · unique browsers</small>
                </div>
              )}
            </div>
          )}

          <div className="live-traffic-table-wrap">
            <table className="live-traffic-daily-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Unique browsers (est.)</th>
                  <th>Signed-in learners</th>
                  <th>Page views</th>
                  <th>Bots filtered</th>
                  <th>5xx</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(row => {
                  const isToday = Boolean(today && row.day === today);
                  const isPeak = Boolean(!isToday && peakCompleted && row.day === peakCompleted.day && row.visitors > 0);
                  const isEmpty = !row.metrics?.syncing && row.visitors === 0 && row.pageviews === 0;
                  return (
                    <tr
                      key={row.day}
                      data-today={isToday || undefined}
                      data-empty={isEmpty || undefined}
                      data-error={row.errors5xx > 0 || undefined}
                    >
                      <td>
                        <span>{dayLabel(row.day, true, spansMultipleYears)}</span>
                        {isToday && <small className="live-traffic-pill live-traffic-pill--live">Today · live</small>}
                        {isPeak && <small className="live-traffic-pill">Peak</small>}
                      </td>
                      <td>
                        <div className="live-traffic-day-users">
                          <strong>{count(row.visitors)}</strong>
                          <span className="live-traffic-meter live-traffic-meter--thin" aria-hidden="true">
                            <i style={{ width: `${row.visitors ? Math.max(3, (row.visitors / maxVisitors) * 100) : 0}%` }} />
                          </span>
                        </div>
                      </td>
                      <td>{row.metrics?.syncing ?? '—'}</td>
                      <td>{count(row.pageviews)}</td>
                      <td>{count(row.bots)}</td>
                      <td>{row.errors5xx > 0 ? count(row.errors5xx) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="live-traffic-note">
            Each day closes at midnight India time (IST). A dash means no measurement. Signed-in learners count once after syncing or saving progress. Unique browsers and signed-in learners overlap and are per-day counts—do not add them together across days.
          </p>
        </>
      ) : (
        <p className="live-traffic-note">No daily totals recorded yet.</p>
      )}
    </section>
  );
}

function SectionsPanel({
  title,
  sections,
  selected,
  onSelect,
  emptyMessage,
}: {
  title: string;
  sections: SectionSummary[];
  selected: string;
  onSelect: (section: string) => void;
  emptyMessage: string;
}) {
  const maxViews = Math.max(1, ...sections.map(item => item.views));
  return (
    <section className="live-traffic-panel" aria-labelledby="traffic-sections-title">
      <div className="live-traffic-panel-head">
        <div>
          <span className="live-traffic-kicker">Content mix</span>
          <h2 id="traffic-sections-title">{title}</h2>
        </div>
        {selected !== 'All' && (
          <button type="button" className="live-traffic-clear" onClick={() => onSelect('All')}>
            Show all sections
          </button>
        )}
      </div>
      {sections.length ? (
        <ul className="live-traffic-sections">
          {sections.map(item => {
            const active = selected === item.section;
            return (
              <li key={item.section}>
                <button
                  type="button"
                  className="live-traffic-section-row"
                  aria-pressed={active}
                  onClick={() => onSelect(active ? 'All' : item.section)}
                >
                  <div className="live-traffic-section-label">
                    <strong>{item.section}</strong>
                    <span>{count(item.views)} <small>({item.share}%)</small></span>
                  </div>
                  <div className="live-traffic-meter" aria-hidden="true">
                    <i style={{ width: `${Math.max(2, (item.views / maxViews) * 100)}%` }} />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="live-traffic-note">{emptyMessage}</p>
      )}
    </section>
  );
}

function TopPagesPanel({
  title,
  pages,
  sections,
  selectedSection,
  onSelectSection,
  emptyMessage,
}: {
  title: string;
  pages: TopPage[];
  sections: SectionSummary[];
  selectedSection: string;
  onSelectSection: (section: string) => void;
  emptyMessage: string;
}) {
  const filtered = selectedSection === 'All'
    ? pages
    : pages.filter(page => page.section === selectedSection);
  const maxViews = Math.max(1, ...filtered.map(page => page.views));
  const sectionChoices = ['All', ...sections.map(item => item.section)];

  return (
    <section className="live-traffic-panel" aria-labelledby="traffic-top-pages-title">
      <div className="live-traffic-panel-head">
        <div>
          <span className="live-traffic-kicker">Most requested</span>
          <h2 id="traffic-top-pages-title">{title}</h2>
        </div>
        {selectedSection !== 'All' && <span className="live-traffic-badge">{selectedSection}</span>}
      </div>
      {sections.length > 1 && (
        <div className="live-traffic-chips" role="group" aria-label="Filter top pages by section">
          {sectionChoices.map(choice => (
            <button
              key={choice}
              type="button"
              aria-pressed={selectedSection === choice}
              onClick={() => onSelectSection(choice)}
            >
              {choice}
            </button>
          ))}
        </div>
      )}
      {filtered.length ? (
        <ol className="live-traffic-top">
          {filtered.slice(0, 20).map(page => (
            <li key={page.path}>
              <div className="live-traffic-page-row">
                <a href={page.path}>{page.path}</a>
                {page.section && selectedSection === 'All' && (
                  <span className="live-traffic-tag">{page.section}</span>
                )}
                <span className="live-traffic-count">
                  {count(page.views)}
                  {typeof page.share === 'number' && <small> {page.share}%</small>}
                </span>
              </div>
              <div className="live-traffic-meter live-traffic-meter--thin" aria-hidden="true">
                <i style={{ width: `${Math.max(2, (page.views / maxViews) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="live-traffic-note">
          {selectedSection === 'All' ? emptyMessage : `No recorded pages in ${selectedSection} for this period.`}
        </p>
      )}
    </section>
  );
}

function ScopeDetails() {
  return (
    <details className="live-traffic-scope">
      <summary>What is counted, filtered and excluded</summary>
      <div className="live-traffic-scope-body">
        <p>
          Bots, exploit probes (such as <code>/wp-admin/*</code> and <code>*.php</code>), 4xx/5xx responses, prefetches and owner <code>/admin</code> checks are excluded from filtered page and visitor counts. Visitors are counted only after a real page view; background API syncs never create visitors.
        </p>
        <p>
          Unique browsers use a short-lived anonymous browser token that expires at IST midnight, falling back to a rotating hash of network address and browser signature when cookies are unavailable. Signed-in learners use a separate daily hash of the account ID. No raw IP addresses, account IDs, query strings or cookie values are stored, and older daily hashes are deleted after yesterday.
        </p>
        <p>
          Static files served from CloudFront cache are not counted. Earlier days before the latest filter update may still contain legacy auto-prefetch rows in their historical totals.
        </p>
      </div>
    </details>
  );
}

function DashboardHero({
  title,
  subtitle,
  kicker = 'Owner dashboard · private',
  actions,
}: {
  title: string;
  subtitle: ReactNode;
  kicker?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="live-traffic-hero">
      <div className="live-traffic-hero-copy">
        <span className="live-traffic-kicker">{kicker}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {actions && <div className="live-traffic-hero-actions">{actions}</div>}
    </header>
  );
}

export function LiveTraffic() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [paused, setPaused] = useState(false);
  const [range, setRange] = useState<Range>('live');
  const [selectedSection, setSelectedSection] = useState('All');
  const [showAllTraffic, setShowAllTraffic] = useState(false);

  function selectRange(next: Range) {
    if (next === range) return;
    setRange(next);
    setSelectedSection('All');
    setState(previous => previous.kind === 'ok' || previous.kind === 'history' ? { kind: 'loading' } : previous);
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await authenticatedFetch(range === 'live' ? '/api/admin/live' : `/api/admin/live?range=${range}`, { cache: 'no-store' });
        if (cancelled) return;
        if (response.status === 401) return setState({ kind: 'signin' });
        if (response.status === 404) return setState({ kind: 'denied' });
        if (!response.ok) return setState(previous => previous.kind === 'ok' ? previous : { kind: 'error' });
        const data = await response.json() as Snapshot | { available: true; history: History } | { available: false };
        if (cancelled) return;
        if (!data.available) setState({ kind: 'unavailable' });
        else if ('history' in data) setState({ kind: 'history', data: data.history });
        else setState({ kind: 'ok', data });
      } catch { if (!cancelled) setState(previous => previous.kind === 'ok' ? previous : { kind: 'error' }); }
    }
    load();
    if (paused) return () => { cancelled = true; };
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load(); }, range === 'live' ? REFRESH_MS : HISTORY_REFRESH_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, [paused, range]);

  const filter = <RangeTabs range={range} onChange={selectRange} />;

  if (state.kind === 'history') {
    return (
      <HistoryView
        data={state.data}
        filter={filter}
        selectedSection={selectedSection}
        onSelectSection={setSelectedSection}
      />
    );
  }

  if (state.kind !== 'ok') {
    const message = {
      loading: 'Loading live traffic…',
      signin: <>Sign in with the owner account to see live traffic. <Link href="/account">Go to account</Link></>,
      denied: 'This page is not available for this account.',
      unavailable: range === 'live' ? 'Live traffic is only recorded on the production server.' : 'Traffic history is only recorded on the production server.',
      error: 'Live traffic could not be loaded. It will retry automatically.',
    }[state.kind];
    return (
      <article className="live-traffic">
        <DashboardHero title="Live traffic" subtitle={message} />
        {(state.kind === 'loading' || state.kind === 'unavailable') && filter}
      </article>
    );
  }

  const { data } = state;
  const sections = data.sections ?? [];
  const peakActivity = Math.max(1, ...data.series.map(minute => Math.max(minute.pages, minute.visitors)));
  const botsHour = data.lastHour.bots ?? data.last5.bots;
  const probesHour = data.lastHour.probes ?? 0;
  const recentRows = showAllTraffic
    ? data.recent
    : data.recent.filter(row => row.real ?? (!row.bot && !row.probe && row.status >= 200 && row.status < 300));
  const firstMinute = data.series[0]?.minute;
  const lastMinute = data.series[data.series.length - 1]?.minute;
  const windowLabel = data.windowMinutes === 60 ? 'last hour' : `last ${data.windowMinutes ?? 60} min`;
  const todayKey = data.daily?.today ?? data.daily?.to ?? undefined;
  const todayRow = (todayKey ? data.daily?.series.find(row => row.day === todayKey) : undefined) ?? data.daily?.series.at(-1);
  const signedInToday = todayRow?.metrics?.syncing;

  return (
    <article className="live-traffic" aria-labelledby="live-traffic-title">
      <DashboardHero
        title="Live traffic"
        subtitle={`Updated ${time(data.generatedAt)} · counting since ${new Date(data.since).toLocaleString()} (resets on deploy)`}
        actions={(
          <button type="button" className="live-traffic-toggle" onClick={() => setPaused(value => !value)}>
            {paused ? 'Resume updates' : 'Pause updates'}
          </button>
        )}
      />
      {filter}
      <MethodCards />

      <section className="live-traffic-kpis" aria-label="Reliable traffic overview">
        <div className="live-traffic-kpi" data-emphasis="true">
          <span className="live-traffic-kpi-label">Unique browsers · last 5 min</span>
          <strong>{count(data.activeVisitors.last5)}</strong>
          <span className="live-traffic-kpi-detail">server estimate · {count(data.activeVisitors.last1)} in 1 min · {count(data.activeVisitors.last30)} in 30 min{typeof data.activeVisitors.last60 === 'number' ? ` · ${count(data.activeVisitors.last60)} in 1 hr` : ''}</span>
        </div>
        <div className="live-traffic-kpi">
          <span className="live-traffic-kpi-label">Page views · last hour</span>
          <strong>{count(data.lastHour.pages)}</strong>
          <span className="live-traffic-kpi-detail">{count(data.last5.pages)} in last 5 min · avg response {data.lastHour.avgMs} ms</span>
        </div>
        <div className="live-traffic-kpi">
          <span className="live-traffic-kpi-label">Signed-in learners · today</span>
          <strong>{signedInToday ?? '—'}</strong>
          <span className="live-traffic-kpi-detail">accounts syncing or saving progress (IST day)</span>
        </div>
        <div className="live-traffic-kpi" data-alert={data.lastHour.errors5xx > 0 || undefined}>
          <span className="live-traffic-kpi-label">Server errors · last hour</span>
          <strong>{count(data.lastHour.errors5xx)}</strong>
          <span className="live-traffic-kpi-detail">{count(data.last5.errors5xx)} in 5 min · {count(data.last5.errors4xx)} 4xx (5 min)</span>
        </div>
      </section>

      <section className="live-traffic-mini-stats" aria-label="Additional live signals">
        <span>Landing browsers (5 min) <strong>{data.browserLast5 ?? '—'}</strong></span>
        <span>Bots &amp; probes filtered (1 hr) <strong>{count(botsHour)}</strong>{probesHour > 0 ? ` · ${count(probesHour)} probes` : ''}</span>
        <span>Slow &gt;1 s (5 min) <strong>{count(data.last5.slow)}</strong></span>
        <span>Total requests (1 hr) <strong>{count(data.lastHour.requests)}</strong></span>
      </section>

      <section className="live-traffic-panel" aria-labelledby="live-traffic-chart">
        <div className="live-traffic-panel-head">
          <div>
            <span className="live-traffic-kicker">Last 60 minutes</span>
            <h2 id="live-traffic-chart">Page views and unique browsers per minute</h2>
          </div>
          <div className="live-traffic-legend" aria-hidden="true">
            <span><i className="live-traffic-key live-traffic-key--visitors" /> unique browsers</span>
            <span><i className="live-traffic-key live-traffic-key--views" /> page views</span>
          </div>
        </div>
        <div className="live-traffic-chart" role="img" aria-label={`Filtered page views and unique browsers per minute over the last hour, peak ${peakActivity}`}>
          {data.series.map(minute => (
            <span
              key={minute.minute}
              title={`${time(minute.minute)}: ${minute.visitors} unique browsers, ${minute.pages} page views (${minute.requests} total req${minute.bots ? `, ${minute.bots} bots` : ''}${minute.errors ? `, ${minute.errors} errors` : ''})`}
            >
              <i className="live-traffic-bar live-traffic-bar--views" style={{ height: `${minute.pages ? Math.max(4, (minute.pages / peakActivity) * 100) : 0}%` }} />
              <i className="live-traffic-bar live-traffic-bar--visitors" style={{ height: `${minute.visitors ? Math.max(4, (minute.visitors / peakActivity) * 100) : 0}%` }} data-error={minute.errors > 0 || undefined} />
            </span>
          ))}
        </div>
        {firstMinute && lastMinute && (
          <div className="live-traffic-axis" aria-hidden="true">
            <span>{shortTime(firstMinute)}</span>
            <span>{shortTime(lastMinute)}</span>
          </div>
        )}
        <p className="live-traffic-note">Hover a bar for that minute’s numbers. Peak {count(peakActivity)} in the selected window.</p>
      </section>

      {data.daily?.series?.length ? (
        <DailyTotalsPanel
          title={`Daily traffic (last ${data.daily.days} days)`}
          series={data.daily.series}
          today={data.daily.today ?? data.daily.to ?? undefined}
          initialLimit={14}
          onSelectRange={selectRange}
        />
      ) : null}

      <div className="live-traffic-columns">
        <SectionsPanel
          title={`Most-used sections (${windowLabel})`}
          sections={sections}
          selected={selectedSection}
          onSelect={setSelectedSection}
          emptyMessage="No filtered page views in the last hour yet."
        />
        <TopPagesPanel
          title={`Most-requested pages (${windowLabel})`}
          pages={data.topPages}
          sections={sections}
          selectedSection={selectedSection}
          onSelectSection={setSelectedSection}
          emptyMessage="No filtered page views in the last hour yet."
        />
      </div>

      <section className="live-traffic-panel" aria-labelledby="live-traffic-recent">
        <div className="live-traffic-panel-head">
          <div>
            <span className="live-traffic-kicker">Request log</span>
            <h2 id="live-traffic-recent">Latest requests</h2>
          </div>
          <div className="live-traffic-segmented" role="group" aria-label="Request filter">
            <button type="button" aria-pressed={!showAllTraffic} onClick={() => setShowAllTraffic(false)}>
              Filtered requests
            </button>
            <button type="button" aria-pressed={showAllTraffic} onClick={() => setShowAllTraffic(true)}>
              All traffic ({data.recent.length})
            </button>
          </div>
        </div>
        {recentRows.length ? (
          <div className="live-traffic-table-wrap">
            <table className="live-traffic-table">
              <thead><tr><th>Time</th><th>Request</th><th>Section</th><th>Status</th><th>ms</th></tr></thead>
              <tbody>
                {recentRows.slice(0, 30).map((request, index) => (
                  <tr key={`${request.at}-${index}`} data-bot={(request.bot || request.probe) || undefined} data-error={request.status >= 500 || undefined}>
                    <td>{time(request.at)}</td>
                    <td>
                      <code>{request.method} {request.path}</code>
                      {request.rsc && !request.bot && <small className="live-traffic-pill">in-app</small>}
                      {request.probe && <small className="live-traffic-pill live-traffic-pill--warn">probe</small>}
                      {request.bot && !request.probe && <small className="live-traffic-pill">bot</small>}
                    </td>
                    <td>{request.section ? <span className="live-traffic-tag">{request.section}</span> : '—'}</td>
                    <td>{request.status}</td>
                    <td>{request.ms}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="live-traffic-note">
            {showAllTraffic ? 'No requests yet.' : 'No filtered server requests yet. Switch to "All traffic" to see bots, probes and 4xx hits.'}
          </p>
        )}
      </section>

      {data.insights && <LearningInsights report={data.insights} />}
      <ScopeDetails />
    </article>
  );
}

function HistoryView({
  data,
  filter,
  selectedSection,
  onSelectSection,
}: {
  data: History;
  filter: ReactNode;
  selectedSection: string;
  onSelectSection: (section: string) => void;
}) {
  const peak = Math.max(1, ...data.series.map(day => Math.max(day.visitors, day.pageviews)));
  const { totals } = data;
  const sections = data.sections ?? [];
  const realPageViews = totals.cleanPageviews ?? totals.pageviews;
  const measuredDays = data.series.filter(day => day.metrics);
  const syncingCounts = measuredDays.map(day => day.metrics?.syncing ?? 0);
  const averageSyncing = measuredDays.length
    ? Math.round((syncingCounts.reduce((sum, value) => sum + value, 0) / measuredDays.length) * 10) / 10
    : null;
  const peakSyncing = syncingCounts.length ? Math.max(...syncingCounts) : null;

  return (
    <article className="live-traffic" aria-labelledby="traffic-history-title">
      <DashboardHero
        title="Traffic history"
        kicker={`Traffic · last ${data.days} days`}
        subtitle={`${dayLabel(data.from)} – ${dayLabel(data.to)} (India time) · updates every minute`}
      />
      {filter}
      <MethodCards />

      <section className="live-traffic-kpis live-traffic-kpis--history" aria-label="Totals for this period">
        <div className="live-traffic-kpi" data-emphasis="true">
          <span className="live-traffic-kpi-label">Avg unique browsers / day</span>
          <strong>{totals.averageDailyVisitors}</strong>
          <span className="live-traffic-kpi-detail">{totals.activeDays}/{data.days} active days · server estimate</span>
        </div>
        <div className="live-traffic-kpi">
          <span className="live-traffic-kpi-label">Busiest day</span>
          <strong>{count(totals.peakDay ? totals.peakDay.visitors : 0)}</strong>
          <span className="live-traffic-kpi-detail">{totals.peakDay ? `${dayLabel(totals.peakDay.day)} · unique browsers` : 'no traffic recorded yet'}</span>
        </div>
        <div className="live-traffic-kpi">
          <span className="live-traffic-kpi-label">Avg signed-in learners / day</span>
          <strong>{averageSyncing ?? '—'}</strong>
          <span className="live-traffic-kpi-detail">{measuredDays.length ? `${measuredDays.length} measured days · peak ${peakSyncing} in a day` : 'no measured days yet'}</span>
        </div>
        <div className="live-traffic-kpi">
          <span className="live-traffic-kpi-label">Filtered page views</span>
          <strong>{count(realPageViews)}</strong>
          <span className="live-traffic-kpi-detail">real page views · clean paths</span>
        </div>
        <div className="live-traffic-kpi">
          <span className="live-traffic-kpi-label">Bots &amp; probes filtered</span>
          <strong>{count(totals.bots)}</strong>
          <span className="live-traffic-kpi-detail">excluded from page and browser counts</span>
        </div>
        <div className="live-traffic-kpi" data-alert={totals.errors5xx > 0 || undefined}>
          <span className="live-traffic-kpi-label">Server errors (5xx)</span>
          <strong>{count(totals.errors5xx)}</strong>
          <span className="live-traffic-kpi-detail">{count(totals.errors4xx ?? 0)} 4xx responses</span>
        </div>
      </section>

      <section className="live-traffic-panel" aria-labelledby="traffic-history-chart">
        <div className="live-traffic-panel-head">
          <div>
            <span className="live-traffic-kicker">Daily trend</span>
            <h2 id="traffic-history-chart">Unique browsers and page views per day</h2>
          </div>
          <div className="live-traffic-legend" aria-hidden="true">
            <span><i className="live-traffic-key live-traffic-key--visitors" /> unique browsers</span>
            <span><i className="live-traffic-key live-traffic-key--views" /> page views</span>
          </div>
        </div>
        <div className="live-traffic-chart live-traffic-chart--daily" role="img" aria-label={`Daily unique browsers and page views over the last ${data.days} days`}>
          {data.series.map(day => (
            <span key={day.day} title={`${dayLabel(day.day, true)}: ${day.visitors} unique browsers, ${day.pageviews} page views, ${day.metrics?.syncing ?? '—'} signed-in learners, ${day.bots} bots${day.errors5xx ? `, ${day.errors5xx} server errors` : ''}`}>
              <i className="live-traffic-bar live-traffic-bar--views" style={{ height: `${day.pageviews ? Math.max(3, (day.pageviews / peak) * 100) : 0}%` }} />
              <i className="live-traffic-bar live-traffic-bar--visitors" style={{ height: `${day.visitors ? Math.max(3, (day.visitors / peak) * 100) : 0}%` }} data-error={day.errors5xx > 0 || undefined} />
            </span>
          ))}
        </div>
        <div className="live-traffic-axis" aria-hidden="true"><span>{dayLabel(data.from)}</span><span>{dayLabel(data.to)}</span></div>
        <p className="live-traffic-note">Hover a bar for that day’s numbers.</p>
      </section>

      <DailyTotalsPanel
        key={`${data.days}-${data.to}`}
        title={`Daily traffic (last ${data.days} days)`}
        series={data.series}
        today={data.to}
        initialLimit={14}
      />

      <div className="live-traffic-columns">
        <SectionsPanel
          title="Most-used sections"
          sections={sections}
          selected={selectedSection}
          onSelect={onSelectSection}
          emptyMessage="No page views recorded in this period yet."
        />
        <TopPagesPanel
          title="Most-requested pages"
          pages={data.topPages}
          sections={sections}
          selectedSection={selectedSection}
          onSelectSection={onSelectSection}
          emptyMessage="No page views recorded in this period yet."
        />
      </div>

      {data.insights && <LearningInsights report={data.insights} />}
      <ScopeDetails />
    </article>
  );
}

export function LearningInsights({ report }: { report: Insights }) {
  const sources = Object.entries(report.sources).sort((a, b) => b[1] - a[1]);
  const acquired = sources.reduce((sum, [, value]) => sum + value, 0);
  const rate = (value: number, total: number) => total
    ? `${(100 * value / total).toFixed(1)}% (${count(value)} of ${count(total)})`
    : '—';
  const noOptIns = report.today === 0 && report.week === 0 && report.month === 0;
  return (
    <section className="live-traffic-panel live-traffic-optin" aria-labelledby="learning-insights">
      <div className="live-traffic-panel-head">
        <div>
          <span className="live-traffic-kicker">Consent sample · not total traffic</span>
          <h2 id="learning-insights">Opted-in browsers</h2>
        </div>
        <span className="live-traffic-badge">Optional analytics</span>
      </div>
      <p className="live-traffic-note">Each opted-in browser counts once per period, including today (IST). One person may use several browsers or clear their data. Keep these counts separate from the server estimates and signed-in learner totals above.</p>
      {noOptIns && (
        <p className="live-traffic-callout" role="status">
          <strong>0 opted-in browsers is expected when nobody has allowed learning analytics.</strong> This is not a traffic count: use unique browsers for overall reach and signed-in learners for known accounts. Visitors can opt in from Privacy → Analytics preferences.
        </p>
      )}
      <div className="live-traffic-stats live-traffic-stats--compact">
        <div data-emphasis="true"><strong>{count(report.today)}</strong><span>today</span></div>
        <div><strong>{count(report.week)}</strong><span>last 7 days</span></div>
        <div><strong>{count(report.month)}</strong><span>last 30 days</span></div>
      </div>
      <p className="live-traffic-note">Today · {count(report.fresh)} new · {count(report.today - report.fresh)} returning · {count(report.guests)} guest only · {count(report.members)} signed in at least once</p>
      <p className="live-traffic-note">{Math.floor(report.seconds / 60)}m {report.seconds % 60}s estimated active learning today · {count(report.stories)} {report.stories === 1 ? 'story completion' : 'story completions'} · {count(report.practice)} vocabulary attempts and flashcard ratings</p>
      <div className="live-traffic-columns">
        <div className="live-traffic-subpanel">
          <h3>First visits · last 30 days</h3>
          {sources.length
            ? <div className="live-traffic-chips live-traffic-chips--static">{sources.map(([name, value]) => <span key={name}>{name} <strong>{count(value)}</strong></span>)}</div>
            : <p className="live-traffic-note">No first visits yet.</p>}
          <p>Estimated signup rate · {rate(report.signups, acquired)}</p>
          <p className="live-traffic-note">Source is recorded at opt-in. We count new accounts observed on public pages after opt-in, once per browser.</p>
        </div>
        <div className="live-traffic-subpanel">
          <h3>Return visits</h3>
          <div className="live-traffic-retention">
            {report.retention.map(row => <p key={row.day}>Day {row.day} · {rate(row.returned, row.eligible)}</p>)}
          </div>
          <p className="live-traffic-note">Returns on the exact day after the first visit, across the latest 30 start dates with a full return day. A dash means no eligible browsers yet.</p>
        </div>
      </div>
    </section>
  );
}
