import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

export type BagHallOption = { id: number; name: string };
export type BagMachineOption = { id: number; name: string; hallId: number };
export type BagProductOption = { id: number; name: string; active?: boolean };
export type BagOperatorOption = { id: number; name: string; phone?: string | null };
export type BagDanaLotOption = {
  key: string;
  categoryId: number;
  categoryName?: string;
  color: string;
  availableKg: number;
};

export type BagBatchRow = {
  id: number;
  number: string;
  batch_date: string;
  operator: string;
  finished_kg: number;
  waste_kg: number;
  total_dana_kg: number;
  difference_kg?: number;
  unaccounted_kg: number;
  status: string;
  product?: { id: number; name: string } | null;
  hall?: { id: number; name: string } | null;
  machine?: { id: number; name: string } | null;
};

export type BagBatchDetail = {
  id: number;
  number: string;
  date: string;
  productId: number;
  productName?: string;
  hallId: number;
  hallName?: string;
  machineId: number;
  machineName?: string;
  operator: string;
  shift: string;
  notes: string | null;
  finishedKg: number;
  wasteKg: number;
  totalDanaKg: number;
  differenceKg?: number;
  unaccountedKg: number;
  status: string;
  postedAt?: string | null;
  inputs: {
    id: number;
    danaLotId: number;
    qtyKg: number;
    lotLabel: string;
    categoryId?: number;
    color?: string;
    groupKey?: string;
  }[];
};

export type BagMovementRow = {
  id: number;
  type: string;
  qtyKg: number;
  note: string;
  occurredAt?: string | null;
};

export type BagPostedSummaries = {
  postedCount: number;
  postedDanaKg: number;
  postedFinishedKg: number;
  postedWasteKg: number;
  postedUnaccountedKg: number;
};

export type BagBatchPaginator = LaravelPaginator<BagBatchRow>;

export type FinishedLotRow = {
  id: number;
  productId: number;
  productName?: string;
  availableKg: number;
  producedKg: number;
  soldKg: number;
  adjustedKg: number;
  lastMovementAt?: string | null;
};

export type FinishedSummaries = {
  availableKg: number;
  producedKg: number;
  soldKg: number;
  productsWithStock: number;
};

export type FinishedProductRow = {
  id: number;
  name: string;
  availableKg: number;
  producedKg: number;
  soldKg: number;
};

export type FinishedMovementRow = {
  id: number;
  type: string;
  qtyKg: number;
  note: string;
  occurredAt?: string | null;
  productName?: string;
  referenceType?: string | null;
  referenceId?: string | null;
};
