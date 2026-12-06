"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  Layers,
  Minus,
  PackageCheck,
  Plus,
  ScanLine,
  Sparkles,
  ThermometerSun,
} from "lucide-react";
import { PageHeader, Segmented } from "@/components/page-header";
import { Button, Card, CardHeader, Field, StatusPill, cx, inputClass } from "@/components/ui";
import {
  allocateFEFO,
  allocateFIFO,
  daysUntil,
  fefoAdvantage,
  fefoOrder,
  formatDate,
  formatDays,
  formatMoney,
  formatNumber,
  todayISO,
} from "@/lib/fefo";
import { useStore } from "@/lib/store";

export default function AllocatePage() {
  const { db, pick } = useStore();
  const [productId, setProductId] = useState(db.products[0]?.id ?? "");
  const [qty, setQty] = useState(50);
  const [mode, setMode] = useState<"fefo" | "fifo">("fefo");
  const [allowExpired, setAllowExpired] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [reference, setReference] = useState("SO-10420");
  const [customer, setCustomer] = useState("FreshMart #12");

  const product = db.products.find((p) => p.id === productId) ?? null;

  const ordered = useMemo(
    () => (product ? fefoOrder(db.batches, product.id) : []),
    [db.batches, product],
  );

  const plan = useMemo(
    () =>
      mode === "fefo"
        ? allocateFEFO(product, db.batches, qty, { allowExpired })
        : allocateFIFO(product, db.batches, qty, { allowExpired }),
    [mode, product, db.batches, qty, allowExpired],
  );

  const alt = useMemo(
    () =>
      mode === "fefo"
        ? allocateFIFO(product, db.batches, qty, { allowExpired })
        : allocateFEFO(product, db.batches, qty, { allowExpired }),
    [mode, product, db.batches, qty, allowExpired],
  );

  const advantage = mode === "fefo" ? fefoAdvantage(plan, alt) : fefoAdvantage(alt, plan);

  const overrideLines = Object.entries(overrides)
    .map(([batchNo, value]) => ({ batchNo, qty: value }))
    .filter((l) => l.qty > 0);
  const overrideTotal = overrideLines.reduce((s, l) => s + l.qty, 0);
  const useOverride = overrideLines.length > 0;

  const stock = ordered.reduce((s, b) => s + b.qty, 0);
  const usable = ordered.filter((b) => daysUntil(b.expiry) >= 0).reduce((s, b) => s + b.qty, 0);
  const doPick = () => {
    if (!product) return;
    const result = pick({
      productId: product.id,
      qty: useOverride ? overrideTotal : qty,
      reference,
      customer,
      allowExpired,
      manual: useOverride ? overrideLines : undefined,
    });
    if (result.ok) {
      setOverrides({});
      setQty(0);
    }
  };

  const earliest = ordered[0] ? daysUntil(ordered[0].expiry) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Allocation engine"
        title="FEFO pick & allocate"
        description="Enter what a customer wants and the engine walks the batch list in expiry order, consuming the soonest-expiring lot first. Override an individual batch if the picker needs to."
      />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        <div className="space-y-3 xl:col-span-1">
          <Card>
            <CardHeader title="Pick request" icon={<ScanLine className="size-4" />} />
            <div className="space-y-3 px-5 py-4">
              <Field label="Product">
                <select
                  value={productId}
                  onChange={(e) => {
                    setProductId(e.target.value);
                    setOverrides({});
                  }}
                  className={inputClass}
                >
                  {db.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.sku}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Quantity requested" hint={product ? `unit: ${product.unit}` : undefined}>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setQty((q) => Math.max(0, q - 10))}
                    className="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <Minus className="size-4" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={qty}
                    onChange={(e) => setQty(Math.max(0, Number(e.target.value)))}
                    className={cx(inputClass, "text-center text-base font-semibold tabular-nums")}
                  />
                  <button
                    onClick={() => setQty((q) => q + 10)}
                    className="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </Field>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-700">Policy</span>
                <Segmented
                  className="w-full [&>button]:flex-1"
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "fefo", label: "FEFO — expiry order" },
                    { value: "fifo", label: "FIFO — receipt order" },
                  ]}
                />
              </div>

              <Field label="Reference">
                <input value={reference} onChange={(e) => setReference(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Ship to">
                <input value={customer} onChange={(e) => setCustomer(e.target.value)} className={inputClass} />
              </Field>

              <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={allowExpired}
                  onChange={(e) => setAllowExpired(e.target.checked)}
                  className="mt-0.5 size-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-300"
                />
                <span>
                  Allow expired batches. Off by default — expired stock needs a quality release before it can
                  ship.
                </span>
              </label>

              <Button className="w-full" onClick={doPick} disabled={!plan.lines.length && !useOverride}>
                <PackageCheck className="size-4" />
                Commit pick
                {(useOverride ? overrideTotal : plan.allocated) > 0
                  ? ` · ${formatNumber(useOverride ? overrideTotal : plan.allocated)} ${product?.unit ?? ""}`
                  : ""}
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Stock position</h2>
              {earliest !== null ? <StatusPill days={earliest} /> : null}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-2.5">
                <dt className="text-slate-500">On hand</dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                  {formatNumber(stock)}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <dt className="text-slate-500">Usable (unexpired)</dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                  {formatNumber(usable)}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <dt className="text-slate-500">Batches</dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                  {ordered.length}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <dt className="text-slate-500">Stock value</dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                  {formatMoney(ordered.reduce((s, b) => s + b.qty * (product?.unitCost ?? 0), 0))}
                </dd>
              </div>
            </dl>
            {product ? (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-600">
                <ThermometerSun className="size-3.5 text-slate-400" />
                Store {product.storage.toLowerCase()} · min {formatNumber(product.minStock)} {product.unit}s
              </div>
            ) : null}
          </Card>
        </div>

        <div className="space-y-3 xl:col-span-2">
          <Card>
            <CardHeader
              title={`${mode.toUpperCase()} sequence`}
              subtitle={
                product
                  ? `${ordered.length} batches for ${product.sku}, soonest expiry first`
                  : "Select a product"
              }
              icon={<Layers className="size-4" />}
              action={
                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-1 text-slate-600">
                    <CalendarClock className="size-3.5" />
                    today {formatDate(todayISO())}
                  </span>
                </div>
              }
            />

            <div className="space-y-2 px-4 py-4">
              {ordered.length === 0 ? (
                <p className="px-2 py-8 text-center text-sm text-slate-500">
                  No stock available for this product.
                </p>
              ) : (
                ordered.map((batch, index) => {
                  const days = daysUntil(batch.expiry);
                  const line = plan.lines.find((l) => l.batchId === batch.id);
                  const isExpired = days < 0;
                  const manual = overrides[batch.batchNo] ?? 0;
                  const taken = manual > 0 ? manual : (line?.qty ?? 0);
                  const pct = batch.qty ? Math.min(100, (taken / batch.qty) * 100) : 0;
                  return (
                    <div
                      key={batch.id}
                      className={cx(
                        "animate-row rounded-xl border p-3 transition",
                        taken > 0
                          ? "border-indigo-200 bg-indigo-50/40"
                          : isExpired
                            ? "border-slate-200 bg-slate-50/60"
                            : "border-slate-200 bg-white",
                      )}
                      style={{ animationDelay: `${index * 30}ms` }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <span
                            className={cx(
                              "grid size-7 shrink-0 place-items-center rounded-lg text-xs font-semibold",
                              taken > 0
                                ? "bg-indigo-600 text-white"
                                : "bg-slate-100 text-slate-500",
                            )}
                          >
                            {index + 1}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-medium text-slate-800">
                                {batch.batchNo}
                              </span>
                              <StatusPill days={days} />
                              {batch.bin ? (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                                  bin {batch.bin}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              expires {formatDate(batch.expiry)} · received {formatDate(batch.received)} ·{" "}
                              {batch.supplier}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <p className="text-sm font-semibold tabular-nums text-slate-900">
                              {formatNumber(batch.qty)}
                            </p>
                            <p className="text-[10px] tracking-wide text-slate-400 uppercase">available</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={batch.qty}
                              value={manual || ""}
                              placeholder="0"
                              onChange={(e) => {
                                const value = Math.max(0, Math.min(batch.qty, Number(e.target.value)));
                                setOverrides((prev) => ({ ...prev, [batch.batchNo]: value }));
                              }}
                              className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-right text-xs tabular-nums outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={cx(
                              "h-full rounded-full transition-all",
                              manual > 0 ? "bg-amber-400" : "bg-indigo-500",
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-24 shrink-0 text-right text-[11px] text-slate-500 tabular-nums">
                          {taken > 0 ? `take ${formatNumber(taken)}` : "not touched"}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Allocation summary"
                subtitle={useOverride ? "Manual override active" : `Auto ${mode.toUpperCase()}`}
                icon={<CheckCircle2 className="size-4" />}
              />
              <div className="px-5 py-4">
                {!plan.lines.length && !useOverride ? (
                  <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                    <CircleAlert className="mt-0.5 size-4 shrink-0 text-slate-400" />
                    Enter a quantity above 0 to see how the engine splits it across batches.
                  </div>
                ) : (
                  <>
                    <ul className="space-y-1.5">
                      {(useOverride
                        ? overrideLines.map((l) => {
                            const b = ordered.find((x) => x.batchNo === l.batchNo)!;
                            return { batchNo: l.batchNo, qty: l.qty, expiry: b.expiry };
                          })
                        : plan.lines
                      ).map((l) => (
                        <li key={l.batchNo} className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-slate-700">{l.batchNo}</span>
                          <span className="flex-1 border-b border-dashed border-slate-200" />
                          <span className="tabular-nums text-slate-500">{formatDays(daysUntil(l.expiry))}</span>
                          <span className="w-14 text-right font-medium tabular-nums text-slate-900">
                            {formatNumber(l.qty)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs">
                      <Row label="Requested" value={formatNumber(useOverride ? overrideTotal : plan.requested)} />
                      <Row
                        label="Allocated"
                        value={formatNumber(useOverride ? overrideTotal : plan.allocated)}
                        strong
                      />
                      {(useOverride ? 0 : plan.shortage) > 0 ? (
                        <Row
                          label="Shortfall"
                          value={formatNumber(plan.shortage)}
                          className="text-rose-600"
                        />
                      ) : null}
                      {(useOverride ? 0 : plan.ignoredExpired) > 0 && !allowExpired ? (
                        <Row
                          label="Expired units held back"
                          value={formatNumber(plan.ignoredExpired)}
                          className="text-orange-600"
                        />
                      ) : null}
                    </div>
                  </>
                )}
              </div>
            </Card>

            <Card className="bg-gradient-to-br from-indigo-50 to-white">
              <CardHeader
                title="FEFO vs FIFO"
                subtitle="Expiry exposure removed versus receipt-date picking"
                icon={<Sparkles className="size-4" />}
              />
              <div className="px-5 py-4">
                <p className="text-3xl font-semibold tracking-tight text-indigo-700 tabular-nums">
                  {advantage} <span className="text-base font-medium text-indigo-500">days</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {advantage > 0
                    ? `FEFO pulls stock ${advantage} day${advantage === 1 ? "" : "s"} closer to its expiry than a receipt-date pick would — that much risk leaves the shelf before it turns into a write-off.`
                    : "Both policies ship the same batches for this request. FEFO only diverges when a newer receipt has a shorter expiry than an older one."}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-white/70 p-2.5 ring-1 ring-indigo-100 ring-inset">
                    <p className="text-slate-500">FEFO outlet</p>
                    <p className="mt-0.5 font-medium text-slate-900">
                      {fefoOrder(db.batches, productId)[0]
                        ? formatDays(daysUntil(fefoOrder(db.batches, productId)[0].expiry))
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/70 p-2.5 ring-1 ring-indigo-100 ring-inset">
                    <p className="text-slate-500">Shortfall</p>
                    <p className="mt-0.5 font-medium text-slate-900">
                      {formatNumber(useOverride ? 0 : plan.shortage)} {product?.unit ?? ""}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {plan.shortage > 0 && !useOverride ? (
            <Card className="border-amber-200 bg-amber-50/60 p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                <div className="text-xs text-amber-800">
                  <p className="font-medium">
                    Only {formatNumber(plan.allocated)} of {formatNumber(plan.requested)} can be covered.
                  </p>
                  <p className="mt-0.5 leading-relaxed">
                    Short by {formatNumber(plan.shortage)} {product?.unit}s on unexpired batches (usable
                    stock: {formatNumber(usable)}). Committing now ships a partial order and leaves the
                    balance backordered — raise a replenishment PO for {product?.sku} to cover it.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  strong,
  className,
}: {
  label: string;
  value: string;
  strong?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("flex items-center justify-between", className)}>
      <span className="text-slate-500">{label}</span>
      <span className={cx("tabular-nums", strong ? "font-semibold text-slate-900" : "text-slate-700")}>
        {value}
      </span>
    </div>
  );
}
