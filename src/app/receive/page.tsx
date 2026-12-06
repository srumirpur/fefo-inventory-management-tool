"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  CalendarClock,
  CheckCircle2,
  Package,
  Plus,
  ThermometerSnowflake,
  ThermometerSun,
  Warehouse,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, Card, CardHeader, Field, Modal, StatusPill, cx, inputClass } from "@/components/ui";
import { addDays, daysUntil, formatDate, formatNumber, todayISO } from "@/lib/fefo";
import { useStore } from "@/lib/store";
import type { StorageCondition } from "@/lib/types";

const SHELF_LIFE = [30, 90, 180, 365, 730];

export default function ReceivePage() {
  const { db, receive, addProduct, nextBatchNo } = useStore();
  const [productId, setProductId] = useState(db.products[0]?.id ?? "");
  const [qty, setQty] = useState(120);
  const [expiry, setExpiry] = useState(addDays(todayISO(), 180));
  const [batchNo, setBatchNo] = useState("");
  const [supplier, setSupplier] = useState("");
  const [bin, setBin] = useState("");
  const [reference, setReference] = useState("");
  const [newProductOpen, setNewProductOpen] = useState(false);

  const [np, setNp] = useState({
    sku: "",
    name: "",
    category: "Pharmaceutical",
    unit: "box",
    unitCost: 5,
    minStock: 100,
    storage: "Ambient" as StorageCondition,
    openingQty: 0,
    expiryDays: 365,
  });

  const product = db.products.find((p) => p.id === productId) ?? null;
  const days = expiry ? daysUntil(expiry) : 0;
  const suggestedBatch = useMemo(
    () => (productId ? nextBatchNo(productId) : ""),
    // recompute when stock or product changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [productId, db.batches.length],
  );

  const recentReceipts = db.movements.filter((m) => m.type === "receive").slice(0, 6);

  function submit() {
    const result = receive({
      productId,
      qty,
      expiry,
      batchNo: batchNo || suggestedBatch,
      supplier,
      bin,
      reference,
    });
    if (result.ok) {
      setBatchNo("");
      setQty(0);
      setReference("");
    }
  }

  const storageIcon = (s: StorageCondition) =>
    s === "Frozen" ? (
      <ThermometerSnowflake className="size-3.5" />
    ) : s === "Chilled" ? (
      <ThermometerSun className="size-3.5 rotate-180" />
    ) : (
      <Package className="size-3.5" />
    );

  return (
    <div>
      <PageHeader
        eyebrow="Inbound"
        title="Receive stock"
        description="Every receipt creates or tops up a batch with its own expiry date. Expiry is mandatory — FEFO cannot work without it."
        actions={
          <Button variant="secondary" onClick={() => setNewProductOpen(true)}>
            <Plus className="size-4" />
            New product
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title="Goods receipt" subtitle="Creates a GRN movement in the ledger" icon={<Warehouse className="size-4" />} />
          <div className="grid gap-3 px-5 py-4 sm:grid-cols-2">
            <Field label="Product" className="sm:col-span-2">
              <select value={productId} onChange={(e) => setProductId(e.target.value)} className={inputClass}>
                {db.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.sku} · {p.storage}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Quantity received" hint={product ? product.unit : undefined}>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className={cx(inputClass, "tabular-nums")}
              />
            </Field>

            <Field label="Expiry date" hint={expiry ? `${days}d from today` : "required"}>
              <input
                type="date"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                className={cx(inputClass, "tabular-nums")}
              />
            </Field>

            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500">Quick shelf life:</span>
                {SHELF_LIFE.map((d) => (
                  <button
                    key={d}
                    onClick={() => setExpiry(addDays(todayISO(), d))}
                    className={cx(
                      "rounded-full px-2 py-0.5 text-[11px] font-medium transition",
                      days === d ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                    )}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            <Field label="Batch number" hint="auto if blank">
              <input
                value={batchNo}
                onChange={(e) => setBatchNo(e.target.value)}
                placeholder={suggestedBatch}
                className={cx(inputClass, "font-mono")}
              />
            </Field>

            <Field label="Bin / location">
              <input
                value={bin}
                onChange={(e) => setBin(e.target.value)}
                placeholder="e.g. A-02-01"
                className={cx(inputClass, "font-mono")}
              />
            </Field>

            <Field label="Supplier">
              <input
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Supplier name"
                className={inputClass}
              />
            </Field>

            <Field label="GRN reference" hint="auto if blank">
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="GRN-8822"
                className={cx(inputClass, "font-mono")}
              />
            </Field>

            <div className="sm:col-span-2">
              <div
                className={cx(
                  "flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-xs ring-1 ring-inset",
                  days < 0
                    ? "bg-rose-50 text-rose-700 ring-rose-200"
                    : days <= 30
                      ? "bg-amber-50 text-amber-700 ring-amber-200"
                      : "bg-emerald-50 text-emerald-700 ring-emerald-200",
                )}
              >
                <CalendarClock className="mt-0.5 size-4 shrink-0" />
                <span>
                  {days < 0
                    ? "This expiry date is already in the past. The batch will be received into quarantine and flagged for disposal."
                    : days <= 30
                      ? `Short-dated delivery: expires ${formatDate(expiry)}. FEFO will push it to the front of every pick queue.`
                      : `Received stock expires ${formatDate(expiry)} — ${days} days of usable shelf life.`}
                </span>
              </div>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-500">
                New on-hand after receipt:{" "}
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatNumber(
                    (db.batches.filter((b) => b.productId === productId).reduce((s, b) => s + b.qty, 0) || 0) +
                      Math.max(0, qty || 0),
                  )}
                </span>{" "}
                {product?.unit}s
              </p>
              <Button onClick={submit} disabled={!qty || qty <= 0}>
                <ArrowDownToLine className="size-4" />
                Post receipt
              </Button>
            </div>
          </div>
        </Card>

        <div className="space-y-3 xl:col-span-2">
          <Card>
            <CardHeader title="Batch queue for this SKU" subtitle="Soonest expiry first" icon={<CalendarClock className="size-4" />} />
            <ul className="divide-y divide-slate-50">
              {db.batches
                .filter((b) => b.productId === productId && b.qty > 0)
                .sort((a, b) => a.expiry.localeCompare(b.expiry))
                .map((b, i) => (
                  <li key={b.id} className="flex items-center gap-3 px-5 py-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-md bg-slate-100 text-[11px] font-semibold text-slate-600">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs text-slate-800">{b.batchNo}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatDate(b.expiry)} · bin {b.bin}
                      </p>
                    </div>
                    <span className="text-xs font-medium tabular-nums text-slate-700">{b.qty}</span>
                    <StatusPill days={daysUntil(b.expiry)} />
                  </li>
                ))}
              {db.batches.filter((b) => b.productId === productId && b.qty > 0).length === 0 ? (
                <li className="px-5 py-8 text-center text-xs text-slate-500">No stock yet for this SKU.</li>
              ) : null}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Latest receipts" icon={<CheckCircle2 className="size-4" />} />
            <ul className="divide-y divide-slate-50">
              {recentReceipts.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-slate-800">{m.productName}</p>
                    <p className="text-[11px] text-slate-500">
                      {m.reference} · {m.lines[0]?.batchNo}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-emerald-600 tabular-nums">+{m.qty}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Modal
        open={newProductOpen}
        onClose={() => setNewProductOpen(false)}
        title="Add a product"
        subtitle="Catalogue entries drive batching, costing and minimum-stock alerts."
        width="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setNewProductOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const res = addProduct(np);
                if (res.ok) {
                  setNewProductOpen(false);
                  setNp({ ...np, sku: "", name: "", openingQty: 0 });
                }
              }}
            >
              <Plus className="size-4" />
              Add product
            </Button>
          </div>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Product name" className="sm:col-span-2">
            <input value={np.name} onChange={(e) => setNp({ ...np, name: e.target.value })} className={inputClass} />
          </Field>
          <Field label="SKU" hint="auto if blank">
            <input
              value={np.sku}
              onChange={(e) => setNp({ ...np, sku: e.target.value })}
              className={cx(inputClass, "font-mono")}
            />
          </Field>
          <Field label="Category">
            <input value={np.category} onChange={(e) => setNp({ ...np, category: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Unit">
            <input value={np.unit} onChange={(e) => setNp({ ...np, unit: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Unit cost (USD)">
            <input
              type="number"
              step="0.01"
              value={np.unitCost}
              onChange={(e) => setNp({ ...np, unitCost: Number(e.target.value) })}
              className={inputClass}
            />
          </Field>
          <Field label="Minimum stock">
            <input
              type="number"
              value={np.minStock}
              onChange={(e) => setNp({ ...np, minStock: Number(e.target.value) })}
              className={inputClass}
            />
          </Field>
          <Field label="Storage condition">
            <select
              value={np.storage}
              onChange={(e) => setNp({ ...np, storage: e.target.value as StorageCondition })}
              className={inputClass}
            >
              {(["Ambient", "Chilled", "Frozen"] as StorageCondition[]).map((s) => (
                <option key={s} value={s}>
                  {storageIcon(s)} {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Opening quantity" hint="optional">
            <input
              type="number"
              min={0}
              value={np.openingQty}
              onChange={(e) => setNp({ ...np, openingQty: Number(e.target.value) })}
              className={inputClass}
            />
          </Field>
          <Field label="Opening shelf life (days)" hint="optional">
            <input
              type="number"
              min={1}
              value={np.expiryDays}
              onChange={(e) => setNp({ ...np, expiryDays: Number(e.target.value) })}
              className={inputClass}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
