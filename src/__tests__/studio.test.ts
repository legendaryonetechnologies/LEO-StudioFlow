import { describe, expect, it } from 'vitest';
import {
  calculateInvoiceTotals,
  calculateProjectProgressFromShotList,
  computeDashboardKPIs,
  detectBookingConflicts,
  rangesOverlap,
} from '@/lib/calculations';
import { validateBooking, validateClientPackage } from '@/lib/validation';
import { validateBackupJson } from '@/lib/exports';
import { createSeedState } from '@/data/seed';

describe('LEO StudioFlow — Calculations & Domain Logic', () => {
  it('computes invoice subtotal, discount, GST, net paid, refunds, and outstanding accurately', () => {
    const totals = calculateInvoiceTotals(
      [
        { id: '1', description: 'Royal Muhurtham Signature Package', quantity: 1, rate: 185000 },
        { id: '2', description: 'Framed Canvas', quantity: 2, rate: 5000 },
      ],
      10000, // discount
      18, // 18% GST
      [
        { id: 'p1', date: '2026-12-01', amount: 55000, method: 'Bank Transfer (Demo)', reference: 'R1', note: '', type: 'Deposit' },
        { id: 'p2', date: '2026-12-10', amount: 75000, method: 'UPI (Demo)', reference: 'R2', note: '', type: 'Payment' },
        { id: 'p3', date: '2026-12-15', amount: -5000, method: 'UPI (Demo)', reference: 'R3', note: '', type: 'Refund' },
      ]
    );

    expect(totals.subtotal).toBe(195000);
    expect(totals.discount).toBe(10000);
    expect(totals.taxableAmount).toBe(185000);
    expect(totals.taxAmount).toBe(33300);
    expect(totals.grandTotal).toBe(218300);
    expect(totals.paidAmount).toBe(130000);
    expect(totals.refundedAmount).toBe(5000);
    expect(totals.netPaid).toBe(125000);
    expect(totals.outstanding).toBe(93300);
  });

  it('detects overlapping crew and equipment conflicts in bookings', () => {
    const seed = createSeedState();
    const conflictBooking = seed.bookings.find((b) => b.id === 'bk_3')!;
    const conflicts = detectBookingConflicts(conflictBooking, seed.bookings);

    expect(conflicts.length).toBeGreaterThanOrEqual(2);
    expect(conflicts.some((c) => c.type === 'photographer' && c.refId === 'BKG-2026-202')).toBe(true);
    expect(conflicts.some((c) => c.type === 'equipment' && c.refId === 'BKG-2026-202')).toBe(true);
  });

  it('correctly evaluates time range overlap', () => {
    expect(rangesOverlap('2026-12-27T09:00', '2026-12-27T15:00', '2026-12-27T14:00', '2026-12-27T18:00')).toBe(true);
    expect(rangesOverlap('2026-12-27T09:00', '2026-12-27T12:00', '2026-12-27T12:00', '2026-12-27T16:00')).toBe(false);
  });

  it('calculates project completion % from shot list items', () => {
    const pct = calculateProjectProgressFromShotList([
      { completed: true },
      { completed: true },
      { completed: false },
      { completed: true },
    ]);
    expect(pct).toBe(75);
  });

  it('computes realistic non-zero KPIs from seed data', () => {
    const seed = createSeedState();
    const kpis = computeDashboardKPIs(seed, 'all');
    expect(kpis.upcomingShoots).toBeGreaterThan(0);
    expect(kpis.pendingEdits).toBeGreaterThan(0);
    expect(kpis.selectionApprovals).toBeGreaterThan(0);
    expect(kpis.albumJobs).toBeGreaterThan(0);
    expect(kpis.outstandingBilling).toBeGreaterThan(0);
    expect(kpis.conflictCount).toBeGreaterThan(0);
  });
});

describe('LEO StudioFlow — Validation & Backup', () => {
  it('flags invalid client quote fields', () => {
    const errs = validateClientPackage({
      clientName: '',
      contact: 'abc',
      email: 'bad-email',
      eventType: '',
      packageId: '',
      hours: 0,
      price: -100,
      discount: 500,
      deliverables: '',
    });
    expect(errs.clientName).toBeTruthy();
    expect(errs.contact).toBeTruthy();
    expect(errs.email).toBeTruthy();
    expect(errs.hours).toBeTruthy();
    expect(errs.price).toBeTruthy();
  });

  it('flags booking when end time is before start time', () => {
    const errs = validateBooking({
      clientRecordId: 'cl_1',
      shootTitle: 'Test Shoot',
      venue: 'Chennai',
      startDateTime: '2026-12-28T15:00',
      endDateTime: '2026-12-28T10:00',
      photographerId: 'st_2',
      durationHours: 5,
      depositAmount: 1000,
    });
    expect(errs.endDateTime).toBeTruthy();
  });

  it('validates JSON backup payloads cleanly', () => {
    const seed = createSeedState();
    const valid = validateBackupJson(JSON.stringify({ schemaVersion: 1, data: seed }));
    expect(valid.ok).toBe(true);

    const invalid = validateBackupJson('{"foo":"bar"}');
    expect(invalid.ok).toBe(false);
  });
});
