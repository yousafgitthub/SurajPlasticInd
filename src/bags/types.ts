import type { DocStatus } from "@/rawPlastic/types";

export type BagProduct = {
  id: string;
  name: string;
  active: boolean;
};

export type BagProductionInput = {
  id: string;
  danaLotId: string;
  qtyKg: number;
};

export type BagProductionBatch = {
  id: string;
  number: string;
  date: string;
  productId: string;
  hallId: string;
  machineId: string;
  operator: string;
  shift: string;
  notes: string;
  inputs: BagProductionInput[];
  finishedKg: number;
  wasteKg: number;
  totalDanaKg: number;
  /** totalDana − finished − waste. Shown separately; never auto-posted as waste. */
  unaccountedKg: number;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type FinishedLot = {
  id: string;
  productId: string;
  availableKg: number;
  producedKg: number;
  soldKg: number;
  adjustedKg: number;
  lastMovementAt: string;
};

export type FinishedMovementType = "production_in" | "sale_out" | "adjustment" | "reversal";

export type FinishedMovement = {
  id: string;
  lotId: string;
  type: FinishedMovementType;
  qtyKg: number;
  at: string;
  referenceType: "bag_production" | "sale";
  referenceId: string;
  note: string;
};

export type BagSlice = {
  bagProducts: BagProduct[];
  bagBatches: BagProductionBatch[];
  finishedLots: FinishedLot[];
  finishedMovements: FinishedMovement[];
};
