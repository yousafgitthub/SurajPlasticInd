import type { BagProduct, BagProductionBatch, BagProductionInput, FinishedLot } from "./types";
import { KG_EPS, roundKg } from "@/rawPlastic/utils";

export function bagProductName(products: BagProduct[], id: string) {
  return products.find((entry) => entry.id === id)?.name ?? "Unknown";
}

export function bagProductionTotals(inputs: BagProductionInput[], finishedKg: number, wasteKg: number) {
  const totalDanaKg = roundKg(inputs.reduce((sum, line) => sum + line.qtyKg, 0));
  const finished = roundKg(finishedKg);
  const waste = roundKg(wasteKg);
  const unaccountedKg = roundKg(totalDanaKg - finished - waste);
  return { totalDanaKg, finishedKg: finished, wasteKg: waste, unaccountedKg };
}

export function validateBagProduction(input: {
  date: string;
  productId: string;
  hallId: string;
  machineId: string;
  operator: string;
  inputs: BagProductionInput[];
  finishedKg: number;
  wasteKg: number;
  availableByLot: Record<string, number>;
  products: BagProduct[];
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Production date is required.");
  if (!input.productId) errors.push("Select a product.");
  const product = input.products.find((entry) => entry.id === input.productId);
  if (input.productId && !product) errors.push("Selected product is not configured.");
  if (product && !product.active) errors.push("Selected product is inactive.");
  if (!input.hallId) errors.push("Select a hall.");
  if (!input.machineId) errors.push("Select a machine.");
  if (!input.operator.trim()) errors.push("Operator is required.");
  if (!input.inputs.length) errors.push("Add at least one Dana material input.");
  if (!(input.finishedKg > 0)) errors.push("Finished production KG must be greater than 0.");
  if (input.wasteKg < 0) errors.push("Waste KG cannot be negative.");

  const lotUsage = new Map<string, number>();
  input.inputs.forEach((line, index) => {
    const n = index + 1;
    if (!line.danaLotId) errors.push(`Input ${n}: select a Dana lot.`);
    if (!(line.qtyKg > 0)) errors.push(`Input ${n}: consumed KG must be greater than 0.`);
    lotUsage.set(line.danaLotId, roundKg((lotUsage.get(line.danaLotId) ?? 0) + line.qtyKg));
  });
  for (const [lotId, qty] of Array.from(lotUsage.entries())) {
    const available = input.availableByLot[lotId] ?? 0;
    if (qty - available > KG_EPS) {
      errors.push(`Dana lot consumption ${qty} KG exceeds available ${available} KG.`);
    }
  }

  const totals = bagProductionTotals(input.inputs, input.finishedKg, input.wasteKg);
  if (totals.finishedKg + totals.wasteKg - totals.totalDanaKg > KG_EPS) {
    errors.push(
      `Finished (${totals.finishedKg} KG) + waste (${totals.wasteKg} KG) exceeds Dana consumed (${totals.totalDanaKg} KG).`,
    );
  }
  return errors;
}

export function blankBagInput(): BagProductionInput {
  return {
    id: `bagin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    danaLotId: "",
    qtyKg: 0,
  };
}

export function exampleBagSplit(lotIds: {
  white?: string;
  colorful?: string;
  selfWaste?: string;
}): { inputs: BagProductionInput[]; finishedKg: number; wasteKg: number } | null {
  if (!lotIds.white || !lotIds.colorful || !lotIds.selfWaste) return null;
  return {
    inputs: [
      { id: "ex_bag_white", danaLotId: lotIds.white, qtyKg: 70 },
      { id: "ex_bag_colorful", danaLotId: lotIds.colorful, qtyKg: 20 },
      { id: "ex_bag_self", danaLotId: lotIds.selfWaste, qtyKg: 10 },
    ],
    finishedKg: 95,
    wasteKg: 5,
  };
}

export function aggregateFinishedStock(lots: FinishedLot[]) {
  return {
    availableKg: roundKg(lots.reduce((sum, lot) => sum + lot.availableKg, 0)),
    producedKg: roundKg(lots.reduce((sum, lot) => sum + lot.producedKg, 0)),
    soldKg: roundKg(lots.reduce((sum, lot) => sum + lot.soldKg, 0)),
  };
}

export type { BagProductionBatch };
