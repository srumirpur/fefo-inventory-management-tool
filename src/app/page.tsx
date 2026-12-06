"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  CalendarClock,
  ChevronRight,
  CircleAlert,
  PackageCheck,
  ShieldCheck,
  Trash2,
  TrendingDown,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Bar, Button, Card, CardHeader, Stat, StatusPill, cx } from "@/components/ui";
import {
  WARNING_DAYS,
  daysUntil,
  expiryStatus,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
} from "@/lib/fefo";
import { useStore } from "@/lib/store";
import type { Batch, Product } from "@/lib/types";

interface Row {
  batch: Batch;
  product: Product;
  days: number;
}

const MOVEMENT_ICON = {
  receive: ArrowDownToLine,
  pick: ArrowUpFromLine,
  dispose: Trash2,
  adjust: CircleAlert,
} as const;

export default function DashboardPage() {
  const { db } = useStore();

  const stats = useMemo(() => {
    const onHand = db.batches.filter((b) => b.qty > 0);
    const units = onHand.reduce((s, b) => s + b.qty, 0);
    const value = onHand.reduce((s, b) => {
      const p = db.products.find((x) => x.id === b.productId);
      return s + b.qty * (p?.unitCost ?? 0);
    }, 0);

    const rows: Row[] = onHand
      .map((b) => {
        const product = db.products.find((p) => p.id === b.productId)!;
        return { batch: b, product, days: daysUntil(b.expiry) };
      })
      .sort((a, b) => a.days - b.days);

    const by = (s: string) => rows.filter((r) => expiryStatus(r.days) === s);
    const expired = by("expired");
    const critical = by("critical");
    const warning = by("warning");
    const healthy = by("healthy");
    const atRisk = [...expired, ...critical, ...warning];

    const valueOf = (list: Row[]) =>
      list.reduce((s, r) => s + r.batch.qty * r.product.unitCost, 0);
    const unitsOf = (list: Row[]) => list.reduce((s, r) => s + r.batch.qty, 0);

    return {
      units,
      value,
      skus: db.products.length,
      expiringUnits: unitsOf(atRisk.filter((r) => r.days >= 0)),
      atRiskValue: valueOf(atRisk),
      expiredUnits: unitsOf(expired),
      expiredValue: valueOf(expired),
      counts: {
        expired: expired.length,
        critical: critical.length,
        warning: warning.length,
        healthy: healthy.length,
      },
      unitsBy: {
        expired: unitsOf(expired),
        critical: unitsOf(critical),
        warning: unitsOf(warning),
        healthy: unitsOf(healthy),
      },
      actNow: atRisk.slice(0, 6),
      totalBatches: onHand.length,
    };
  }, [db]);

  const coverage = useMemo(
    () =>
      db.products
        .map((product) => {
          const onHand = db.batches.filter((b) => b.productId === product.id).reduce((s, b) => s + b.qty, 0);
          const usable = db.batches
            .filter((b) => b.productId === product.id && daysUntil(b.expiry) >= 0)
            .reduce((s, b) => s + b.qty, 0);
          return { product, onHand, usable, ratio: product.minStock ? onHand / product.minStock : 1 };
        })
        .sort((a, b) => a.ratio - b.ratio)
        .slice(0, 5),
    [db],
  );

  const recent = db.movements.slice(0, 6);

  return (
    <div>
      <PageHeader
        eyebrow="Control tower"
        title="Expiry risk at a glance"
        description="FEFO releases the batch closest to expiry first. Everything below is measured against todays date, so the pick list is always enforceable."
        actions={
          <>
            <Link href="/receive">
              <Button variant="secondary">
                <ArrowDownToLine className="size-4" />
                Receive
              </Button>
            </Link>
            <Link href="/allocate">
              <Button variant="primary">
                <PackageCheck className="size-4" />
                New FEFO pick
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Units on hand"
          value={formatNumber(stats.units)}
          hint={`${formatNumber(stats.totalBatches)} active batches · ${stats.skus} SKUs`}
          icon={<Boxes className="size-4" />}
        />
        <Stat
          label="Inventory value"
          value={formatMoney(stats.value)}
          hint="At standard unit cost"
          icon={<ShieldCheck className="size-4" />}
          tone="indigo"
        />
        <Stat
          label={`Expiring ≤ ${WARNING_DAYS}d`}
          value={formatNumber(stats.expiringUnits)}
          hint={`${formatMoney(stats.atRiskValue)} of stock at risk`}
          icon={<CalendarClock className="size-4" />}
          tone="amber"
        />
        <Stat
          label="Expired stock"
          value={formatNumber(stats.expiredUnits)}
          hint={`${formatMoney(stats.expiredValue)} currently unsellable`}
          icon={<TrendingDown className="size-4" />}
          tone="rose"
        />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Act now — soonest expiry first"
            subtitle="Batches FEFO will hand out next. Clear these before they turn into write-offs."
            icon={<CalendarClock className="size-4" />}
            action={
              <Link
                href="/inventory"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                All batches <ChevronRight className="size-3.5" />
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="px-5 py-2.5 font-medium">Product / batch</th>
                  <th className="px-3 py-2.5 font-medium">Expiry</th>
                  <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                  <th className="px-5 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {stats.actNow.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-500">
                      Nothing inside the expiry window. Clean shelf.
                    </td>
                  </tr>
                ) : (
                  stats.actNow.map((row) => (
                    <tr
                      key={row.batch.id}
                      className="border-b border-slate-50 transition last:border-0 hover:bg-slate-50/60"
                    >
                      <td className="px-5 py-2.5">
                        <p className="font-medium text-slate-900">{row.product.name}</p>
                        <p className="text-xs text-slate-500">
                          {row.batch.batchNo} · bin {row.batch.bin}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-600">
                        {formatDate(row.batch.expiry)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-sm tabular-nums text-slate-700">
                        {formatNumber(row.batch.qty)}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <StatusPill days={row.days} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-3">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Shelf-life mix</h2>
            <p className="mt-0.5 text-xs text-slate-500">Units by expiry band</p>
            <div className="mt-4">
              <Bar
                segments={[
                  { value: stats.unitsBy.expired, className: "bg-rose-500", label: "Expired" },
                  { value: stats.unitsBy.critical, className: "bg-orange-500", label: "Critical ≤7d" },
                  { value: stats.unitsBy.warning, className: "bg-amber-400", label: "Warning ≤30d" },
                  { value: stats.unitsBy.healthy, className: "bg-emerald-500", label: "Healthy" },
                ]}
              />
            </div>
            <ul className="mt-4 space-y-2 text-xs">
              {[
                ["Expired", stats.unitsBy.expired, "bg-rose-500"],
                ["Critical (≤7 days)", stats.unitsBy.critical, "bg-orange-500"],
                ["Warning (≤30 days)", stats.unitsBy.warning, "bg-amber-400"],
                ["Healthy", stats.unitsBy.healthy, "bg-emerald-500"],
              ].map(([label, value, dot]) => (
                <li key={label as string} className="flex items-center gap-2">
                  <span className={cx("size-2 rounded-full", dot as string)} />
                  <span className="flex-1 text-slate-600">{label}</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatNumber(value as number)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Below minimum stock</h2>
              <Link href="/receive" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
                Replenish
              </Link>
            </div>
            <ul className="mt-3 space-y-3">
              {coverage.map(({ product, onHand, ratio }) => (
                <li key={product.id}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-700">{product.name}</span>
                    <span
                      className={cx(
                        "shrink-0 tabular-nums",
                        ratio < 1 ? "text-rose-600" : "text-slate-500",
                      )}
                    >
                      {formatNumber(onHand)} / {formatNumber(product.minStock)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cx("h-full rounded-full", ratio < 1 ? "bg-rose-500" : "bg-emerald-500")}
                      style={{ width: `${Math.min(100, ratio * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Recent movements"
            subtitle="Every receipt, pick and write-off is ledgered with its batch breakdown."
            icon={<Boxes className="size-4" />}
            action={
              <Link
                href="/movements"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Full ledger <ChevronRight className="size-3.5" />
              </Link>
            }
          />
          <ul className="divide-y divide-slate-50">
            {recent.map((m) => {
              const Icon = MOVEMENT_ICON[m.type];
              const tone =
                m.type === "receive"
                  ? "bg-emerald-50 text-emerald-600"
                  : m.type === "pick"
                    ? "bg-indigo-50 text-indigo-600"
                    : m.type === "dispose"
                      ? "bg-rose-50 text-rose-600"
                      : "bg-amber-50 text-amber-600";
              return (
                <li key={m.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className={cx("grid size-8 shrink-0 place-items-center rounded-lg", tone)}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{m.productName}</p>
                    <p className="truncate text-xs text-slate-500">
                      {m.reference} · {m.lines.length} batch{m.lines.length === 1 ? "" : "es"} ·{" "}
                      {formatDateTime(m.at)}
                    </p>
                  </div>
                  <span
                    className={cx(
                      "shrink-0 text-sm font-medium tabular-nums",
                      m.type === "receive" ? "text-emerald-600" : "text-slate-700",
                    )}
                  >
                    {m.type === "receive" ? "+" : "−"}
                    {formatNumber(m.qty)}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-5 text-white">
          <div className="absolute -top-16 -right-10 size-44 rounded-full bg-indigo-500/20 blur-2xl" />
          <p className="text-[11px] font-semibold tracking-[0.14em] text-indigo-300 uppercase">
            Policy check
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">Why FEFO, not FIFO?</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Older receipts do not always expire first. A late delivery of short-dated stock must leave
            before an older long-dated pallet. FEFO sorts by expiry date, not receipt date.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-white/5 p-2.5 ring-1 ring-white/10 ring-inset">
              <dt className="text-slate-400">Batches tracked</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums">
                {formatNumber(stats.totalBatches)}
              </dd>
            </div>
            <div className="rounded-lg bg-white/5 p-2.5 ring-1 ring-white/10 ring-inset">
              <dt className="text-slate-400">At-risk value</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums">
                {formatMoney(stats.atRiskValue)}
              </dd>
            </div>
          </dl>
          <Link href="/allocate">
            <Button className="mt-4 w-full bg-white text-slate-900 hover:bg-slate-100">
              Try the allocator
              <ChevronRight className="size-4" />
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}
