import type {
  BookingCrewRecord,
  DeliveryBillingRecord,
  InvoiceLineItem,
  PaymentEntry,
  StudioStateData,
} from '@/types/studio';
import { roundCurrency } from '@/lib/utils';

export interface InvoiceTotals {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  refundedAmount: number;
  netPaid: number;
  outstanding: number;
}

export function calculateInvoiceTotals(
  lineItems: InvoiceLineItem[],
  discountAmount: number,
  taxPercent: number,
  payments: PaymentEntry[]
): InvoiceTotals {
  const subtotal = roundCurrency(
    lineItems.reduce((sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.rate), 0)
  );
  const discount = roundCurrency(Math.min(Math.max(0, discountAmount), subtotal));
  const taxableAmount = roundCurrency(Math.max(0, subtotal - discount));
  const safeTaxPct = Math.min(Math.max(0, taxPercent), 100);
  const taxAmount = roundCurrency((taxableAmount * safeTaxPct) / 100);
  const grandTotal = roundCurrency(taxableAmount + taxAmount);

  const paidAmount = roundCurrency(
    payments.filter((p) => p.amount > 0).reduce((sum, p) => sum + p.amount, 0)
  );
  const refundedAmount = roundCurrency(
    payments.filter((p) => p.amount < 0).reduce((sum, p) => sum + Math.abs(p.amount), 0)
  );
  const netPaid = roundCurrency(paidAmount - refundedAmount);
  const outstanding = roundCurrency(Math.max(0, grandTotal - netPaid));

  return {
    subtotal,
    discount,
    taxableAmount,
    taxAmount,
    grandTotal,
    paidAmount,
    refundedAmount,
    netPaid,
    outstanding,
  };
}

export function calculateDeliveryTotals(record: DeliveryBillingRecord): InvoiceTotals {
  return calculateInvoiceTotals(
    record.lineItems,
    record.discountAmount,
    record.taxPercent,
    record.payments
  );
}

export function rangesOverlap(
  aStartIso: string,
  aEndIso: string,
  bStartIso: string,
  bEndIso: string
): boolean {
  const aStart = new Date(aStartIso).getTime();
  const aEnd = new Date(aEndIso).getTime();
  const bStart = new Date(bStartIso).getTime();
  const bEnd = new Date(bEndIso).getTime();
  if ([aStart, aEnd, bStart, bEnd].some(Number.isNaN)) return false;
  return aStart < bEnd && bStart < aEnd;
}

export interface BookingConflict {
  bookingId: string;
  refId: string;
  shootTitle: string;
  type: 'photographer' | 'equipment' | 'second_shooter';
  resourceId: string;
  windowLabel: string;
}

export function detectBookingConflicts(
  candidate: {
    id?: string;
    startDateTime: string;
    endDateTime: string;
    photographerId: string;
    secondShooterId?: string;
    equipmentIds: string[];
    status?: BookingCrewRecord['status'];
  },
  allBookings: BookingCrewRecord[]
): BookingConflict[] {
  if (candidate.status === 'Cancelled') return [];
  const conflicts: BookingConflict[] = [];

  for (const existing of allBookings) {
    if (existing.archived) continue;
    if (candidate.id && existing.id === candidate.id) continue;
    if (existing.status === 'Cancelled' || existing.status === 'Completed') continue;

    if (!rangesOverlap(candidate.startDateTime, candidate.endDateTime, existing.startDateTime, existing.endDateTime)) {
      continue;
    }

    const windowLabel = `${existing.startDateTime.slice(0, 16).replace('T', ' ')}`;

    if (
      candidate.photographerId &&
      (existing.photographerId === candidate.photographerId ||
        existing.secondShooterId === candidate.photographerId)
    ) {
      conflicts.push({
        bookingId: existing.id,
        refId: existing.refId,
        shootTitle: existing.shootTitle,
        type: 'photographer',
        resourceId: candidate.photographerId,
        windowLabel,
      });
    }

    if (
      candidate.secondShooterId &&
      (existing.photographerId === candidate.secondShooterId ||
        existing.secondShooterId === candidate.secondShooterId)
    ) {
      conflicts.push({
        bookingId: existing.id,
        refId: existing.refId,
        shootTitle: existing.shootTitle,
        type: 'second_shooter',
        resourceId: candidate.secondShooterId,
        windowLabel,
      });
    }

    for (const eqId of candidate.equipmentIds) {
      if (existing.equipmentIds.includes(eqId)) {
        conflicts.push({
          bookingId: existing.id,
          refId: existing.refId,
          shootTitle: existing.shootTitle,
          type: 'equipment',
          resourceId: eqId,
          windowLabel,
        });
      }
    }
  }

  return conflicts;
}

export function calculateProjectProgressFromShotList(
  shotList: { completed: boolean }[],
  fallbackProgress = 0
): number {
  if (shotList.length === 0) return Math.min(100, Math.max(0, fallbackProgress));
  const done = shotList.filter((s) => s.completed).length;
  return Math.round((done / shotList.length) * 100);
}

export interface DashboardKPIs {
  upcomingShoots: number;
  pendingEdits: number;
  selectionApprovals: number;
  albumJobs: number;
  outstandingBilling: number;
  collectedRevenue: number;
  totalBilled: number;
  activeClients: number;
  conflictCount: number;
}

export function computeDashboardKPIs(
  state: StudioStateData,
  branchId = 'all'
): DashboardKPIs {
  const now = Date.now();
  const matchesBranch = (itemBranchId: string) => branchId === 'all' || itemBranchId === branchId;

  const activeBookings = state.bookings.filter((b) => !b.archived && matchesBranch(b.branchId));
  const upcomingShoots = activeBookings.filter((b) => {
    const t = new Date(b.startDateTime).getTime();
    return (
      !Number.isNaN(t) &&
      t >= now - 1000 * 60 * 60 * 12 &&
      (b.status === 'Tentative' || b.status === 'Confirmed' || b.status === 'Rescheduled' || b.status === 'In Progress')
    );
  }).length;

  let conflictCount = 0;
  for (const b of activeBookings) {
    if (b.status !== 'Cancelled' && b.status !== 'Completed') {
      if (detectBookingConflicts(b, activeBookings).length > 0) {
        conflictCount++;
      }
    }
  }

  const activeProjects = state.projects.filter((p) => !p.archived && matchesBranch(p.branchId));
  const pendingEdits = activeProjects.filter(
    (p) => p.status === 'Ingest & Backup' || p.status === 'Culling' || p.status === 'Editing'
  ).length;

  const activeProjectIds = new Set(activeProjects.map((p) => p.id));
  const selectionApprovals = state.gallery.filter(
    (g) =>
      !g.archived &&
      activeProjectIds.has(g.projectId) &&
      (g.status === 'Pending Review' || g.status === 'Retouch Requested' || g.status === 'Shortlisted')
  ).length;

  const albumJobs = state.albums.filter(
    (a) =>
      !a.archived &&
      matchesBranch(a.branchId) &&
      a.status !== 'Print Received'
  ).length;

  const activeDeliveries = state.deliveries.filter(
    (d) => !d.archived && matchesBranch(d.branchId) && d.invoiceState !== 'Voided' && d.status !== 'Voided'
  );

  let outstandingBilling = 0;
  let collectedRevenue = 0;
  let totalBilled = 0;

  for (const d of activeDeliveries) {
    const totals = calculateDeliveryTotals(d);
    if (d.invoiceState === 'Posted') {
      totalBilled += totals.grandTotal;
      collectedRevenue += totals.netPaid;
      outstandingBilling += totals.outstanding;
    } else {
      collectedRevenue += totals.netPaid;
    }
  }

  const activeClients = state.clients.filter(
    (c) => !c.archived && matchesBranch(c.branchId) && c.status !== 'Lost'
  ).length;

  return {
    upcomingShoots,
    pendingEdits,
    selectionApprovals,
    albumJobs,
    outstandingBilling: roundCurrency(outstandingBilling),
    collectedRevenue: roundCurrency(collectedRevenue),
    totalBilled: roundCurrency(totalBilled),
    activeClients,
    conflictCount,
  };
}
