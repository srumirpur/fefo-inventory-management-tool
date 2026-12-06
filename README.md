# FEFO Inventory Control

A web app for batch-level warehouse inventory that ships stock **first-expired, first-out (FEFO)**.
Built with Next.js (App Router), React 19, TypeScript and Tailwind CSS v4.

> Previously this repository only contained a bare Next.js/Postgres starter config. It now contains a
> complete, working front end for FEFO inventory control. Data is seeded on first load and persisted in
> the browser's `localStorage`, so the app runs with no database or server-side setup.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
npm run typecheck
```

## What it does

| Screen | Purpose |
| --- | --- |
| **Dashboard** (`/`) | Units on hand, inventory value, stock expiring inside the policy window, expired stock, soonest-expiry "act now" list, shelf-life mix, below-minimum SKUs and the latest movements. |
| **Batch inventory** (`/inventory`) | Every batch with expiry, bin, supplier, value and status. Search, category filter, expiry-band tabs, sorting, per-batch write-off and cycle-count adjustment, CSV export and an inline FEFO position per batch. |
| **FEFO allocation** (`/allocate`) | The core engine. Choose a product and quantity, and the allocator walks the batch queue in expiry order, splitting the request across as many batches as needed. Toggle to FIFO to see the difference, allow expired stock only by explicit override, or type manual per-batch quantities to override the automatic plan. Committing records a pick. |
| **Receive stock** (`/receive`) | Goods receipt into a new or existing batch. Expiry is mandatory, quick shelf-life presets, batch/GRN auto-generation, quarantine warning for already-expired dates, plus product creation. |
| **Movement ledger** (`/movements`) | Immutable audit trail of receipts, picks, write-offs and adjustments, each with the exact batch breakdown and expiry, and CSV export. |
| **Settings** (`/settings`) | Expiry policy bands, JSON backup/restore, dataset summary, enforced rules and demo reset. |

## Domain logic

`src/lib/fefo.ts` holds the pure rules, independent of React:

- `fefoOrder` / `fifoOrder` — batch queues by expiry vs. receipt date.
- `allocateFEFO` / `allocateFIFO` — split a requested quantity across batches, reporting allocated,
  shortfall and expired units held back.
- `expiryStatus` — `expired` (< 0 days), `critical` (≤ 7), `warning` (≤ 30), `healthy`.
- `fefoAdvantage` — expiry exposure FEFO removes compared with receipt-date picking.

The allocator deliberately never consumes expired batches unless `allowExpired` is set, and it sorts by
expiry before receipt date so short-dated late deliveries still leave first.

`src/lib/store.tsx` is the app state layer: seeded demo data (10 products, 32 batches spread across all
expiry bands, 15 ledger events), transactional mutators that always write a matching ledger movement, and
`localStorage` persistence with a backup/restore path.

## Project layout

```
src/
  app/            # routes: dashboard, inventory, allocate, receive, movements, settings
  components/     # shell (sidebar/topbar), toasts, UI primitives, page header
  lib/            # fefo.ts (rules), store.tsx (state), seed.ts (demo data), types.ts
```

## Notes

- All dates are evaluated against the visitor's local "today", so the demo stays meaningful over time.
- Generated demo data is deterministic in structure but dated relative to the current day.
- `drizzle.config.json` and the Postgres dependencies are left over from the starter; the web app does not
  require them. Point `src/lib/store.tsx` at an API route when you want a shared, server-side ledger.
