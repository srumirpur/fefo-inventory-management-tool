export type StorageCondition = "Ambient" | "Chilled" | "Frozen";

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  unitCost: number;
  minStock: number;
  storage: StorageCondition;
}

export interface Batch {
  id: string;
  productId: string;
  batchNo: string;
  qty: number;
  /** ISO date (yyyy-mm-dd) the batch expires. */
  expiry: string;
  /** ISO date (yyyy-mm-dd) the batch was received into the warehouse. */
  received: string;
  bin: string;
  supplier: string;
}

export type MovementType = "receive" | "pick" | "dispose" | "adjust";

export interface MovementLine {
  batchNo: string;
  qty: number;
  expiry: string;
}

export interface Movement {
  id: string;
  type: MovementType;
  productId: string;
  productName: string;
  sku: string;
  qty: number;
  /** ISO timestamp. */
  at: string;
  reference: string;
  lines: MovementLine[];
  note?: string;
}

export interface Database {
  version: number;
  products: Product[];
  batches: Batch[];
  movements: Movement[];
}

export type ExpiryStatus = "expired" | "critical" | "warning" | "healthy";

export interface AllocationLine {
  batchId: string;
  batchNo: string;
  expiry: string;
  bin: string;
  available: number;
  qty: number;
  days: number;
  received: string;
}

export interface AllocationPlan {
  product: Product | null;
  requested: number;
  lines: AllocationLine[];
  allocated: number;
  shortage: number;
  ignoredExpired: number;
  feasible: boolean;
}
