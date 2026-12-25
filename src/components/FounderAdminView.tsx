import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  Download,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { auth } from '../lib/firebase';
import {
  deleteAdminRecord,
  downloadCsv,
  fetchAdminDashboardData,
  isAnalyticsExcluded,
  setAnalyticsExcluded,
  StoredAnalyticsEvent,
  StoredFeedback,
  StoredRemovalRequest,
  StoredWaitlist,
} from '../services/validationService';

const FOUNDER_EMAIL = 'it.is.meet3@gmail.com';

interface FounderAdminViewProps {
  user: User | null;
  authReady: boolean;
}

type DateFilter = '7d' | '30d' | 'all';
type TabId = 'overview' | 'feedback' | 'waitlist' | 'removals';

function percent(num: number, denom: number): string {
  if (denom <= 0) return '0%';
  return `${Math.round((num / denom) * 100)}%`;
}

export function FounderAdminView({ user, authReady }: FounderAdminViewProps) {
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilter>('30d');
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [excludeSelf, setExcludeSelf] = useState<boolean>(isAnalyticsExcluded());

  const [feedback, setFeedback] = useState<StoredFeedback[]>([]);
  const [waitlist, setWaitlist] = useState<StoredWaitlist[]>([]);
  const [removals, setRemovals] = useState<StoredRemovalRequest[]>([]);
  const [events, setEvents] = useState<StoredAnalyticsEvent[]>([]);

  const isAuthorizedFounder =
    Boolean(user) &&
    user?.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase() &&
    Boolean(user?.emailVerified);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setDataError(null);
    try {
      const res = await fetchAdminDashboardData();
      setFeedback(res.feedback);
      setWaitlist(res.waitlist);
      setRemovals(res.removalRequests);
      setEvents(res.events);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : 'Unable to load validation data. Ensure you are signed in with the founder account.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && isAuthorizedFounder) {
      void loadData();
    }
  }, [authReady, isAuthorizedFounder, loadData]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was cancelled or failed.'
      );
    }
  };

  const handleToggleExclude = (next: boolean) => {
    setExcludeSelf(next);
    setAnalyticsExcluded(next);
  };

  // Date-range filtering
  const cutoffMs = useMemo(() => {
    const now = Date.now();
    if (dateFilter === '7d') return now - 7 * 24 * 60 * 60 * 1000;
    if (dateFilter === '30d') return now - 30 * 24 * 60 * 60 * 1000;
    return 0;
  }, [dateFilter]);

  const fEvents = useMemo(
    () => events.filter((e) => e.createdAtMs >= cutoffMs),
    [events, cutoffMs]
  );
  const fFeedback = useMemo(
    () => feedback.filter((f) => f.createdAtMs >= cutoffMs),
    [feedback, cutoffMs]
  );
  const fWaitlist = useMemo(
    () => waitlist.filter((w) => w.createdAtMs >= cutoffMs),
    [waitlist, cutoffMs]
  );

  // Compute genuine metrics & conversion funnel
  const metrics = useMemo(() => {
    const uniqueSessions = new Set(fEvents.map((e) => e.sessionId)).size;
    const countType = (type: StoredAnalyticsEvent['eventType']) =>
      fEvents.filter((e) => e.eventType === type).length;
    const uniqueSessionsWith = (type: StoredAnalyticsEvent['eventType']) =>
      new Set(fEvents.filter((e) => e.eventType === type).map((e) => e.sessionId)).size;

    const pageViews = countType('page_view');
    const demoStarts = uniqueSessionsWith('demo_start');
    const manualInteractions = countType('manual_interaction');
    const autoStarts = countType('auto_sim_start');
    const autoCompletions = countType('auto_sim_complete');
    const audioStarts = uniqueSessionsWith('audio_play_start');
    const trackTransitions = countType('track_transition_success');
    const audioErrors = countType('audio_playback_error');
    const closingViews = uniqueSessionsWith('closing_view');
    const wearableSimConnects = countType('wearable_sim_connect');

    const engSamples = fEvents
      .map((e) => e.engagementSeconds)
      .filter((v): v is number => typeof v === 'number' && v > 0);
    const avgEngagementSec =
      engSamples.length > 0
        ? Math.round(engSamples.reduce((a, b) => a + b, 0) / engSamples.length)
        : 0;

    const loveCount = fFeedback.filter((f) => f.closingSentiment === 'love').length;
    const maybeCount = fFeedback.filter((f) => f.closingSentiment === 'maybe').length;
    const notCount = fFeedback.filter((f) => f.closingSentiment === 'not_for_me').length;
    const betaTesters = fWaitlist.filter((w) => w.betaTesterInterest).length;

    const countField = (values: Array<string | undefined>) => {
      const map = new Map<string, number>();
      values.forEach((raw) => {
        if (!raw) return;
        map.set(raw, (map.get(raw) ?? 0) + 1);
      });
      return Array.from(map.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
    };

    const platformBreakdown = countField([
      ...fFeedback.map((f) => f.musicPlatform),
      ...fWaitlist.map((w) => w.musicPlatform),
    ]);
    const wearableBreakdown = countField([
      ...fFeedback.map((f) => f.wearableBrand),
      ...fWaitlist.map((w) => w.wearableBrand),
    ]);
    const referrerBreakdown = countField(
      fEvents.filter((e) => e.eventType === 'page_view').map((e) => e.referrer)
    );

    const sentimentChart = [
      { name: "I'd love to try it", count: loveCount },
      { name: 'Maybe / suggestions', count: maybeCount },
      { name: "Wouldn't use", count: notCount },
    ];

    return {
      uniqueSessions,
      pageViews,
      demoStarts,
      manualInteractions,
      autoStarts,
      autoCompletions,
      audioStarts,
      trackTransitions,
      audioErrors,
      closingViews,
      wearableSimConnects,
      avgEngagementSec,
      loveCount,
      maybeCount,
      notCount,
      betaTesters,
      platformBreakdown,
      wearableBreakdown,
      referrerBreakdown,
      sentimentChart,
    };
  }, [fEvents, fFeedback, fWaitlist]);

  const filteredFeedbackList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return fFeedback;
    return fFeedback.filter((f) =>
      [
        f.closingSentiment,
        f.sentimentReason,
        f.musicPlatform,
        f.wearableBrand,
        f.objections,
        f.suggestions,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [fFeedback, searchQuery]);

  const handleExportFeedback = () => {
    downloadCsv(
      `pulseplay-feedback-${dateFilter}.csv`,
      [
        'Date',
        'Source',
        'Sentiment',
        'Reason',
        'Exercise Freq',
        'Listens to Music',
        'Manual Song Changes',
        'Satisfaction',
        'Platform',
        'Owns Wearable',
        'Wearable Brand',
        'Usefulness',
        'Would Use',
        'Objections',
        'Suggestions',
        'Referrer',
      ],
      fFeedback.map((f) => [
        new Date(f.createdAtMs).toISOString(),
        f.source,
        f.closingSentiment,
        f.sentimentReason ?? '',
        f.exerciseFrequency ?? '',
        f.listensToMusic ?? '',
        f.manualSongChanges ?? '',
        f.currentSatisfaction ?? '',
        f.musicPlatform ?? '',
        f.ownsWearable ?? '',
        f.wearableBrand ?? '',
        f.usefulnessRating ?? '',
        f.wouldUseInWorkouts ?? '',
        f.objections ?? '',
        f.suggestions ?? '',
        f.referrer ?? '',
      ])
    );
  };

  const handleExportWaitlist = () => {
    downloadCsv(
      `pulseplay-waitlist-${dateFilter}.csv`,
      ['Date', 'Email', 'Platform', 'Wearable', 'Beta Tester', 'Consent', 'Referrer'],
      fWaitlist.map((w) => [
        new Date(w.createdAtMs).toISOString(),
        w.email,
        w.musicPlatform,
        w.wearableBrand ?? '',
        w.betaTesterInterest ? 'Yes' : 'No',
        w.contactConsent ? 'Yes' : 'No',
        w.referrer ?? '',
      ])
    );
  };

  const handleDelete = async (
    col: 'feedback' | 'waitlist' | 'removalRequests',
    id: string
  ) => {
    await deleteAdminRecord(col, id);
    await loadData();
  };

  if (!authReady) {
    return (
      <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-20 text-center text-sm text-[#A1A1AA]">
        Checking authentication...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-md mx-auto px-5 py-24">
        <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-8 space-y-5">
          <Lock className="w-6 h-6 text-[#FB923C]" />
          <div>
            <h1 className="font-display text-2xl font-semibold text-white mb-2">
              Founder Analytics Access
            </h1>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              This private dashboard is restricted to the PulsePlay founder. Sign in with your
              verified administrator Google account to view real feedback, waitlist sign-ups,
              and validation metrics.
            </p>
          </div>
          {authError && <p className="text-xs text-red-400">{authError}</p>}
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="w-full py-3 px-4 text-sm font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </main>
    );
  }

  if (!isAuthorizedFounder) {
    return (
      <main className="max-w-md mx-auto px-5 py-24">
        <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-8 space-y-4">
          <h1 className="font-display text-xl font-semibold text-white">
            Access restricted
          </h1>
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            Signed in as <span className="text-white">{user.email}</span>, which is not
            authorized for founder analytics. Private feedback and waitlist records remain
            protected by server-side security rules.
          </p>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-white/15 text-white hover:bg-white/5 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <p className="text-xs font-mono text-[#FB923C] mb-1">
            Private founder dashboard · Real stored data only
          </p>
          <h1 className="font-display text-3xl font-semibold text-white tracking-tight">
            Market Validation Analytics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#111114] border border-white/[0.08]">
            {(['7d', '30d', 'all'] as const).map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setDateFilter(range)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  dateFilter === range ? 'bg-white/10 text-white' : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                {range === '7d' ? '7 days' : range === '30d' ? '30 days' : 'All time'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/10 text-[#D4D4D8] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/10 text-[#A1A1AA] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Founder testing exclusion toggle */}
      <label className="inline-flex items-center gap-2.5 text-xs text-[#D4D4D8] cursor-pointer">
        <input
          type="checkbox"
          checked={excludeSelf}
          onChange={(e) => handleToggleExclude(e.target.checked)}
          className="accent-[#F97316]"
        />
        Exclude this browser from future validation analytics (recommended while testing)
      </label>

      {dataError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-200">
          {dataError}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-white/[0.08]">
        {(
          [
            { id: 'overview', label: 'Overview & Funnel' },
            { id: 'feedback', label: `Feedback (${fFeedback.length})` },
            { id: 'waitlist', label: `Waitlist (${fWaitlist.length})` },
            { id: 'removals', label: `Removal Requests (${removals.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'border-[#F97316] text-white'
                : 'border-transparent text-[#A1A1AA] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* Core KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Est. unique visitors', value: metrics.uniqueSessions },
              { label: 'Demo starts', value: metrics.demoStarts },
              { label: 'Audio playback starts', value: metrics.audioStarts },
              { label: 'Auto sim completions', value: metrics.autoCompletions },
              { label: 'Feedback submissions', value: fFeedback.length },
              { label: 'Waitlist sign-ups', value: fWaitlist.length },
              { label: 'Beta tester interest', value: metrics.betaTesters },
              {
                label: 'Avg engagement time',
                value: `${metrics.avgEngagementSec}s`,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl bg-[#111114] border border-white/[0.08] p-5"
              >
                <p className="text-xs text-[#A1A1AA] mb-1.5">{kpi.label}</p>
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {/* Conversion Rates & Telemetry Health */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-6 space-y-4">
              <h2 className="text-base font-semibold text-white">Conversion Funnel</h2>
              <div className="divide-y divide-white/[0.06] text-sm">
                {[
                  [
                    'Visitor → Demo start',
                    percent(metrics.demoStarts, metrics.uniqueSessions),
                    `${metrics.demoStarts} / ${metrics.uniqueSessions}`,
                  ],
                  [
                    'Demo start → Audio playback',
                    percent(metrics.audioStarts, metrics.demoStarts),
                    `${metrics.audioStarts} / ${metrics.demoStarts}`,
                  ],
                  [
                    'Demo start → Auto completion',
                    percent(metrics.autoCompletions, metrics.demoStarts),
                    `${metrics.autoCompletions} / ${metrics.demoStarts}`,
                  ],
                  [
                    'Completion → Feedback',
                    percent(fFeedback.length, Math.max(metrics.autoCompletions, metrics.closingViews)),
                    `${fFeedback.length} / ${Math.max(metrics.autoCompletions, metrics.closingViews)}`,
                  ],
                  [
                    'Visitor → Waitlist',
                    percent(fWaitlist.length, metrics.uniqueSessions),
                    `${fWaitlist.length} / ${metrics.uniqueSessions}`,
                  ],
                ].map(([label, rate, detail]) => (
                  <div key={label} className="py-3 flex items-center justify-between gap-4">
                    <span className="text-[#D4D4D8]">{label}</span>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="text-xs text-[#71717A]">{detail}</span>
                      <span className="text-white font-semibold w-12 text-right">{rate}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-6 space-y-4">
              <h2 className="text-base font-semibold text-white">Closing Response Sentiment</h2>
              {fFeedback.length === 0 ? (
                <p className="text-xs text-[#71717A] py-10">
                  No genuine feedback submissions yet for this date range.
                </p>
              ) : (
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.sentimentChart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: '#71717A', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#17171C',
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" fill="#F97316" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          {/* Interaction & Breakdown Lists */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Preferred Music Platforms</h3>
              {metrics.platformBreakdown.length === 0 ? (
                <p className="text-xs text-[#71717A]">No submissions yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {metrics.platformBreakdown.map((item) => (
                    <li key={item.name} className="flex justify-between gap-2 text-[#D4D4D8]">
                      <span className="truncate">{item.name}</span>
                      <span className="font-mono tabular-nums text-white">{item.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Wearable Brands</h3>
              {metrics.wearableBreakdown.length === 0 ? (
                <p className="text-xs text-[#71717A]">No wearable data yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {metrics.wearableBreakdown.map((item) => (
                    <li key={item.name} className="flex justify-between gap-2 text-[#D4D4D8]">
                      <span className="truncate">{item.name}</span>
                      <span className="font-mono tabular-nums text-white">{item.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Playback &amp; Referrals</h3>
              <ul className="space-y-2 text-xs text-[#D4D4D8]">
                <li className="flex justify-between">
                  <span>Track transitions</span>
                  <span className="font-mono tabular-nums text-white">{metrics.trackTransitions}</span>
                </li>
                <li className="flex justify-between">
                  <span>Playback errors</span>
                  <span className="font-mono tabular-nums text-white">{metrics.audioErrors}</span>
                </li>
                <li className="flex justify-between">
                  <span>Manual interactions</span>
                  <span className="font-mono tabular-nums text-white">{metrics.manualInteractions}</span>
                </li>
                <li className="flex justify-between">
                  <span>Demo wearable connects</span>
                  <span className="font-mono tabular-nums text-white">{metrics.wearableSimConnects}</span>
                </li>
              </ul>
              {metrics.referrerBreakdown.length > 0 && (
                <div className="pt-3 border-t border-white/[0.06] space-y-1.5 text-xs">
                  <p className="text-[#71717A]">Top referrers</p>
                  {metrics.referrerBreakdown.map((ref) => (
                    <div key={ref.name} className="flex justify-between text-[#A1A1AA]">
                      <span className="truncate">{ref.name}</span>
                      <span className="font-mono tabular-nums">{ref.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {activeTab === 'feedback' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search feedback..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#111114] border border-white/10 rounded-lg text-white placeholder-[#71717A] focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleExportFeedback}
              disabled={fFeedback.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-white hover:bg-white/5 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>

          {filteredFeedbackList.length === 0 ? (
            <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-10 text-center text-sm text-[#71717A]">
              No feedback entries match your current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredFeedbackList.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl bg-[#111114] border border-white/[0.08] p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 font-mono">
                      <span
                        className={
                          entry.closingSentiment === 'love'
                            ? 'text-emerald-400'
                            : entry.closingSentiment === 'not_for_me'
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }
                      >
                        {entry.closingSentiment === 'love'
                          ? "I'd love to try it"
                          : entry.closingSentiment === 'not_for_me'
                          ? "Not something I'd use"
                          : 'Maybe / suggestions'}
                      </span>
                      <span className="text-[#71717A]">·</span>
                      <span className="text-[#A1A1AA]">
                        {new Date(entry.createdAtMs).toLocaleDateString()}
                      </span>
                      {entry.musicPlatform && (
                        <>
                          <span className="text-[#71717A]">·</span>
                          <span className="text-[#A1A1AA]">{entry.musicPlatform}</span>
                        </>
                      )}
                      {entry.wearableBrand && (
                        <>
                          <span className="text-[#71717A]">·</span>
                          <span className="text-[#A1A1AA]">{entry.wearableBrand}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete('feedback', entry.id)}
                      aria-label="Delete feedback entry"
                      className="text-[#71717A] hover:text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {entry.sentimentReason && (
                    <p className="text-sm text-[#E4E4E7] leading-relaxed">{entry.sentimentReason}</p>
                  )}
                  {entry.objections && (
                    <p className="text-xs text-[#A1A1AA]">
                      <span className="text-[#D4D4D8] font-medium">Objection:</span> {entry.objections}
                    </p>
                  )}
                  {entry.suggestions && (
                    <p className="text-xs text-[#A1A1AA]">
                      <span className="text-[#D4D4D8] font-medium">Suggestion:</span> {entry.suggestions}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'waitlist' && (
        <section className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleExportWaitlist}
              disabled={fWaitlist.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-white hover:bg-white/5 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
          {fWaitlist.length === 0 ? (
            <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-10 text-center text-sm text-[#71717A]">
              No waitlist sign-ups yet for this date range.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111114]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] text-[#A1A1AA]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Platform</th>
                    <th className="py-3 px-4 font-medium">Wearable</th>
                    <th className="py-3 px-4 font-medium">Beta</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {fWaitlist.map((w) => (
                    <tr key={w.id}>
                      <td className="py-3 px-4 text-white">{w.email}</td>
                      <td className="py-3 px-4 text-[#D4D4D8]">{w.musicPlatform}</td>
                      <td className="py-3 px-4 text-[#A1A1AA]">{w.wearableBrand ?? '—'}</td>
                      <td className="py-3 px-4 text-[#A1A1AA]">
                        {w.betaTesterInterest ? 'Yes' : 'No'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[#71717A]">
                        {new Date(w.createdAtMs).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDelete('waitlist', w.id)}
                          aria-label={`Remove ${w.email} from waitlist`}
                          className="text-[#71717A] hover:text-red-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'removals' && (
        <section className="space-y-3">
          {removals.length === 0 ? (
            <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-10 text-center text-sm text-[#71717A]">
              No pending waitlist removal requests.
            </div>
          ) : (
            removals.map((req) => (
              <div
                key={req.id}
                className="rounded-xl bg-[#111114] border border-white/[0.08] p-4 flex items-center justify-between gap-4 text-xs"
              >
                <div>
                  <p className="text-white font-medium">{req.email}</p>
                  {req.note && <p className="text-[#A1A1AA] mt-0.5">{req.note}</p>}
                  <p className="text-[#71717A] font-mono mt-1">
                    {new Date(req.createdAtMs).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete('removalRequests', req.id)}
                  className="px-3 py-1.5 rounded-lg border border-white/10 text-[#D4D4D8] hover:text-white hover:bg-white/5 cursor-pointer"
                >
                  Mark Resolved
                </button>
              </div>
            ))
          )}
        </section>
      )}
    </main>
  );
}
