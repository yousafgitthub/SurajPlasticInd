import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

export type DanaHallOption = { id: number; name: string };
export type DanaMachineOption = { id: number; name: string; hallId: number };
export type DanaOperatorOption = { id: number; name: string; phone?: string | null };
export type DanaCategoryOption = {
  id: number;
  name: string;
  kind: string;
  defaultColor: string;
  createsDanaStock: boolean;
  kgPerBag?: number | null;
  isActive?: boolean;
};
export type DanaMaterialColorOption = {
  id: number;
  name: string;
  colorCode?: string | null;
};
export type DanaRawLotOption = {
  key: string;
  categoryId: number;
  categoryName?: string;
  color: string;
  availableKg: number;
};

export type DanaBatchRow = {
  id: number;
  number: string;
  batch_date: string;
  operator: string;
  total_input_kg: number;
  total_good_output_kg: number;
  total_waste_kg: number;
  unaccounted_kg: number;
  status: string;
  hall?: { id: number; name: string } | null;
  machine?: { id: number; name: string } | null;
};

export type DanaBatchDetail = {
  id: number;
  number: string;
  date: string;
  hallId: number;
  hallName?: string;
  machineId?: number | null;
  machineName?: string;
  operator: string;
  shift: string;
  notes?: string | null;
  totalInputKg: number;
  totalGoodOutputKg: number;
  totalWasteKg: number;
  unaccountedKg: number;
  status: string;
  postedAt?: string | null;
  inputs: {
    id: number;
    rawLotId: number;
    qtyKg: number;
    lotLabel: string;
    categoryId?: number | null;
    color?: string;
    groupKey?: string;
  }[];
  outputs: { id: number; categoryId: number; categoryName?: string; color: string; qtyKg: number }[];
  wastes: { id: number; categoryId: number; categoryName?: string; qtyKg: number; note: string }[];
};

export type DanaMovementRow = {
  id: number;
  type: string;
  qtyKg: number;
  note: string;
  occurredAt?: string | null;
};

export type DanaPostedSummaries = {
  postedCount: number;
  postedInputKg: number;
  postedGoodKg: number;
  postedUnaccountedKg: number;
};

export type DanaBatchPaginator = LaravelPaginator<DanaBatchRow>;
