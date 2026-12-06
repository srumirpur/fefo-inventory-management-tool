"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CircleAlert,
  Download,
  History,
  Search,
  Trash2,
} from "lucide-react";
import { PageHeader, Segmented } from "@/components/page-header";
import { Card, EmptyState, StatusPill, cx, inputClass } from "@/components/ui";
import { daysUntil, formatDate, formatDateTime, formatNumber } from "@/lib/fefo";
import { useStore } from "@/lib/store";
import type { MovementType } from "@/lib/types";

const TYPE_META: Record<
  MovementType,
  { label: string; icon: typeof ArrowDownToLine; tone: string; sign: string }
> = {
  receive: {
    label: "Receipt",
    icon: ArrowDownToLine,
    tone: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    sign: "+",
  },
  pick: {
    label: "Pick",
    icon: ArrowUpFromLine,
    tone: "bg-indigo-50 text-indigo-600 ring-indigo-100",
    sign: "−",
  },
  dispose: {
    label: "Write-off",
    icon: Trash2,
    tone: "bg-rose-50 text-rose-600 ring-rose-100",
    sign: "−",
  },
  adjust: {
    label: "Adjustment",
    icon: CircleAlert,
    tone: "bg-amber-50 text-amber-600 ring-amber-100",
    sign: "±",
  },
};

type Filter = "all" | MovementType;

export default function MovementsPage() {
  const { db } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.movements
      .filter((m) => (filter === "all" ? true : m.type === filter))
      .filter((m) =>
        q
          ? m.productName.toLowerCase().includes(q) ||
            m.sku.toLowerCase().includes(q) ||
            m.reference.toLowerCase().includes(q) ||
            m.lines.some((l) => l.batchNo.toLowerCase().includes(q))
          : true,
      );
  }, [db.movements, filter, query]);

  const totals = useMemo(() => {
    const out = { receive: 0, pick: 0, dispose: 0, adjust: 0 };
    for (const m of db.movements) out[m.type] += m.qty;
    return out;
  }, [db.movements]);

  function exportCsv() {
    const header = ["Timestamp", "Type", "Reference", "SKU", "Product", "Qty", "Batches", "Note"];
    const body = rows.map((m) => [
      m.at,
      m.type,
      m.reference,
      m.sku,
      m.productName,
      m.qty,
      m.lines.map((l) => `${l.batchNo}×${l.qty}`).join(" | "),
      m.note ?? "",
    ]);
    const csv = [header, ...body].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fefo-movement-ledger.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Audit trail"
        title="Movement ledger"
        description="Immutable record of every stock event. Each line shows exactly which batches were touched, which is what auditors ask for in a recall."
        actions={
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Download className="size-4" />
            Export ledger
          </button>
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(TYPE_META) as MovementType[]).map((type) => {
          const meta = TYPE_META[type];
          const Icon = meta.icon;
          return (
            <Card key={type} className="p-4">
              <div className="flex items-center gap-2">
                <span className={cx("grid size-7 place-items-center rounded-lg ring-1 ring-inset", meta.tone)}>
                  <Icon className="size-3.5" />
                </span>
                <p className="text-xs font-medium text-slate-500">{meta.label} units</p>
              </div>
              <p className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
                {formatNumber(totals[type])}
              </p>
            </Card>
          );
        })}
      </div>

      <Card className="mb-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search reference, SKU, product or batch…"
              className={cx(inputClass, "pl-9")}
            />
          </div>
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "receive", label: "Receipts" },
              { value: "pick", label: "Picks" },
              { value: "dispose", label: "Write-offs" },
              { value: "adjust", label: "Adjust" },
            ]}
          />
          <span className="text-xs text-slate-500">
            <span className="font-semibold text-slate-900 tabular-nums">{rows.length}</span> events
          </span>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<History className="size-5" />}
            title="No movements match"
            detail="Change the filter or clear your search."
          />
        ) : (
          <ol className="relative">
            {rows.map((m, index) => {
              const meta = TYPE_META[m.type];
              const Icon = meta.icon;
              return (
                <li
                  key={m.id}
                  className={cx(
                    "flex gap-3 px-4 py-3.5 sm:px-5",
                    index !== rows.length - 1 && "border-b border-slate-100",
                  )}
                >
                  <span
                    className={cx(
                      "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset",
                      meta.tone,
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        {m.productName}
                        <span className="ml-2 font-mono text-[11px] font-normal text-slate-400">{m.sku}</span>
                      </p>
                      <p
                        className={cx(
                          "text-sm font-semibold tabular-nums",
                          m.type === "receive"
                            ? "text-emerald-600"
                            : m.type === "dispose"
                              ? "text-rose-600"
                              : "text-slate-800",
                        )}
                      >
                        {meta.sign}
                        {formatNumber(m.qty)}
                      </p>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                        {meta.label}
                      </span>
                      <span className="font-mono">{m.reference}</span>
                      <span className="text-slate-300">·</span>
                      <span>{formatDateTime(m.at)}</span>
                      {m.note ? (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="truncate">{m.note}</span>
                        </>
                      ) : null}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.lines.map((l) => (
                        <span
                          key={`${m.id}-${l.batchNo}`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] text-slate-600"
                        >
                          <span className="font-mono text-slate-800">{l.batchNo}</span>
                          <span className="text-slate-400">×</span>
                          <span className="tabular-nums">{formatNumber(l.qty)}</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500">exp {formatDate(l.expiry)}</span>
                          <StatusPill days={daysUntil(l.expiry)} className="scale-90" />
                        </span>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>
    </div>
  );
}
