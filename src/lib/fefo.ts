import type {
  AllocationLine,
  AllocationPlan,
  Batch,
  ExpiryStatus,
  Product,
} from "./types";

export const DAY_MS = 86_400_000;
export const WARNING_DAYS = 30;
export const CRITICAL_DAYS = 7;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(iso: string, days: number): string {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Whole days from today until `iso` (negative when already expired). */
export function daysUntil(iso: string, now: Date = new Date()): number {
  return Math.round((startOfDay(fromISODate(iso)).getTime() - startOfDay(now).getTime()) / DAY_MS);
}

export function expiryStatus(days: number): ExpiryStatus {
  if (days < 0) return "expired";
  if (days <= CRITICAL_DAYS) return "critical";
  if (days <= WARNING_DAYS) return "warning";
  return "healthy";
}

export const STATUS_META: Record<
  ExpiryStatus,
  { label: string; badge: string; dot: string; text: string }
> = {
  expired: {
    label: "Expired",
    badge: "bg-rose-50 text-rose-700 ring-rose-200",
    dot: "bg-rose-500",
    text: "text-rose-600",
  },
  critical: {
    label: "Critical",
    badge: "bg-orange-50 text-orange-700 ring-orange-200",
    dot: "bg-orange-500",
    text: "text-orange-600",
  },
  warning: {
    label: "Expiring soon",
    badge: "bg-amber-50 text-amber-700 ring-amber-200",
    dot: "bg-amber-400",
    text: "text-amber-600",
  },
  healthy: {
    label: "Healthy",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    dot: "bg-emerald-500",
    text: "text-emerald-600",
  },
};

export function formatDays(days: number): string {
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Expires today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export function formatDate(iso: string): string {
  return fromISODate(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
}

export function formatMoney(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

/** Batches of one product that still hold stock, soonest expiry first. */
export function fefoOrder(batches: Batch[], productId: string): Batch[] {
  return batches
    .filter((b) => b.productId === productId && b.qty > 0)
    .sort((a, b) => a.expiry.localeCompare(b.expiry) || a.received.localeCompare(b.received));
}

/** Batches of one product that still hold stock, oldest receipt first (plain FIFO). */
export function fifoOrder(batches: Batch[], productId: string): Batch[] {
  return batches
    .filter((b) => b.productId === productId && b.qty > 0)
    .sort((a, b) => a.received.localeCompare(b.received) || a.expiry.localeCompare(b.expiry));
}

function plan(
  product: Product | null,
  requested: number,
  ordered: Batch[],
  options: { allowExpired: boolean },
): AllocationPlan {
  const lines: AllocationLine[] = [];
  let remaining = Math.max(0, Math.floor(requested || 0));
  let allocated = 0;
  let ignoredExpired = 0;

  for (const batch of ordered) {
    const days = daysUntil(batch.expiry);
    if (days < 0 && !options.allowExpired) {
      ignoredExpired += batch.qty;
      continue;
    }
    if (remaining <= 0) break;
    const take = Math.min(batch.qty, remaining);
    if (take <= 0) continue;
    lines.push({
      batchId: batch.id,
      batchNo: batch.batchNo,
      expiry: batch.expiry,
      bin: batch.bin,
      available: batch.qty,
      qty: take,
      days,
      received: batch.received,
    });
    allocated += take;
    remaining -= take;
  }

  return {
    product,
    requested: Math.max(0, Math.floor(requested || 0)),
    lines,
    allocated,
    shortage: Math.max(0, remaining),
    ignoredExpired,
    feasible: remaining === 0 && requested > 0,
  };
}

export function allocateFEFO(
  product: Product | null,
  batches: Batch[],
  requested: number,
  options: { allowExpired: boolean },
): AllocationPlan {
  if (!product) return plan(null, requested, [], options);
  return plan(product, requested, fefoOrder(batches, product.id), options);
}

export function allocateFIFO(
  product: Product | null,
  batches: Batch[],
  requested: number,
  options: { allowExpired: boolean },
): AllocationPlan {
  if (!product) return plan(null, requested, [], options);
  return plan(product, requested, fifoOrder(batches, product.id), options);
}

/**
 * How many days of expiry exposure FEFO removes versus FIFO for the same
 * request, measured on the youngest batch each policy would ship. A positive
 * number means FEFO pulled the write-off window forward.
 */
export function fefoAdvantage(fefo: AllocationPlan, fifo: AllocationPlan): number {
  const tightest = (p: AllocationPlan) => {
    if (!p.lines.length) return null;
    return Math.min(...p.lines.map((l) => daysUntil(l.expiry)));
  };
  const a = tightest(fefo);
  const b = tightest(fifo);
  if (a === null || b === null) return 0;
  return Math.max(0, b - a);
}
