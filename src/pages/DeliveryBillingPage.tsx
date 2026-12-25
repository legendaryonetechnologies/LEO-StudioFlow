import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  ReceiptIndianRupee,
  Printer,
  CheckSquare,
  Square,
  Eye,
  Ban,
  CheckCircle2,
  Download,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import type { DeliveryBillingRecord, DeliveryMethod, DeliveryStatus, PaymentEntry } from '@/types/studio';
import { BRANDING, hasPermission } from '@/lib/constants';
import { calculateDeliveryTotals } from '@/lib/calculations';
import { validateDelivery, type ValidationErrors } from '@/lib/validation';
import { formatDate, formatINR, isoToday } from '@/lib/utils';
import { exportToCsv, printCurrentPage } from '@/lib/exports';
import { Logo } from '@/components/ui/Logo';
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

const DELIVERY_METHODS: DeliveryMethod[] = [
  'In-Studio Handover',
  'Courier (Insured)',
  'USB + Physical Box',
  'Client Pick-Up',
  'Simulated Download Link',
];

const DELIVERY_STATUSES: DeliveryStatus[] = [
  'Pending Balance',
  'Packing',
  'Ready for Handover',
  'Handed Over',
  'Voided',
];

export function DeliveryBillingPage() {
  const { toast } = useToast();
  const {
    deliveries,
    projects,
    clients,
    branches,
    activeBranchId,
    activeRole,
    settings,
    addDelivery,
    updateDelivery,
    toggleDeliveryChecklistItem,
    recordPayment,
    postInvoice,
    voidInvoice,
  } = useStudioStore();

  const canCreate = hasPermission(activeRole, 'delivery', 'create');
  const canEdit = hasPermission(activeRole, 'delivery', 'edit');
  const canApprove = hasPermission(activeRole, 'delivery', 'approve');
  const canExport = hasPermission(activeRole, 'delivery', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<DeliveryBillingRecord | null>(null);
  const [voidTarget, setVoidTarget] = useState<DeliveryBillingRecord | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const [payForm, setPayForm] = useState({
    amount: 0,
    type: 'Payment' as PaymentEntry['type'],
    method: 'UPI (Demo)' as PaymentEntry['method'],
    reference: '',
    note: '',
  });

  const detail = deliveries.find((d) => d.id === detailId) ?? null;

  const defaultProject = projects.find((p) => !p.archived) ?? projects[0];
  const [form, setForm] = useState({
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_chn' : activeBranchId,
    projectId: defaultProject?.id ?? '',
    deliverablesSummary: defaultProject?.deliverableSummary ?? '',
    handoverDate: isoToday(),
    deliveryMethod: 'In-Studio Handover' as DeliveryMethod,
    itemDesc: 'Studio Photography Package',
    itemRate: 50000,
    discountAmount: 0,
    taxPercent: settings.defaultTaxPercent,
    notes: '',
  });
  const [errors, setErrors] = useState<ValidationErrors>({});

  const clientName = (id: string) => clients.find((c) => c.id === id)?.clientName ?? 'Client';
  const projectRef = (id: string) => projects.find((p) => p.id === id)?.refId ?? '—';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deliveries
      .filter((d) => !d.archived)
      .filter((d) => activeBranchId === 'all' || d.branchId === activeBranchId)
      .filter((d) => statusFilter === 'all' || d.status === statusFilter)
      .filter(
        (d) =>
          !q ||
          d.refId.toLowerCase().includes(q) ||
          d.invoiceNumber.toLowerCase().includes(q) ||
          clientName(d.clientRecordId).toLowerCase().includes(q)
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [deliveries, activeBranchId, statusFilter, search, clients]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateDelivery(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    const prj = projects.find((p) => p.id === form.projectId);
    const created = addDelivery({
      branchId: prj?.branchId ?? form.branchId,
      projectId: form.projectId,
      clientRecordId: prj?.clientRecordId ?? '',
      deliverablesSummary: form.deliverablesSummary,
      handoverDate: form.handoverDate,
      deliveryMethod: form.deliveryMethod,
      invoiceState: 'Draft',
      lineItems: [{ id: `li_${Date.now()}`, description: form.itemDesc || 'Photography Services', quantity: 1, rate: Math.max(0, form.itemRate) }],
      discountAmount: Math.max(0, form.discountAmount),
      taxPercent: form.taxPercent,
      payments: [],
      checklist: [
        { id: `dc_${Date.now()}_1`, label: 'Master exports verified', done: false },
        { id: `dc_${Date.now()}_2`, label: 'Albums & frames packed', done: false },
        { id: `dc_${Date.now()}_3`, label: 'Balance payment confirmed', done: false },
      ],
      notes: form.notes,
      status: 'Pending Balance',
    });
    toast('Delivery & Draft Invoice created', `${created.refId} / ${created.invoiceNumber}`);
    setCreateOpen(false);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (!Number.isFinite(payForm.amount) || payForm.amount <= 0) {
      toast('Invalid amount', 'Enter a positive INR amount.', 'warning');
      return;
    }
    const signedAmount = payForm.type === 'Refund' ? -Math.abs(payForm.amount) : Math.abs(payForm.amount);
    recordPayment(detail.id, {
      date: isoToday(),
      amount: signedAmount,
      type: payForm.type,
      method: payForm.method,
      reference: payForm.reference || `DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
      note: payForm.note || `${payForm.type} recorded locally`,
    });
    toast(`${payForm.type} recorded (Demo)`, `${formatINR(payForm.amount)} logged on ${detail.invoiceNumber}.`);
    setPayForm({ ...payForm, amount: 0, reference: '', note: '' });
  };

  const handleExport = () => {
    exportToCsv(
      'delivery-billing.csv',
      ['Delivery Ref', 'Invoice', 'Client', 'Invoice State', 'Grand Total (INR)', 'Net Paid', 'Outstanding', 'Method', 'Status'],
      filtered.map((d) => {
        const t = calculateDeliveryTotals(d);
        return [d.refId, d.invoiceNumber, clientName(d.clientRecordId), d.invoiceState, t.grandTotal, t.netPaid, t.outstanding, d.deliveryMethod, d.status];
      })
    );
    toast('Billing CSV exported', `${filtered.length} records exported.`);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="no-print space-y-4">
        <PageHeader
          title="Delivery & Billing"
          description="Track delivery checklists, line-item GST invoices (demo INR), partial payments, refunds, and printable receipts."
          actions={
            <>
              {canExport && (
                <Button variant="outline" size="sm" onClick={handleExport}>
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>
              )}
              {canCreate && (
                <Button variant="brass" size="sm" onClick={() => { setErrors({}); setCreateOpen(true); }}>
                  <Plus className="h-3.5 w-3.5" />
                  New Delivery & Invoice
                </Button>
              )}
            </>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search delivery ref, invoice, client..."
              className="w-60 pl-8 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44 text-xs">
            <option value="all">All Statuses</option>
            {DELIVERY_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>

        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={ReceiptIndianRupee} title="No deliveries found" description="Create a delivery & invoice record linked to a shoot project." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    <th className="px-4 py-3">Ref / Invoice</th>
                    <th className="px-4 py-3">Client & Project</th>
                    <th className="px-4 py-3">Handover Date</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3 text-right">Total (INR)</th>
                    <th className="px-4 py-3 text-right">Net Paid</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Delivery</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {filtered.map((d) => {
                    const totals = calculateDeliveryTotals(d);
                    return (
                      <tr key={d.id} className="hover:bg-[var(--bg-elevated)]/70">
                        <td className="px-4 py-3">
                          <p className="font-mono text-[11px] font-medium text-[var(--accent-brass-ink)]">{d.refId}</p>
                          <p className="font-mono text-[10px] text-[var(--text-muted)]">{d.invoiceNumber}</p>
                        </td>
                        <td className="px-4 py-3">
                          <button type="button" onClick={() => setDetailId(d.id)} className="font-semibold text-[var(--text-primary)] hover:underline">
                            {clientName(d.clientRecordId)}
                          </button>
                          <p className="text-[11px] text-[var(--text-muted)]">{projectRef(d.projectId)}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[var(--text-secondary)]">
                          {formatDate(d.handoverDate, settings.dateFormat)}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{d.deliveryMethod}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatINR(totals.grandTotal)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-emerald-700 dark:text-emerald-400">{formatINR(totals.netPaid)}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                          {d.invoiceState === 'Voided' ? '₹0' : formatINR(totals.outstanding)}
                        </td>
                        <td className="px-4 py-3"><Badge>{d.invoiceState}</Badge></td>
                        <td className="px-4 py-3"><Badge>{d.status}</Badge></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => setDetailId(d.id)} title="Open billing & checklist">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setPrintRecord(d)} title="Print receipt">
                              <Printer className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Delivery & Draft Invoice"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="brass" onClick={handleCreate}>Create Draft</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Project" required error={errors.projectId} className="sm:col-span-2">
            <Select
              value={form.projectId}
              onChange={(e) => {
                const p = projects.find((x) => x.id === e.target.value);
                setForm({
                  ...form,
                  projectId: e.target.value,
                  deliverablesSummary: p?.deliverableSummary ?? form.deliverablesSummary,
                });
              }}
            >
              {projects.filter((p) => !p.archived).map((p) => (
                <option key={p.id} value={p.id}>{p.refId} — {p.projectTitle}</option>
              ))}
            </Select>
          </Field>
          <Field label="Handover Date" required error={errors.handoverDate}>
            <Input type="date" value={form.handoverDate} onChange={(e) => setForm({ ...form, handoverDate: e.target.value })} />
          </Field>
          <Field label="Delivery Method" required error={errors.deliveryMethod}>
            <Select value={form.deliveryMethod} onChange={(e) => setForm({ ...form, deliveryMethod: e.target.value as DeliveryMethod })}>
              {DELIVERY_METHODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Field label="Deliverables Summary" required error={errors.deliverablesSummary} className="sm:col-span-2">
            <Input value={form.deliverablesSummary} onChange={(e) => setForm({ ...form, deliverablesSummary: e.target.value })} />
          </Field>
          <Field label="Primary Line Item" className="sm:col-span-2">
            <Input value={form.itemDesc} onChange={(e) => setForm({ ...form, itemDesc: e.target.value })} />
          </Field>
          <Field label="Rate (INR)">
            <Input type="number" min={0} value={form.itemRate} onChange={(e) => setForm({ ...form, itemRate: Number(e.target.value) })} />
          </Field>
          <Field label="Discount (INR)">
            <Input type="number" min={0} value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: Number(e.target.value) })} />
          </Field>
          <Field label="Demo Tax % (GST)" error={errors.taxPercent}>
            <Input type="number" min={0} max={50} value={form.taxPercent} onChange={(e) => setForm({ ...form, taxPercent: Number(e.target.value) })} />
          </Field>
          <Field label="Notes">
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Demo invoice note" />
          </Field>
        </form>
      </Modal>

      {/* Billing & Checklist Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetailId(null)}
        title={detail ? `${detail.invoiceNumber} — ${clientName(detail.clientRecordId)}` : ''}
        subtitle={detail ? `${detail.refId} • ${detail.deliveryMethod}` : ''}
        badge={detail ? <Badge>{detail.invoiceState}</Badge> : undefined}
        footer={
          detail && (
            <>
              <Button variant="outline" size="sm" onClick={() => setPrintRecord(detail)}>
                <Printer className="h-3.5 w-3.5" /> Printable Receipt
              </Button>
              {detail.invoiceState === 'Draft' && canApprove && (
                <Button variant="brass" size="sm" onClick={() => { postInvoice(detail.id); toast('Invoice posted', `${detail.invoiceNumber} posted to demo ledger.`); }}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Post Invoice
                </Button>
              )}
              {detail.invoiceState !== 'Voided' && canApprove && (
                <Button variant="danger" size="sm" onClick={() => setVoidTarget(detail)}>
                  <Ban className="h-3.5 w-3.5" /> Void
                </Button>
              )}
            </>
          )
        }
      >
        {detail && (() => {
          const totals = calculateDeliveryTotals(detail);
          return (
            <div className="space-y-4 text-xs">
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5 space-y-1.5">
                <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatINR(totals.subtotal, true)}</span></div>
                <div className="flex justify-between text-[var(--text-secondary)]"><span>Discount</span><span className="tabular-nums">-{formatINR(totals.discount, true)}</span></div>
                <div className="flex justify-between text-[var(--text-secondary)]"><span>Demo Tax ({detail.taxPercent}%)</span><span className="tabular-nums">{formatINR(totals.taxAmount, true)}</span></div>
                <div className="flex justify-between border-t border-[var(--border-default)] pt-1.5 text-sm font-semibold">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatINR(totals.grandTotal, true)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Net Paid (Demo)</span>
                  <span className="tabular-nums font-medium">{formatINR(totals.netPaid, true)}</span>
                </div>
                <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-400">
                  <span>Outstanding Balance</span>
                  <span className="tabular-nums">{detail.invoiceState === 'Voided' ? '₹0.00' : formatINR(totals.outstanding, true)}</span>
                </div>
              </div>

              {canEdit && detail.invoiceState !== 'Voided' && (
                <Field label="Delivery Status">
                  <Select
                    value={detail.status}
                    onChange={(e) => updateDelivery(detail.id, { status: e.target.value as DeliveryStatus })}
                  >
                    {DELIVERY_STATUSES.filter((s) => s !== 'Voided').map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </Select>
                </Field>
              )}

              {/* Checklist */}
              <div>
                <h4 className="mb-1.5 font-semibold uppercase tracking-wide text-[var(--text-muted)]">Handover Checklist</h4>
                <ul className="space-y-1.5">
                  {detail.checklist.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => toggleDeliveryChecklistItem(detail.id, item.id)}
                        className="flex w-full items-center gap-2 rounded-md border border-[var(--border-default)] px-3 py-2 text-left hover:bg-[var(--bg-elevated)]"
                      >
                        {item.done ? <CheckSquare className="h-4 w-4 text-emerald-600" /> : <Square className="h-4 w-4 text-[var(--text-muted)]" />}
                        <span className={item.done ? 'line-through text-[var(--text-muted)]' : ''}>{item.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Payment History */}
              <div>
                <h4 className="mb-1.5 font-semibold uppercase tracking-wide text-[var(--text-muted)]">Payment Ledger (Simulated)</h4>
                {detail.payments.length === 0 ? (
                  <p className="text-[var(--text-muted)]">No demo payments recorded yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {detail.payments.map((pm) => (
                      <li key={pm.id} className="flex items-center justify-between rounded-md border border-[var(--border-default)] px-3 py-2">
                        <div>
                          <p className="font-medium">{pm.type} &middot; {pm.method}</p>
                          <p className="text-[10px] text-[var(--text-muted)]">{pm.date} &middot; {pm.reference}</p>
                        </div>
                        <span className={`font-semibold tabular-nums ${pm.amount < 0 ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
                          {pm.amount < 0 ? '-' : '+'}{formatINR(Math.abs(pm.amount))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Record Payment */}
              {canEdit && detail.invoiceState !== 'Voided' && (
                <form onSubmit={handleRecordPayment} className="space-y-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3">
                  <p className="font-semibold text-[var(--text-primary)]">Record Payment / Refund (Demo)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Select value={payForm.type} onChange={(e) => setPayForm({ ...payForm, type: e.target.value as PaymentEntry['type'] })}>
                      <option value="Payment">Payment</option>
                      <option value="Deposit">Deposit</option>
                      <option value="Refund">Refund</option>
                    </Select>
                    <Input type="number" min={1} placeholder="Amount INR" value={payForm.amount || ''} onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })} />
                    <Select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value as PaymentEntry['method'] })}>
                      <option value="UPI (Demo)">UPI (Demo)</option>
                      <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
                      <option value="Card (Demo)">Card (Demo)</option>
                      <option value="Cash (Demo)">Cash (Demo)</option>
                    </Select>
                    <Input placeholder="Ref # (optional)" value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} />
                  </div>
                  <Button type="submit" variant="brass" size="sm" className="w-full">Log Demo Transaction</Button>
                </form>
              )}
            </div>
          );
        })()}
      </Drawer>

      {/* Void Modal */}
      <Modal
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title={`Void Invoice — ${voidTarget?.invoiceNumber ?? ''}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setVoidTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!voidTarget || !voidReason.trim()) {
                  toast('Reason required', 'Enter a reason before voiding.', 'warning');
                  return;
                }
                voidInvoice(voidTarget.id, voidReason.trim());
                toast('Invoice voided', `${voidTarget.invoiceNumber} marked voided (preserved for audit).`);
                setVoidTarget(null);
                setVoidReason('');
              }}
            >
              Confirm Void
            </Button>
          </>
        }
      >
        <p className="mb-3 text-xs text-[var(--text-secondary)]">
          Voided invoices are never deleted — they remain in history for audit consistency.
        </p>
        <Field label="Reason for Voiding" required>
          <Textarea value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
        </Field>
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        open={Boolean(printRecord)}
        onClose={() => setPrintRecord(null)}
        title="Printable Studio Receipt (Demo)"
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setPrintRecord(null)}>Close</Button>
            <Button variant="brass" onClick={printCurrentPage}>
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </Button>
          </>
        }
      >
        {printRecord && (() => {
          const totals = calculateDeliveryTotals(printRecord);
          return (
            <div className="print-sheet space-y-5 rounded-lg border border-[var(--border-default)] bg-white p-6 text-[#141413]">
              <div className="flex items-start justify-between border-b border-[#E4DDD0] pb-4">
                <div className="flex items-center gap-3">
                  <Logo size="lg" />
                  <div>
                    <h3 className="font-display text-lg font-bold">{settings.businessName}</h3>
                    <p className="text-[11px] text-[#5C584F]">{settings.address}</p>
                    <p className="text-[11px] text-[#5C584F]">{settings.phone} &middot; {settings.email}</p>
                    <p className="text-[10px] text-[#847E72]">GSTIN: {settings.gstinDemo}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-bold text-[#9E7E3E]">{printRecord.invoiceNumber}</p>
                  <p className="text-[11px] text-[#5C584F]">Delivery: {printRecord.refId}</p>
                  <p className="text-[11px] text-[#5C584F]">Date: {formatDate(printRecord.handoverDate, settings.dateFormat)}</p>
                  <p className="mt-1 inline-block rounded bg-[#F3ECDC] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#6E5422]">
                    {printRecord.invoiceState} (DEMO)
                  </p>
                </div>
              </div>

              <div className="text-xs">
                <p className="text-[#847E72]">Billed To</p>
                <p className="text-sm font-semibold">{clientName(printRecord.clientRecordId)}</p>
                <p className="text-[#5C584F]">Deliverables: {printRecord.deliverablesSummary}</p>
              </div>

              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-y border-[#141413] bg-[#F8F6F1]">
                    <th className="py-2 px-2 text-left">Description</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Rate</th>
                    <th className="py-2 px-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DDD0]">
                  {printRecord.lineItems.map((li) => (
                    <tr key={li.id}>
                      <td className="py-2 px-2">{li.description}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{li.quantity}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatINR(li.rate, true)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatINR(li.quantity * li.rate, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto max-w-xs space-y-1 text-xs">
                <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatINR(totals.subtotal, true)}</span></div>
                <div className="flex justify-between"><span>Discount</span><span className="tabular-nums">-{formatINR(totals.discount, true)}</span></div>
                <div className="flex justify-between"><span>Demo Tax ({printRecord.taxPercent}%)</span><span className="tabular-nums">{formatINR(totals.taxAmount, true)}</span></div>
                <div className="flex justify-between border-t border-[#141413] pt-1 text-sm font-bold"><span>Total Payable</span><span className="tabular-nums">{formatINR(totals.grandTotal, true)}</span></div>
                <div className="flex justify-between text-emerald-800"><span>Net Paid</span><span className="tabular-nums">{formatINR(totals.netPaid, true)}</span></div>
                <div className="flex justify-between font-semibold"><span>Balance Due</span><span className="tabular-nums">{formatINR(totals.outstanding, true)}</span></div>
              </div>

              <div className="border-t border-[#E4DDD0] pt-3 text-[10px] text-[#847E72] flex justify-between">
                <span>Demo receipt only — not a real tax invoice or payment confirmation.</span>
                <span>{BRANDING.poweredBy}</span>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
