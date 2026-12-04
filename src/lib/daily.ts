import type { Bill } from '@/lib/supabase';

const CACHE_KEY = 'vbm_bills_cache_v1';

// Local mirror of saved bills so the daily summary and khata work
// instantly (and offline); refreshed from the database on every load.
export function loadCachedBills(): Bill[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (b): b is Bill =>
        b &&
        typeof b.id === 'string' &&
        typeof b.created_at === 'string' &&
        Array.isArray(b.items)
    );
  } catch {
    return [];
  }
}

export function saveCachedBills(bills: Bill[]): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(bills));
  } catch {
    // storage full or unavailable — stats just fall back to in-memory values
  }
}

export interface DailyStats {
  billCount: number;
  cashTotal: number;
  udhaarTotal: number;
}

function isSameDay(iso: string, ref: Date): boolean {
  const d = new Date(iso);
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

// Cash Bikri = cash-mode bills created today + udhaar bills PAID today.
// Udhaar Bikri = unpaid udhaar bills created today.
export function computeDailyStats(bills: Bill[], now = new Date()): DailyStats {
  const stats: DailyStats = { billCount: 0, cashTotal: 0, udhaarTotal: 0 };
  for (const bill of bills) {
    if (!bill || !isSameDay(bill.created_at, now)) continue;
    stats.billCount += 1;
    const total = Number(bill.total) || 0;
    if (bill.payment_mode === 'udhaar') {
      if (!bill.paid_at) {
        stats.udhaarTotal += total;
      } else if (isSameDay(bill.paid_at, now)) {
        stats.cashTotal += total;
      }
    } else {
      stats.cashTotal += total;
    }
  }
  return stats;
}

export function isPendingUdhaar(bill: Bill): boolean {
  return bill.payment_mode === 'udhaar' && !bill.paid_at;
}
