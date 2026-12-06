"use client";

import { useMemo, useState } from "react";
import {
  Database,
  Download,
  FileUp,
  Info,
  RotateCcw,
  ShieldCheck,
  ThermometerSun,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, Card, CardHeader, Field, cx, inputClass } from "@/components/ui";
import { WARNING_DAYS, CRITICAL_DAYS, formatMoney, formatNumber } from "@/lib/fefo";
import { useStore } from "@/lib/store";

export default function SettingsPage() {
  const { db, resetDemo } = useStore();
  const [importError, setImportError] = useState("");

  const summary = useMemo(
    () => ({
      products: db.products.length,
      batches: db.batches.length,
      activeBatches: db.batches.filter((b) => b.qty > 0).length,
      movements: db.movements.length,
      value: db.batches.reduce((s, b) => {
        const p = db.products.find((x) => x.id === b.productId);
        return s + b.qty * (p?.unitCost ?? 0);
      }, 0),
      bytes: new Blob([JSON.stringify(db)]).size,
    }),
    [db],
  );

  function download() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fefo-database-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(file: File | undefined) {
    if (!file) return;
    setImportError("");
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.products) || !Array.isArray(parsed.batches)) {
          throw new Error("File is missing products or batches");
        }
        window.localStorage.setItem("fefo-lab.database.v1", JSON.stringify(parsed));
        window.location.reload();
      } catch (err) {
        setImportError(err instanceof Error ? err.message : "Could not read that file");
      }
    };
    reader.readAsText(file);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Configuration"
        title="Settings & data"
        description="Thresholds follow FEFO policy. Data lives in this browser's local storage, so it survives reloads without a server."
      />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        <div className="space-y-3 xl:col-span-2">
          <Card>
            <CardHeader
              title="Expiry thresholds"
              subtitle="Bands used across the dashboard, inventory and picker"
              icon={<ThermometerSun className="size-4" />}
            />
            <div className="grid gap-3 px-5 py-4 sm:grid-cols-3">
              {[
                { label: "Critical (orange)", days: CRITICAL_DAYS, hint: "Quarantine candidates" },
                { label: "Warning (amber)", days: WARNING_DAYS, hint: "Push to front of pick queue" },
                { label: "Healthy (green)", days: "> 30", hint: "Normal rotation" },
              ].map((band) => (
                <div key={band.label} className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs font-medium text-slate-700">{band.label}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                    {band.days}
                    {typeof band.days === "number" ? (
                      <span className="ml-1 text-sm font-normal text-slate-400">days</span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{band.hint}</p>
                </div>
              ))}
            </div>
            <div className="mx-5 mb-4 flex items-start gap-2 rounded-lg bg-indigo-50/70 px-3 py-2.5 text-xs text-indigo-800 ring-1 ring-indigo-100 ring-inset">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Thresholds are fixed policy values in this demo build. Wire them to your QMS document store to
              make them per-category.
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Backup & restore"
              subtitle="Move this dataset between browsers or into a real backend"
              icon={<Database className="size-4" />}
            />
            <div className="grid gap-3 px-5 py-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-medium text-slate-900">Export</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Download every product, batch and ledger line as JSON.
                </p>
                <Button variant="secondary" className="mt-3 w-full" onClick={download}>
                  <Download className="size-4" />
                  Download JSON
                </Button>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-medium text-slate-900">Import</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Replace local data with a previously exported file.
                </p>
                <label className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50">
                  <FileUp className="size-4" />
                  Choose JSON file
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => handleImport(e.target.files?.[0])}
                  />
                </label>
                {importError ? <p className="mt-2 text-xs text-rose-600">{importError}</p> : null}
              </div>
            </div>
            <div className="mx-5 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2.5">
              <div className="text-xs text-rose-800">
                <p className="font-medium">Reset to demo dataset</p>
                <p className="mt-0.5 text-rose-600">Clears every local change and reseeds sample stock.</p>
              </div>
              <Button variant="danger" size="sm" onClick={resetDemo}>
                <RotateCcw className="size-3.5" />
                Reset data
              </Button>
            </div>
          </Card>
        </div>

        <div className="space-y-3">
          <Card>
            <CardHeader title="Dataset" subtitle="Local storage footprint" icon={<ShieldCheck className="size-4" />} />
            <dl className="divide-y divide-slate-50 text-sm">
              {[
                ["Products", formatNumber(summary.products)],
                ["Batches", `${formatNumber(summary.activeBatches)} active / ${summary.batches} total`],
                ["Ledger events", formatNumber(summary.movements)],
                ["Inventory value", formatMoney(summary.value)],
                ["Payload size", `${(summary.bytes / 1024).toFixed(1)} KB`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between px-5 py-2.5">
                  <dt className="text-xs text-slate-500">{k}</dt>
                  <dd className="font-medium tabular-nums text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Rules the app enforces</h2>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
              {[
                "Picks consume the earliest-expiring batch first, then the next, until the request is filled.",
                "Expired batches are never allocated unless a supervisor explicitly overrides.",
                "Receipts cannot exist without an expiry date — there is no indefinite shelf life.",
                "Write-offs and cycle counts always create a ledger entry naming the batch.",
                "Partial picks split across as many batches as the quantity requires.",
              ].map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-indigo-400" />
                  {rule}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Demo controls</h2>
            <p className="mt-1 text-xs text-slate-500">
              Need a clean slate for a walkthrough? Reset restores the seeded dataset with batches spread
              across expired, critical, warning and healthy bands.
            </p>
            <Button variant="secondary" className="mt-3 w-full" onClick={resetDemo}>
              <Trash2 className="size-4" />
              Restore demo data
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
