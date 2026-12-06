"use client";

import Link from "next/link";
import { Fragment } from "react";
import { useMemo, useState } from "react";
import {
  ChevronDown,
  Download,
  PackageSearch,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Warehouse,
} from "lucide-react";
import { PageHeader, Segmented } from "@/components/page-header";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  StatusPill,
  cx,
  inputClass,
} from "@/components/ui";
import {
  WARNING_DAYS,
  daysUntil,
  expiryStatus,
  formatDate,
  formatMoney,
  formatNumber,
} from "@/lib/fefo";
import { useStore } from "@/lib/store";
import type { ExpiryStatus } from "@/lib/types";

type StatusFilter = "all" | ExpiryStatus;
type SortKey = "expiry" | "qty" | "product";

const STATUS_TABS: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "expired", label: "Expired" },
  { value: "critical", label: "≤7 days" },
  { value: "warning", label: `≤${WARNING_DAYS} days` },
  { value: "healthy", label: "Healthy" },
];

export default function InventoryPage() {
  const { db, dispose, adjust } = useStore();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortKey>("expiry");
  const [showZero, setShowZero] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [writeOff, setWriteOff] = useState<{ batchId: string; qty: number; reason: string } | null>(null);
  const [adjustModal, setAdjustModal] = useState<{ batchId: string; qty: number } | null>(null);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(db.products.map((p) => p.category)))],
    [db.products],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.batches
      .map((batch) => {
        const product = db.products.find((p) => p.id === batch.productId);
        return product ? { batch, product, days: daysUntil(batch.expiry) } : null;
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .filter((r) => (showZero ? true : r.batch.qty > 0))
      .filter((r) => (status === "all" ? true : expiryStatus(r.days) === status))
      .filter((r) => (category === "all" ? true : r.product.category === category))
      .filter((r) =>
        q
          ? r.product.name.toLowerCase().includes(q) ||
            r.product.sku.toLowerCase().includes(q) ||
            r.batch.batchNo.toLowerCase().includes(q) ||
            r.batch.bin.toLowerCase().includes(q) ||
            r.batch.supplier.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => {
        if (sort === "qty") return b.batch.qty - a.batch.qty;
        if (sort === "product") return a.product.name.localeCompare(b.product.name);
        return a.days - b.days;
      });
  }, [db, query, status, category, sort, showZero]);

  const totals = useMemo(
    () => ({
      units: rows.reduce((s, r) => s + r.batch.qty, 0),
      value: rows.reduce((s, r) => s + r.batch.qty * r.product.unitCost, 0),
    }),
    [rows],
  );

  const byProduct = useMemo(() => {
    const map = new Map<string, { qty: number; value: number; batches: number }>();
    for (const r of rows) {
      const prev = map.get(r.product.id) ?? { qty: 0, value: 0, batches: 0 };
      map.set(r.product.id, {
        qty: prev.qty + r.batch.qty,
        value: prev.value + r.batch.qty * r.product.unitCost,
        batches: prev.batches + 1,
      });
    }
    return map;
  }, [rows]);

  function exportCsv() {
    const header = ["SKU", "Product", "Batch", "Expiry", "Days left", "Qty", "Unit cost", "Value", "Bin", "Supplier"];
    const body = rows.map((r) => [
      r.product.sku,
      r.product.name,
      r.batch.batchNo,
      r.batch.expiry,
      r.days,
      r.batch.qty,
      r.product.unitCost,
      r.batch.qty * r.product.unitCost,
      r.batch.bin,
      r.batch.supplier,
    ]);
    const csv = [header, ...body].map((line) => line.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fefo-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeBatch = writeOff ? db.batches.find((b) => b.id === writeOff.batchId) : null;
  const activeProduct = activeBatch ? db.products.find((p) => p.id === activeBatch.productId) : null;
  const adjustBatch = adjustModal ? db.batches.find((b) => b.id === adjustModal.batchId) : null;
  const adjustProduct = adjustBatch ? db.products.find((p) => p.id === adjustBatch.productId) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Batch inventory"
        description="Stock is held at batch level; each lot carries its own expiry, bin and supplier. Sorted soonest-expiry first by default."
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv}>
              <Download className="size-4" />
              Export CSV
            </Button>
            <Link href="/receive">
              <Button variant="primary">
                <Plus className="size-4" />
                Receive stock
              </Button>
            </Link>
          </>
        }
      />

      <Card className="mb-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search product, SKU, batch, bin or supplier…"
              className={cx(inputClass, "pl-9")}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="size-4 text-slate-400" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === "all" ? "All categories" : c}
                </option>
              ))}
            </select>
          </div>
          <Segmented
            value={sort}
            onChange={setSort}
            options={[
              { value: "expiry", label: "Expiry" },
              { value: "qty", label: "Qty" },
              { value: "product", label: "Product" },
            ]}
          />
          <label className="ml-1 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={showZero}
              onChange={(e) => setShowZero(e.target.checked)}
              className="size-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-300"
            />
            Include emptied batches
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatus(tab.value)}
              className={cx(
                "rounded-full px-2.5 py-1 text-xs font-medium transition",
                status === tab.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200",
              )}
            >
              {tab.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-3 text-xs text-slate-500">
            <span>
              <span className="font-semibold text-slate-900 tabular-nums">{rows.length}</span> batches
            </span>
            <span className="text-slate-300">|</span>
            <span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatNumber(totals.units)}
              </span>{" "}
              units
            </span>
            <span className="text-slate-300">|</span>
            <span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatMoney(totals.value)}
              </span>
            </span>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="size-5" />}
            title="No batches match those filters"
            detail="Try clearing the search, switching the expiry band, or receiving new stock."
            action={
              <Link href="/receive">
                <Button variant="secondary">
                  <Warehouse className="size-4" />
                  Receive stock
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50/70">
                <tr className="text-left text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="w-8 px-3 py-2.5" />
                  <th className="px-2 py-2.5 font-medium">Product</th>
                  <th className="px-3 py-2.5 font-medium">Batch</th>
                  <th className="px-3 py-2.5 font-medium">Expiry</th>
                  <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                  <th className="px-3 py-2.5 text-right font-medium">Value</th>
                  <th className="px-3 py-2.5 font-medium">Bin</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ batch, product, days }) => {
                  const open = expanded === batch.id;
                  const agg = byProduct.get(product.id);
                  return (
                    <Fragment key={batch.id}>
                      <tr
                        className={cx(
                          "border-b border-slate-100 transition hover:bg-slate-50/70",
                          open && "bg-slate-50/70",
                        )}
                      >
                        <td className="px-3 py-2.5">
                          <button
                            onClick={() => setExpanded(open ? null : batch.id)}
                            className="grid size-6 place-items-center rounded-md text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                            aria-label="Show batch detail"
                          >
                            <ChevronDown className={cx("size-3.5 transition", open && "rotate-180")} />
                          </button>
                        </td>
                        <td className="px-2 py-2.5">
                          <p className="font-medium text-slate-900">{product.name}</p>
                          <p className="text-xs text-slate-500">
                            {product.sku} · {product.category}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                            {batch.batchNo}
                          </span>
                          <p className="mt-1 text-[11px] text-slate-400">recv {formatDate(batch.received)}</p>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <p className="text-xs font-medium text-slate-800">{formatDate(batch.expiry)}</p>
                          <p className="text-[11px] text-slate-400">{days < 0 ? `${Math.abs(days)}d overdue` : `in ${days}d`}</p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums text-slate-900">
                          {formatNumber(batch.qty)}
                          <span className="ml-1 text-[11px] font-normal text-slate-400">{product.unit}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs tabular-nums text-slate-600">
                          {formatMoney(batch.qty * product.unitCost)}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{batch.bin}</td>
                        <td className="px-3 py-2.5">
                          <StatusPill days={days} />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setAdjustModal({ batchId: batch.id, qty: batch.qty })}
                            >
                              Adjust
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() =>
                                setWriteOff({
                                  batchId: batch.id,
                                  qty: batch.qty,
                                  reason: days < 0 ? "Expired stock disposal" : "Damaged / recalled",
                                })
                              }
                              disabled={batch.qty === 0}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                      {open ? (
                        <tr className="border-b border-slate-100 bg-slate-50/50">
                          <td />
                          <td colSpan={8} className="px-3 py-4">
                            <div className="grid gap-4 sm:grid-cols-4">
                              <Detail label="Supplier" value={batch.supplier} />
                              <Detail label="Storage" value={product.storage} />
                              <Detail label="Unit cost" value={formatMoney(product.unitCost)} />
                              <Detail
                                label="SKU total on hand"
                                value={`${formatNumber(agg?.qty ?? 0)} ${product.unit} across ${agg?.batches ?? 0} batches`}
                              />
                            </div>
                            <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
                              <p className="font-medium text-slate-800">FEFO position</p>
                              <p className="mt-1 leading-relaxed">
                                This batch is {days < 0 ? "expired and must be quarantined" : `number ${
                                  [...db.batches]
                                    .filter((b) => b.productId === product.id && b.qty > 0)
                                    .sort((a, b) => a.expiry.localeCompare(b.expiry))
                                    .findIndex((b) => b.id === batch.id) + 1
                                } in the pick sequence for ${product.sku}`}. Picks always consume the
                                soonest-expiring stock first.
                              </p>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(writeOff)}
        onClose={() => setWriteOff(null)}
        title="Write off stock"
        subtitle={activeProduct ? `${activeProduct.name} · ${activeBatch?.batchNo}` : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setWriteOff(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!writeOff || !activeBatch) return;
                dispose({
                  productId: activeBatch.productId,
                  batchNo: activeBatch.batchNo,
                  qty: writeOff.qty,
                  reason: writeOff.reason,
                });
                setWriteOff(null);
              }}
            >
              <Trash2 className="size-4" />
              Confirm write-off
            </Button>
          </div>
        }
      >
        {writeOff ? (
          <div className="space-y-3">
            <Field label="Quantity to dispose" hint={`Batch holds ${formatNumber(activeBatch?.qty ?? 0)}`}>
              <input
                type="number"
                min={1}
                max={activeBatch?.qty ?? 1}
                value={writeOff.qty}
                onChange={(e) => setWriteOff({ ...writeOff, qty: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
            <Field label="Reason / reference">
              <input
                value={writeOff.reason}
                onChange={(e) => setWriteOff({ ...writeOff, reason: e.target.value })}
                className={inputClass}
              />
            </Field>
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 ring-1 ring-amber-200 ring-inset">
              Writing off removes the quantity from this batch permanently and records a DSP movement in
              the ledger.
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(adjustModal)}
        onClose={() => setAdjustModal(null)}
        title="Cycle-count adjustment"
        subtitle={adjustProduct ? `${adjustProduct.name} · ${adjustBatch?.batchNo}` : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdjustModal(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!adjustModal || !adjustBatch) return;
                adjust(adjustBatch.productId, adjustBatch.batchNo, adjustModal.qty, "Cycle count");
                setAdjustModal(null);
              }}
            >
              Save adjustment
            </Button>
          </div>
        }
      >
        {adjustModal ? (
          <Field label="Counted quantity" hint={`System says ${formatNumber(adjustBatch?.qty ?? 0)}`}>
            <input
              type="number"
              min={0}
              value={adjustModal.qty}
              onChange={(e) => setAdjustModal({ ...adjustModal, qty: Number(e.target.value) })}
              className={inputClass}
            />
          </Field>
        ) : null}
      </Modal>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] tracking-wide text-slate-400 uppercase">{label}</p>
      <p className="mt-0.5 text-sm text-slate-800">{value}</p>
    </div>
  );
}
