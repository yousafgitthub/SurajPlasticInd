import type { DocStatus } from "@/rawPlastic/types";

/** Good Dana inventory categories vs scrap (not Dana stock). */
export type DanaCategoryKind = "washing" | "self_waste" | "scrap";

export type DanaCategory = {
  id: string;
  name: string;
  kind: DanaCategoryKind;
  defaultColor: string;
  /** When false (scrap), posting does not create Dana inventory lots. */
  createsDanaStock: boolean;
  active: boolean;
};

export type Hall = {
  id: string;
  name: string;
  active: boolean;
};

export type Machine = {
  id: string;
  name: string;
  hallId: string;
  active: boolean;
};

export type DanaProductionInput = {
  id: string;
  rawLotId: string;
  qtyKg: number;
};

/** Good Dana outputs only (Washing White/Colorful, Self-Waste Dana). */
export type DanaProductionOutput = {
  id: string;
  categoryId: string;
  color: string;
  qtyKg: number;
};

/** Scrap/waste lines — distinct from Self-Waste Dana. */
export type DanaProductionWaste = {
  id: string;
  categoryId: string;
  qtyKg: number;
  note: string;
};

export type DanaProductionBatch = {
  id: string;
  number: string;
  date: string;
  hallId: string;
  machineId: string;
  operator: string;
  shift: string;
  notes: string;
  inputs: DanaProductionInput[];
  outputs: DanaProductionOutput[];
  wastes: DanaProductionWaste[];
  totalInputKg: number;
  totalGoodOutputKg: number;
  totalWasteKg: number;
  /** input − good − scrap. Shown separately; never auto-posted as waste. */
  unaccountedKg: number;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type DanaSource = "manufactured" | "purchased";

export type DanaLot = {
  id: string;
  categoryId: string;
  color: string;
  source: DanaSource;
  sourceBatchId?: string;
  sourcePurchaseId?: string;
  personId?: string;
  hallId?: string;
  availableKg: number;
  /** Historical purchase rate for purchased lots; 0 for manufactured unless costing exists. */
  avgRate: number;
  lastMovementAt: string;
};

export type DanaMovementType =
  | "production_in"
  | "purchase_in"
  | "bag_out"
  | "adjustment"
  | "reversal";

export type DanaMovement = {
  id: string;
  lotId: string;
  type: DanaMovementType;
  qtyKg: number;
  at: string;
  referenceType: "dana_production" | "dana_purchase" | "bag_production";
  referenceId: string;
  note: string;
};

export type DanaPurchaseLine = {
  id: string;
  categoryId: string;
  color: string;
  qtyKg: number;
  ratePerKg: number;
  amount: number;
};

export type DanaPurchase = {
  id: string;
  number: string;
  date: string;
  personId: string;
  notes: string;
  lines: DanaPurchaseLine[];
  totalKg: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type DanaSlice = {
  halls: Hall[];
  machines: Machine[];
  danaCategories: DanaCategory[];
  danaBatches: DanaProductionBatch[];
  danaLots: DanaLot[];
  danaMovements: DanaMovement[];
  danaPurchases: DanaPurchase[];
};
