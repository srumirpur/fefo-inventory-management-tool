import { addDays, todayISO } from "./fefo";
import type { Batch, Database, Movement, Product } from "./types";

const products: Product[] = [
  {
    id: "p-vitc",
    sku: "PH-1042",
    name: "Vitamin C 500mg Tablets",
    category: "Pharmaceutical",
    unit: "box",
    unitCost: 4.8,
    minStock: 120,
    storage: "Ambient",
  },
  {
    id: "p-amox",
    sku: "PH-2210",
    name: "Amoxicillin 250mg Capsules",
    category: "Pharmaceutical",
    unit: "box",
    unitCost: 6.25,
    minStock: 150,
    storage: "Ambient",
  },
  {
    id: "p-insulin",
    sku: "PH-3355",
    name: "Insulin Glargine 100IU/mL",
    category: "Cold chain",
    unit: "vial",
    unitCost: 28.5,
    minStock: 60,
    storage: "Chilled",
  },
  {
    id: "p-yog",
    sku: "FD-5011",
    name: "Greek Yogurt 500g",
    category: "Food & Beverage",
    unit: "tub",
    unitCost: 2.1,
    minStock: 200,
    storage: "Chilled",
  },
  {
    id: "p-milk",
    sku: "FD-5020",
    name: "UHT Whole Milk 1L",
    category: "Food & Beverage",
    unit: "carton",
    unitCost: 1.35,
    minStock: 400,
    storage: "Ambient",
  },
  {
    id: "p-salmon",
    sku: "FD-6102",
    name: "Atlantic Salmon Fillet",
    category: "Food & Beverage",
    unit: "kg",
    unitCost: 18.4,
    minStock: 50,
    storage: "Frozen",
  },
  {
    id: "p-serum",
    sku: "CS-7010",
    name: "Hyaluronic Face Serum 30mL",
    category: "Cosmetics",
    unit: "bottle",
    unitCost: 11.2,
    minStock: 90,
    storage: "Ambient",
  },
  {
    id: "p-vaccine",
    sku: "CS-7099",
    name: "Seasonal Flu Vaccine",
    category: "Cold chain",
    unit: "dose",
    unitCost: 14.75,
    minStock: 300,
    storage: "Chilled",
  },
  {
    id: "p-croissant",
    sku: "FD-6300",
    name: "Butter Croissant (frozen dough)",
    category: "Food & Beverage",
    unit: "case",
    unitCost: 9.6,
    minStock: 80,
    storage: "Frozen",
  },
  {
    id: "p-gauze",
    sku: "MS-8021",
    name: "Sterile Gauze Pads 10cm",
    category: "Medical supplies",
    unit: "pack",
    unitCost: 3.05,
    minStock: 250,
    storage: "Ambient",
  },
];

type BatchSeed = [productId: string, batchNo: string, qty: number, expiryIn: number, receivedAgo: number, bin: string, supplier: string];

const batchSeeds: BatchSeed[] = [
  ["p-vitc", "VC-2510A", 84, 4, 120, "A-01-02", "NutriPharm Ltd"],
  ["p-vitc", "VC-2510B", 240, 41, 96, "A-01-03", "NutriPharm Ltd"],
  ["p-vitc", "VC-2601C", 360, 168, 40, "A-02-01", "NutriPharm Ltd"],
  ["p-vitc", "VC-2411D", 46, -6, 210, "A-02-02", "Vertex Labs"],
  ["p-amox", "AM-2409X", 30, -2, 180, "A-03-01", "BioCore Pharma"],
  ["p-amox", "AM-2504Y", 190, 19, 140, "A-03-02", "BioCore Pharma"],
  ["p-amox", "AM-2512Z", 420, 121, 60, "A-04-01", "BioCore Pharma"],
  ["p-amox", "AM-2603W", 260, 201, 22, "A-04-02", "Helix Pharma"],
  ["p-insulin", "IN-2507K", 42, 11, 90, "C-01-01", "ColdStore Co"],
  ["p-insulin", "IN-2511L", 96, 74, 55, "C-01-02", "ColdStore Co"],
  ["p-insulin", "IN-2604M", 150, 187, 18, "C-02-01", "NovoHealth"],
  ["p-yog", "YG-2611A", 130, 6, 12, "C-03-01", "Dairyland"],
  ["p-yog", "YG-2611B", 180, 13, 9, "C-03-02", "Dairyland"],
  ["p-yog", "YG-2612C", 260, 27, 3, "C-03-03", "Dairyland"],
  ["p-milk", "MK-2601A", 620, 63, 30, "B-01-01", "Alpine Dairy"],
  ["p-milk", "MK-2603B", 540, 96, 18, "B-01-02", "Alpine Dairy"],
  ["p-milk", "MK-2605C", 480, 140, 5, "B-02-01", "Alpine Dairy"],
  ["p-milk", "MK-2612L", 260, 21, 4, "B-02-02", "Corner Dairy"],
  ["p-salmon", "SL-2611A", 34, 24, 14, "F-01-01", "Nordsea Fisheries"],
  ["p-salmon", "SL-2612B", 62, 78, 4, "F-01-02", "Nordsea Fisheries"],
  ["p-serum", "SR-2509A", 55, -12, 190, "D-01-01", "GlowLab"],
  ["p-serum", "SR-2602B", 210, 96, 70, "D-01-02", "GlowLab"],
  ["p-serum", "SR-2607C", 300, 208, 25, "D-02-01", "GlowLab"],
  ["p-serum", "SR-2612D", 140, 34, 6, "D-02-02", "GlowLab"],
  ["p-vaccine", "VA-2609A", 180, 5, 45, "C-04-01", "ImmunoSupply"],
  ["p-vaccine", "VA-2609B", 420, 16, 44, "C-04-02", "ImmunoSupply"],
  ["p-vaccine", "VA-2612C", 800, 88, 10, "C-05-01", "ImmunoSupply"],
  ["p-croissant", "CR-2603A", 70, 33, 40, "F-02-01", "BakeHouse EU"],
  ["p-croissant", "CR-2608B", 140, 120, 12, "F-02-02", "BakeHouse EU"],
  ["p-gauze", "GZ-2510A", 90, 9, 160, "A-06-01", "MediWrap"],
  ["p-gauze", "GZ-2605B", 480, 148, 80, "A-06-02", "MediWrap"],
  ["p-gauze", "GZ-2609C", 640, 240, 30, "A-07-01", "MediWrap"],
];

export function seedDatabase(): Database {
  const today = todayISO();

  const batches: Batch[] = batchSeeds.map(
    ([productId, batchNo, qty, expiryIn, receivedAgo, bin, supplier], i) => ({
      id: `b-${i + 1}`,
      productId,
      batchNo,
      qty,
      expiry: addDays(today, expiryIn),
      received: addDays(today, -receivedAgo),
      bin,
      supplier,
    }),
  );

  const movementSeeds: Array<[string, string, number, number, string, string, string?]> = [
    // productId, ref, qty, hoursAgo, type, counterparty, note
    ["p-yog", "SO-10418", 48, 3, "pick", "FreshMart #12"],
    ["p-vaccine", "SO-10417", 60, 7, "pick", "Riverside Clinic"],
    ["p-insulin", "SO-10415", 18, 11, "pick", "CarePlus Pharmacy"],
    ["p-milk", "GRN-8821", 480, 20, "receive", "Alpine Dairy"],
    ["p-salmon", "SO-10412", 12, 26, "pick", "Harbour Bistro"],
    ["p-serum", "ADJ-2210", 4, 30, "adjust", "Cycle count", "Two bottles damaged in aisle D"],
    ["p-amox", "DSP-3391", 30, 34, "dispose", "Quality hold", "Batch AM-2409X expired, quarantined"],
    ["p-yog", "SO-10408", 96, 46, "pick", "Metro Grocers"],
    ["p-gauze", "SO-10405", 120, 53, "pick", "City General Hospital"],
    ["p-croissant", "GRN-8813", 140, 61, "receive", "BakeHouse EU"],
    ["p-vitc", "SO-10401", 180, 70, "pick", "Wellness Pharmacy"],
    ["p-milk", "SO-10396", 240, 78, "pick", "Corner Store"],
    ["p-insulin", "GRN-8806", 150, 92, "receive", "NovoHealth"],
    ["p-salmon", "SO-10390", 22, 99, "pick", "Harbour Bistro"],
    ["p-vaccine", "GRN-8802", 420, 110, "receive", "ImmunoSupply"],
  ];

  const movements: Movement[] = movementSeeds.map(
    ([productId, reference, qty, hoursAgo, type, counterparty, note], i) => {
      const product = products.find((p) => p.id === productId)!;
      const productBatches = batches.filter((b) => b.productId === productId);
      const picked = type === "pick" || type === "dispose";
      const ordered = [...productBatches].sort((a, b) =>
        picked ? a.expiry.localeCompare(b.expiry) : b.expiry.localeCompare(a.expiry),
      );
      let remaining = qty;
      const lines = ordered
        .map((b) => {
          const take = Math.max(0, Math.min(b.qty, remaining));
          remaining -= take;
          return { batchNo: b.batchNo, qty: take, expiry: b.expiry };
        })
        .filter((l) => l.qty > 0);

      return {
        id: `m-${i + 1}`,
        type: type as Movement["type"],
        productId,
        productName: product.name,
        sku: product.sku,
        qty,
        at: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(),
        reference,
        lines,
        note: note ?? counterparty,
      };
    },
  );

  return {
    version: 1,
    products,
    batches,
    movements: movements.sort((a, b) => b.at.localeCompare(a.at)),
  };
}
