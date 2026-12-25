import { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Printer,
  BarChart3,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { useStudioStore } from '@/store/useStudioStore';
import { calculateDeliveryTotals, computeDashboardKPIs } from '@/lib/calculations';
import { formatDate, formatINR } from '@/lib/utils';
import { exportToCsv, exportToExcelXls, printCurrentPage } from '@/lib/exports';
import { Badge, Button, Card, PageHeader, Select } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

export function ReportsPage() {
  const { toast } = useToast();
  const state = useStudioStore();
  const { branches, clients, bookings, projects, albums, deliveries, staff, settings } = state;

  const [branchFilter, setBranchFilter] = useState(state.activeBranchId);
  const [reportType, setReportType] = useState<'billing' | 'shoots' | 'projects' | 'albums' | 'staff'>('billing');

  const matchBranch = (id: string) => branchFilter === 'all' || id === branchFilter;
  const kpis = useMemo(() => computeDashboardKPIs(state, branchFilter), [state, branchFilter]);

  const clientName = (id: string) => clients.find((c) => c.id === id)?.clientName ?? 'Client';
  const staffName = (id: string) => staff.find((s) => s.id === id)?.name ?? 'Unassigned';

  const billingRows = useMemo(
    () =>
      deliveries
        .filter((d) => !d.archived && matchBranch(d.branchId) && d.invoiceState !== 'Voided')
        .map((d) => {
          const t = calculateDeliveryTotals(d);
          return {
            ref: d.invoiceNumber,
            client: clientName(d.clientRecordId),
            state: d.invoiceState,
            subtotal: t.subtotal,
            tax: t.taxAmount,
            total: t.grandTotal,
            paid: t.netPaid,
            outstanding: t.outstanding,
            status: d.status,
          };
        }),
    [deliveries, branchFilter, clients]
  );

  const staffUtilData = useMemo(() => {
    return staff
      .filter((s) => s.active && matchBranch(s.branchId))
      .map((s) => ({
        name: s.name.split(' ')[0],
        fullName: s.name,
        bookings: bookings.filter((b) => !b.archived && b.status !== 'Cancelled' && (b.photographerId === s.id || b.secondShooterId === s.id)).length,
        projects: projects.filter((p) => !p.archived && p.assignedStaffId === s.id).length,
      }));
  }, [staff, bookings, projects, branchFilter]);

  const eventMixData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of clients.filter((x) => !x.archived && matchBranch(x.branchId))) {
      counts[c.eventType] = (counts[c.eventType] ?? 0) + 1;
    }
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [clients, branchFilter]);

  const exportReport = (kind: 'csv' | 'excel') => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let title = 'LEO StudioFlow Report';

    if (reportType === 'billing') {
      title = 'Billing & Outstanding Report (INR)';
      headers = ['Invoice', 'Client', 'State', 'Subtotal', 'Tax', 'Grand Total', 'Net Paid', 'Outstanding', 'Status'];
      rows = billingRows.map((r) => [r.ref, r.client, r.state, r.subtotal, r.tax, r.total, r.paid, r.outstanding, r.status]);
    } else if (reportType === 'shoots') {
      title = 'Upcoming & Active Shoots Report';
      headers = ['Ref ID', 'Shoot', 'Venue', 'Start', 'Lead Crew', 'Duration (h)', 'Status'];
      rows = bookings
        .filter((b) => !b.archived && matchBranch(b.branchId))
        .map((b) => [b.refId, b.shootTitle, b.venue, formatDate(b.startDateTime, settings.dateFormat), staffName(b.photographerId), b.durationHours, b.status]);
    } else if (reportType === 'projects') {
      title = 'Shoot Projects & Edits Report';
      headers = ['Ref ID', 'Project', 'Assigned', 'Deadline', 'Progress %', 'Stage'];
      rows = projects
        .filter((p) => !p.archived && matchBranch(p.branchId))
        .map((p) => [p.refId, p.projectTitle, staffName(p.assignedStaffId), formatDate(p.deadline, settings.dateFormat), p.progressPercent, p.status]);
    } else if (reportType === 'albums') {
      title = 'Album Jobs & Approvals Report';
      headers = ['Ref ID', 'Size', 'Pages', 'Revision', 'Locked', 'Status'];
      rows = albums
        .filter((a) => !a.archived && matchBranch(a.branchId))
        .map((a) => [a.refId, a.albumSize, a.pageCount, a.currentRevision, a.approvalLocked ? 'Yes' : 'No', a.status]);
    } else {
      title = 'Staff Utilisation Report';
      headers = ['Staff', 'Active Bookings', 'Assigned Projects'];
      rows = staffUtilData.map((s) => [s.fullName, s.bookings, s.projects]);
    }

    if (kind === 'csv') {
      exportToCsv(`leo-studioflow-${reportType}-report.csv`, headers, rows);
      toast('CSV exported', `${rows.length} rows downloaded.`);
    } else {
      exportToExcelXls(`leo-studioflow-${reportType}-report.xls`, title, headers, rows);
      toast('Excel exported', `${rows.length} rows downloaded.`);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="no-print">
        <PageHeader
          title="Report Center"
          description="Live analytics computed from stored records. Exports always reflect the active branch & report selection."
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => exportReport('csv')}>
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('excel')}>
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
              </Button>
              <Button variant="brass" size="sm" onClick={printCurrentPage}>
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </Button>
            </>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <Select value={reportType} onChange={(e) => setReportType(e.target.value as typeof reportType)} className="w-56 text-xs">
            <option value="billing">Outstanding Billing & Ledger</option>
            <option value="shoots">Upcoming & Scheduled Shoots</option>
            <option value="projects">Pending Edits & Projects</option>
            <option value="albums">Album Jobs & Lock Queue</option>
            <option value="staff">Staff Utilisation</option>
          </Select>
          <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="w-52 text-xs">
            <option value="all">All Studio Branches</option>
            {branches.map((br) => (
              <option key={br.id} value={br.id}>{br.name}</option>
            ))}
          </Select>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        {[
          { label: 'Upcoming Shoots', value: kpis.upcomingShoots },
          { label: 'Pending Edits', value: kpis.pendingEdits },
          { label: 'Selection Approvals', value: kpis.selectionApprovals },
          { label: 'Album Jobs', value: kpis.albumJobs },
          { label: 'Outstanding (INR)', value: formatINR(kpis.outstandingBilling) },
        ].map((item) => (
          <Card key={item.label} className="p-4">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">{item.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--text-primary)]">{item.value}</p>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="mb-2 font-display text-sm font-semibold">Event Mix by Client Records</h3>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventMixData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)', fontSize: 12 }} />
                <Bar dataKey="count" fill="#9E7E3E" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="mb-2 font-display text-sm font-semibold">Crew Workload (Bookings vs Projects)</h3>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={staffUtilData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)', fontSize: 12 }} />
                <Bar dataKey="bookings" name="Bookings" fill="#1C1B17" radius={[4, 4, 0, 0]} />
                <Bar dataKey="projects" name="Projects" fill="#C6A664" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Filtered Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-3">
          <BarChart3 className="h-4 w-4 text-[var(--accent-brass)]" />
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
            {reportType === 'billing'
              ? 'Billing & Outstanding Ledger'
              : reportType === 'shoots'
                ? 'Scheduled Shoots'
                : reportType === 'projects'
                  ? 'Project Edits Queue'
                  : reportType === 'albums'
                    ? 'Album Approval Queue'
                    : 'Staff Utilisation'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          {reportType === 'billing' && (
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[var(--border-default)] text-[11px] uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Invoice</th>
                  <th className="px-4 py-2.5">Client</th>
                  <th className="px-4 py-2.5">State</th>
                  <th className="px-4 py-2.5 text-right">Subtotal</th>
                  <th className="px-4 py-2.5 text-right">Demo Tax</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Paid</th>
                  <th className="px-4 py-2.5 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {billingRows.map((r) => (
                  <tr key={r.ref}>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--accent-brass-ink)]">{r.ref}</td>
                    <td className="px-4 py-2.5 font-medium">{r.client}</td>
                    <td className="px-4 py-2.5"><Badge>{r.state}</Badge></td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(r.subtotal)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(r.tax)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatINR(r.total)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">{formatINR(r.paid)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-amber-700 dark:text-amber-400">{formatINR(r.outstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'shoots' && (
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-[var(--border-default)] text-[11px] uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Ref ID</th>
                  <th className="px-4 py-2.5">Shoot</th>
                  <th className="px-4 py-2.5">Lead</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {bookings.filter((b) => !b.archived && matchBranch(b.branchId)).map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--accent-brass-ink)]">{b.refId}</td>
                    <td className="px-4 py-2.5 font-medium">{b.shootTitle}</td>
                    <td className="px-4 py-2.5">{staffName(b.photographerId)}</td>
                    <td className="px-4 py-2.5">{formatDate(b.startDateTime, settings.dateFormat)}</td>
                    <td className="px-4 py-2.5"><Badge>{b.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'projects' && (
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-[var(--border-default)] text-[11px] uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Ref ID</th>
                  <th className="px-4 py-2.5">Project</th>
                  <th className="px-4 py-2.5">Staff</th>
                  <th className="px-4 py-2.5 text-right">Progress</th>
                  <th className="px-4 py-2.5">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {projects.filter((p) => !p.archived && matchBranch(p.branchId)).map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--accent-brass-ink)]">{p.refId}</td>
                    <td className="px-4 py-2.5 font-medium">{p.projectTitle}</td>
                    <td className="px-4 py-2.5">{staffName(p.assignedStaffId)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{p.progressPercent}%</td>
                    <td className="px-4 py-2.5"><Badge>{p.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'albums' && (
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-[var(--border-default)] text-[11px] uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Ref ID</th>
                  <th className="px-4 py-2.5">Album Size</th>
                  <th className="px-4 py-2.5 text-right">Pages</th>
                  <th className="px-4 py-2.5">Revision</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {albums.filter((a) => !a.archived && matchBranch(a.branchId)).map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--accent-brass-ink)]">{a.refId}</td>
                    <td className="px-4 py-2.5 font-medium">{a.albumSize}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{a.pageCount}p</td>
                    <td className="px-4 py-2.5 font-mono">{a.currentRevision}</td>
                    <td className="px-4 py-2.5"><Badge>{a.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'staff' && (
            <table className="w-full min-w-[500px] text-left text-xs">
              <thead className="border-b border-[var(--border-default)] text-[11px] uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Crew Member</th>
                  <th className="px-4 py-2.5 text-right">Active Bookings</th>
                  <th className="px-4 py-2.5 text-right">Assigned Projects</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {staffUtilData.map((s) => (
                  <tr key={s.fullName}>
                    <td className="px-4 py-2.5 font-medium">{s.fullName}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{s.bookings}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{s.projects}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}
