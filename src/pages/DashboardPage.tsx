import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  SlidersHorizontal,
  Images,
  BookOpenCheck,
  ReceiptIndianRupee,
  AlertTriangle,
  ArrowUpRight,
  Plus,
  Clock,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useStudioStore } from '@/store/useStudioStore';
import {
  computeDashboardKPIs,
  calculateDeliveryTotals,
  detectBookingConflicts,
} from '@/lib/calculations';
import { formatDate, formatDateTime, formatINR, relativeDaysFromToday } from '@/lib/utils';
import { Badge, Button, Card, EmptyState } from '@/components/ui/Primitives';
import { ROLE_META, hasPermission } from '@/lib/constants';

const CHART_COLORS = ['#9E7E3E', '#1C1B17', '#6B6559', '#C6A664', '#8A5A3C', '#3F5E4B'];

export function DashboardPage() {
  const navigate = useNavigate();
  const state = useStudioStore();
  const {
    activeBranchId,
    activeRole,
    settings,
    staff,
    bookings,
    projects,
    albums,
    deliveries,
    activity,
  } = state;

  const kpis = useMemo(
    () => computeDashboardKPIs(state, activeBranchId),
    [state, activeBranchId]
  );

  const branchFilter = (bId: string) => activeBranchId === 'all' || bId === activeBranchId;

  const upcomingBookings = useMemo(() => {
    const active = bookings.filter((b) => !b.archived && branchFilter(b.branchId));
    return active
      .filter((b) => b.status !== 'Cancelled' && b.status !== 'Completed')
      .sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime())
      .slice(0, 5)
      .map((b) => ({
        booking: b,
        conflicts: detectBookingConflicts(b, active),
      }));
  }, [bookings, activeBranchId]);

  const stageChartData = useMemo(() => {
    const counts: Record<string, number> = {
      'Pre-Prod': 0,
      'Editing': 0,
      'Selection': 0,
      'Album': 0,
      'Delivered': 0,
    };
    for (const p of projects.filter((x) => !x.archived && branchFilter(x.branchId))) {
      if (p.status === 'Pre-Production' || p.status === 'Shooting') counts['Pre-Prod']++;
      else if (p.status === 'Ingest & Backup' || p.status === 'Culling' || p.status === 'Editing') counts['Editing']++;
      else if (p.status === 'Ready for Selection' || p.status === 'Selection Complete') counts['Selection']++;
      else if (p.status === 'Album Design' || p.status === 'Ready for Delivery') counts['Album']++;
      else counts['Delivered']++;
    }
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [projects, activeBranchId]);

  const revenueBreakdown = useMemo(() => {
    let collected = 0;
    let outstanding = 0;
    let draftTotal = 0;
    for (const d of deliveries.filter((x) => !x.archived && branchFilter(x.branchId) && x.invoiceState !== 'Voided')) {
      const t = calculateDeliveryTotals(d);
      if (d.invoiceState === 'Posted') {
        collected += t.netPaid;
        outstanding += t.outstanding;
      } else {
        draftTotal += t.grandTotal;
      }
    }
    return [
      { name: 'Collected', value: Math.round(collected) },
      { name: 'Outstanding', value: Math.round(outstanding) },
      { name: 'Draft Pipeline', value: Math.round(draftTotal) },
    ].filter((x) => x.value > 0);
  }, [deliveries, activeBranchId]);

  const pendingAlbums = useMemo(
    () =>
      albums
        .filter(
          (a) =>
            !a.archived &&
            branchFilter(a.branchId) &&
            (a.status === 'Sent to Client' || a.status === 'Changes Requested' || a.status === 'Internal QC')
        )
        .slice(0, 4),
    [albums, activeBranchId]
  );

  const staffName = (id: string) => staff.find((s) => s.id === id)?.name ?? 'Unassigned';

  const kpiCards = [
    {
      label: 'Upcoming Shoots',
      value: kpis.upcomingShoots,
      sub: kpis.conflictCount > 0 ? `${kpis.conflictCount} schedule overlap(s)` : 'Zero conflicts detected',
      icon: CalendarClock,
      to: '/bookings',
      alert: kpis.conflictCount > 0,
    },
    {
      label: 'Pending Edits',
      value: kpis.pendingEdits,
      sub: 'Ingest, culling & grading queue',
      icon: SlidersHorizontal,
      to: '/projects',
      alert: false,
    },
    {
      label: 'Selection Approvals',
      value: kpis.selectionApprovals,
      sub: 'Photos awaiting client review',
      icon: Images,
      to: '/gallery',
      alert: false,
    },
    {
      label: 'Album Jobs',
      value: kpis.albumJobs,
      sub: 'Draft, QC, proof & print queue',
      icon: BookOpenCheck,
      to: '/albums',
      alert: false,
    },
    {
      label: 'Outstanding Billing',
      value: formatINR(kpis.outstandingBilling),
      sub: `Collected: ${formatINR(kpis.collectedRevenue)}`,
      icon: ReceiptIndianRupee,
      to: '/delivery',
      alert: kpis.outstandingBilling > 0,
    },
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-brass-ink)]">
            {ROLE_META[activeRole].label} Workspace
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-[28px]">
            {settings.businessName}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {formatDate(new Date().toISOString(), settings.dateFormat)} &middot; Live metrics computed from local studio records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission(activeRole, 'clients', 'create') && (
            <Button variant="outline" size="sm" onClick={() => navigate('/clients')}>
              <Plus className="h-3.5 w-3.5" />
              New Quote
            </Button>
          )}
          {hasPermission(activeRole, 'bookings', 'create') && (
            <Button variant="brass" size="sm" onClick={() => navigate('/bookings')}>
              <Plus className="h-3.5 w-3.5" />
              New Booking
            </Button>
          )}
          {hasPermission(activeRole, 'reports', 'view') && (
            <Button variant="primary" size="sm" onClick={() => navigate('/reports')}>
              <Sparkles className="h-3.5 w-3.5" />
              Reports
            </Button>
          )}
        </div>
      </div>

      {/* Conflict Alert Banner */}
      {kpis.conflictCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-600/35 bg-amber-500/10 px-4 py-3 text-sm">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Crew or Equipment Schedule Conflict Detected ({kpis.conflictCount})
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
                Overlapping shoot slots share a photographer or camera body. Reassign crew before confirming.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/bookings')}>
            Resolve in Bookings
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => navigate(kpi.to)}
              className="group flex flex-col justify-between rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-left shadow-[var(--shadow-card)] transition-all hover:border-[var(--accent-brass)]/60 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">{kpi.label}</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                  {kpi.value}
                </p>
                <p
                  className={
                    kpi.alert
                      ? 'mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400'
                      : 'mt-1 text-[11px] text-[var(--text-muted)]'
                  }
                >
                  {kpi.sub}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Production Pipeline
              </h2>
              <p className="text-xs text-[var(--text-muted)]">Active shoot projects grouped by workflow stage</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>
              Open Projects
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--border-default)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Projects" fill="#9E7E3E" radius={[4, 4, 0, 0]} maxBarSize={46} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Billing Snapshot
              </h2>
              <p className="text-xs text-[var(--text-muted)]">INR demo ledger distribution</p>
            </div>
          </div>
          {revenueBreakdown.length === 0 ? (
            <EmptyState
              icon={ReceiptIndianRupee}
              title="No billing records"
              description="Create a delivery & invoice record to populate billing totals."
            />
          ) : (
            <>
              <div className="h-[175px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={revenueBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {revenueBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => formatINR(val)}
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-default)',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5">
                {revenueBreakdown.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      {item.name}
                    </span>
                    <span className="font-medium tabular-nums text-[var(--text-primary)]">
                      {formatINR(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Bottom Operational Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Upcoming Shoots */}
        <Card className="overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Upcoming Shoots & Call Sheet
              </h2>
              <p className="text-xs text-[var(--text-muted)]">Scheduled shoots with live conflict verification</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/bookings')}>
              View Calendar
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          {upcomingBookings.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={CalendarClock}
                title="No upcoming shoots"
                description="All bookings are completed or cancelled in the selected branch."
              />
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-default)]">
              {upcomingBookings.map(({ booking, conflicts }) => (
                <div
                  key={booking.id}
                  className="flex flex-col gap-2 px-4 py-3 hover:bg-[var(--bg-elevated)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-[var(--accent-brass-ink)]">
                        {booking.refId}
                      </span>
                      <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {booking.shootTitle}
                      </span>
                      <Badge>{booking.status}</Badge>
                      {conflicts.length > 0 && (
                        <Badge tone="danger">
                          <AlertTriangle className="h-3 w-3" />
                          Conflict ({conflicts.length})
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                      {booking.venue} &middot; Lead: {staffName(booking.photographerId)}
                    </p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-xs font-medium text-[var(--text-primary)]">
                      {formatDateTime(booking.startDateTime, settings.dateFormat)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {relativeDaysFromToday(booking.startDateTime)} &middot; {booking.durationHours}h
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Action Queue & Recent Activity */}
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Albums Awaiting Action
              </h2>
              <Button variant="ghost" size="sm" onClick={() => navigate('/albums')}>
                All
              </Button>
            </div>
            {pendingAlbums.length === 0 ? (
              <div className="flex items-center gap-2 px-4 py-5 text-xs text-[var(--text-muted)]">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                No albums currently waiting for review.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-default)]">
                {pendingAlbums.map((al) => (
                  <li key={al.id}>
                    <button
                      type="button"
                      onClick={() => navigate('/albums')}
                      className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-[var(--bg-elevated)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {al.refId} &middot; {al.albumSize}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {al.pageCount}p &middot; {al.currentRevision}
                        </p>
                      </div>
                      <Badge>{al.status}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-[var(--border-default)] px-4 py-3">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Recent Activity
              </h2>
            </div>
            <ul className="max-h-60 divide-y divide-[var(--border-default)] overflow-y-auto">
              {activity.slice(0, 6).map((act) => (
                <li key={act.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{act.action}</span>
                    <span className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                      <Clock className="h-2.5 w-2.5" />
                      {relativeDaysFromToday(act.timestamp)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{act.detail}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
