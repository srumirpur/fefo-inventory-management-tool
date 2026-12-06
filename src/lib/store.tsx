"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { addDays, allocateFEFO, daysUntil, todayISO, toISODate } from "./fefo";
import { seedDatabase } from "./seed";
import type {
  Batch,
  Database,
  Movement,
  MovementType,
  Product,
} from "./types";

const STORAGE_KEY = "fefo-lab.database.v1";

interface ReceiveInput {
  productId: string;
  qty: number;
  expiry: string;
  batchNo?: string;
  supplier?: string;
  bin?: string;
  reference?: string;
}

interface PickInput {
  productId: string;
  qty: number;
  reference?: string;
  customer?: string;
  allowExpired?: boolean;
  /** Optional manual override of which batches to take. */
  manual?: Array<{ batchNo: string; qty: number }>;
}

interface DisposeInput {
  productId: string;
  batchNo: string;
  qty: number;
  reason?: string;
}

interface NewProductInput {
  sku: string;
  name: string;
  category: string;
  unit: string;
  unitCost: number;
  minStock: number;
  storage: Product["storage"];
  openingQty?: number;
  expiryDays?: number;
}

export interface Toast {
  id: number;
  title: string;
  detail?: string;
  tone: "success" | "warning" | "error" | "info";
}

interface StoreValue {
  db: Database;
  hydrated: boolean;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  receive: (input: ReceiveInput) => { ok: boolean; message: string };
  pick: (input: PickInput) => { ok: boolean; message: string };
  dispose: (input: DisposeInput) => { ok: boolean; message: string };
  adjust: (productId: string, batchNo: string, newQty: number, reason?: string) => void;
  addProduct: (input: NewProductInput) => { ok: boolean; message: string };
  resetDemo: () => void;
  nextBatchNo: (productId: string) => string;
}

const StoreContext = createContext<StoreValue | null>(null);

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<Database>(() => seedDatabase());
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const dbRef = useRef(db);

  useEffect(() => {
    dbRef.current = db;
  }, [db]);

  useEffect(() => {
    let next: Database | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Database;
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.batches)) {
          next = parsed;
        }
      }
    } catch {
      next = null;
    }
    // Rehydrate from local storage after the first client paint so the server
    // and client markup agree.
    if (next) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDb(next);
      dbRef.current = next;
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      /* storage full or blocked — the session still works in memory */
    }
  }, [db, hydrated]);

  const pushToast = useCallback((toast: Omit<Toast, "id">) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { ...toast, id }].slice(-4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const record = useCallback(
    (
      type: MovementType,
      product: Product,
      qty: number,
      lines: Movement["lines"],
      reference: string,
      note?: string,
    ): Movement => ({
      id: uid("m"),
      type,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      qty,
      at: new Date().toISOString(),
      reference,
      lines,
      note,
    }),
    [],
  );

  const receive = useCallback<StoreValue["receive"]>(
    (input) => {
      const current = dbRef.current;
      const product = current.products.find((p) => p.id === input.productId);
      if (!product) return { ok: false, message: "Pick a product first." };
      const qty = Math.floor(input.qty);
      if (!qty || qty <= 0) return { ok: false, message: "Quantity must be at least 1." };
      if (!input.expiry) return { ok: false, message: "An expiry date is required." };

      const expiryDays = daysUntil(input.expiry);
      const batchNo =
        input.batchNo?.trim() ||
        `${product.sku.split("-")[0]}-${input.expiry.replaceAll("-", "").slice(2)}${String(
          current.batches.filter((b) => b.productId === product.id).length + 1,
        ).padStart(2, "0")}`;

      const existing = current.batches.find(
        (b) => b.productId === product.id && b.batchNo.toLowerCase() === batchNo.toLowerCase(),
      );

      let batches: Batch[];
      if (existing) {
        batches = current.batches.map((b) =>
          b.id === existing.id
            ? {
                ...b,
                qty: b.qty + qty,
                expiry: input.expiry,
                supplier: input.supplier?.trim() || b.supplier,
                bin: input.bin?.trim() || b.bin,
              }
            : b,
        );
      } else {
        batches = [
          {
            id: uid("b"),
            productId: product.id,
            batchNo,
            qty,
            expiry: input.expiry,
            received: todayISO(),
            bin: input.bin?.trim() || "STAGING",
            supplier: input.supplier?.trim() || "Unassigned supplier",
          },
          ...current.batches,
        ];
      }

      const reference = input.reference?.trim() || `GRN-${Math.floor(9000 + Math.random() * 999)}`;
      const movement = record(
        "receive",
        product,
        qty,
        [{ batchNo, qty, expiry: input.expiry }],
        reference,
        `${input.supplier?.trim() || "Unassigned supplier"} · bin ${input.bin?.trim() || "STAGING"}`,
      );

      setDb({ ...current, batches, movements: [movement, ...current.movements] });
      pushToast({
        tone: expiryDays < 0 ? "warning" : "success",
        title: `Received ${qty} ${product.unit}${qty === 1 ? "" : "s"}`,
        detail:
          expiryDays < 0
            ? `${batchNo} is already expired — flagged for quarantine.`
            : `${product.name} · ${batchNo} · ${reference}`,
      });
      return { ok: true, message: `${batchNo} received (${reference}).` };
    },
    [pushToast, record],
  );

  const pick = useCallback<StoreValue["pick"]>(
    (input) => {
      const current = dbRef.current;
      const product = current.products.find((p) => p.id === input.productId);
      if (!product) return { ok: false, message: "Pick a product first." };
      const qty = Math.floor(input.qty);
      if (!qty || qty <= 0) return { ok: false, message: "Quantity must be at least 1." };

      let takes: Array<{ batchNo: string; qty: number; expiry: string }> = [];

      if (input.manual?.length) {
        // Validate a manual override against real stock.
        for (const line of input.manual) {
          const batch = current.batches.find(
            (b) => b.productId === product.id && b.batchNo === line.batchNo,
          );
          if (!batch) return { ok: false, message: `Batch ${line.batchNo} not found.` };
          const take = Math.floor(line.qty);
          if (take <= 0) continue;
          if (take > batch.qty)
            return {
              ok: false,
              message: `Batch ${batch.batchNo} only holds ${batch.qty}.`,
            };
          if (daysUntil(batch.expiry) < 0 && !input.allowExpired)
            return { ok: false, message: `Batch ${batch.batchNo} is expired.` };
          takes.push({ batchNo: batch.batchNo, qty: take, expiry: batch.expiry });
        }
        if (!takes.length) return { ok: false, message: "No batch quantities entered." };
      } else {
        const plan = allocateFEFO(product, current.batches, qty, {
          allowExpired: Boolean(input.allowExpired),
        });
        if (!plan.lines.length)
          return {
            ok: false,
            message: plan.ignoredExpired
              ? "Only expired stock is available — tick “allow expired” to force it."
              : "No stock on hand for this product.",
          };
        takes = plan.lines.map((l) => ({ batchNo: l.batchNo, qty: l.qty, expiry: l.expiry }));
      }

      const total = takes.reduce((sum, t) => sum + t.qty, 0);
      if (total <= 0) return { ok: false, message: "Nothing to allocate." };

      const batches = current.batches.map((b) => {
        const take = takes.find((t) => t.batchNo === b.batchNo && b.productId === product.id);
        return take ? { ...b, qty: b.qty - take.qty } : b;
      });

      const reference = input.reference?.trim() || `SO-${Math.floor(10400 + Math.random() * 500)}`;
      const movement = record(
        "pick",
        product,
        total,
        takes,
        reference,
        input.customer?.trim() || "Counter sale",
      );

      setDb({ ...current, batches, movements: [movement, ...current.movements] });
      pushToast({
        tone: "success",
        title: `Picked ${total} ${product.unit}${total === 1 ? "" : "s"}`,
        detail: `${takes.map((t) => t.batchNo).join(", ")} · ${reference}`,
      });
      return { ok: true, message: `Allocated ${total} across ${takes.length} batch(es).` };
    },
    [pushToast, record],
  );

  const dispose = useCallback<StoreValue["dispose"]>(
    (input) => {
      const current = dbRef.current;
      const product = current.products.find((p) => p.id === input.productId);
      if (!product) return { ok: false, message: "Pick a product first." };
      const batch = current.batches.find(
        (b) => b.productId === product.id && b.batchNo === input.batchNo,
      );
      if (!batch) return { ok: false, message: "Batch not found." };
      const qty = Math.floor(input.qty);
      if (!qty || qty <= 0) return { ok: false, message: "Quantity must be at least 1." };
      if (qty > batch.qty) return { ok: false, message: `Batch only holds ${batch.qty}.` };

      const batches = current.batches.map((b) =>
        b.id === batch.id ? { ...b, qty: b.qty - qty } : b,
      );
      const reference = `DSP-${Math.floor(3300 + Math.random() * 400)}`;
      const movement = record(
        "dispose",
        product,
        qty,
        [{ batchNo: batch.batchNo, qty, expiry: batch.expiry }],
        reference,
        input.reason?.trim() || "Expired stock disposal",
      );

      setDb({ ...current, batches, movements: [movement, ...current.movements] });
      pushToast({
        tone: "warning",
        title: `Disposed ${qty} ${product.unit}${qty === 1 ? "" : "s"}`,
        detail: `${batch.batchNo} written off · ${reference}`,
      });
      return { ok: true, message: `${batch.batchNo} written off.` };
    },
    [pushToast, record],
  );

  const adjust = useCallback<StoreValue["adjust"]>(
    (productId, batchNo, newQty, reason) => {
      const current = dbRef.current;
      const product = current.products.find((p) => p.id === productId);
      const batch = current.batches.find((b) => b.productId === productId && b.batchNo === batchNo);
      if (!product || !batch) return;
      const qty = Math.max(0, Math.floor(newQty));
      const delta = qty - batch.qty;
      if (delta === 0) return;
      const batches = current.batches.map((b) => (b.id === batch.id ? { ...b, qty } : b));
      const movement = record(
        "adjust",
        product,
        Math.abs(delta),
        [{ batchNo: batch.batchNo, qty: Math.abs(delta), expiry: batch.expiry }],
        `ADJ-${Math.floor(2200 + Math.random() * 300)}`,
        `${reason?.trim() || "Cycle count"} · ${delta > 0 ? "+" : ""}${delta}`,
      );
      setDb({ ...current, batches, movements: [movement, ...current.movements] });
      pushToast({
        tone: "info",
        title: `Adjusted ${batch.batchNo} to ${qty}`,
        detail: `${delta > 0 ? "+" : ""}${delta} ${product.unit}${Math.abs(delta) === 1 ? "" : "s"}`,
      });
    },
    [pushToast, record],
  );

  const addProduct = useCallback<StoreValue["addProduct"]>(
    (input) => {
      const current = dbRef.current;
      const name = input.name.trim();
      const sku = input.sku.trim() || `SKU-${Math.floor(1000 + Math.random() * 8999)}`;
      if (!name) return { ok: false, message: "A product name is required." };
      if (current.products.some((p) => p.sku.toLowerCase() === sku.toLowerCase()))
        return { ok: false, message: "That SKU is already in the catalogue." };

      const product: Product = {
        id: uid("p"),
        sku,
        name,
        category: input.category.trim() || "Uncategorised",
        unit: input.unit.trim() || "unit",
        unitCost: Number.isFinite(input.unitCost) ? Math.max(0, input.unitCost) : 0,
        minStock: Math.max(0, Math.floor(input.minStock || 0)),
        storage: input.storage,
      };

      let batches = current.batches;
      let movements = current.movements;
      if (input.openingQty && input.openingQty > 0) {
        const expiry = addDays(todayISO(), input.expiryDays && input.expiryDays > 0 ? input.expiryDays : 365);
        const batchNo = `${sku.split("-")[0]}-OPEN1`;
        batches = [
          {
            id: uid("b"),
            productId: product.id,
            batchNo,
            qty: Math.floor(input.openingQty),
            expiry,
            received: toISODate(new Date()),
            bin: "STAGING",
            supplier: "Opening balance",
          },
          ...batches,
        ];
        movements = [
          record(
            "receive",
            product,
            Math.floor(input.openingQty),
            [{ batchNo, qty: Math.floor(input.openingQty), expiry }],
            "GRN-OPENING",
            "Opening balance",
          ),
          ...movements,
        ];
      }

      setDb({
        ...current,
        products: [...current.products, product],
        batches,
        movements,
      });
      pushToast({ tone: "success", title: `${name} added`, detail: `${sku} now in the catalogue.` });
      return { ok: true, message: `${name} added.` };
    },
    [pushToast, record],
  );

  const resetDemo = useCallback(() => {
    const fresh = seedDatabase();
    setDb(fresh);
    pushToast({ tone: "info", title: "Demo data restored", detail: "All local changes were cleared." });
  }, [pushToast]);

  const nextBatchNo = useCallback(
    (productId: string) => {
      const product = db.products.find((p) => p.id === productId);
      if (!product) return "";
      const prefix = product.sku.split("-")[0];
      const stamp = todayISO().replaceAll("-", "").slice(2);
      const count = db.batches.filter((b) => b.productId === productId).length + 1;
      return `${prefix}-${stamp}${String(count).padStart(2, "0")}`;
    },
    [db],
  );

  const value = useMemo<StoreValue>(
    () => ({
      db,
      hydrated,
      toasts,
      dismissToast,
      receive,
      pick,
      dispose,
      adjust,
      addProduct,
      resetDemo,
      nextBatchNo,
    }),
    [db, hydrated, toasts, dismissToast, receive, pick, dispose, adjust, addProduct, resetDemo, nextBatchNo],
  );

  if (!hydrated) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f6f7fb]">
        <div className="flex flex-col items-center gap-3">
          <span className="size-9 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-500" />
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            Loading warehouse data
          </p>
        </div>
      </div>
    );
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
