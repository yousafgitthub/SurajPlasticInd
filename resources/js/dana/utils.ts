import type {
  DanaCategory,
  DanaLot,
  DanaProductionBatch,
  DanaProductionInput,
  DanaProductionOutput,
  DanaProductionWaste,
  DanaPurchaseLine,
} from "./types";
import { KG_EPS, roundKg, roundMoney } from "@/rawPlastic/utils";

export function danaCategoryName(categories: DanaCategory[], id: string) {
  return categories.find((entry) => entry.id === id)?.name ?? "Unknown";
}

export function goodDanaCategories(categories: DanaCategory[]) {
  return categories.filter((entry) => entry.active && entry.createsDanaStock);
}

export function scrapDanaCategories(categories: DanaCategory[]) {
  return categories.filter((entry) => entry.active && entry.kind === "scrap");
}

export function sumPurchaseLines(lines: DanaPurchaseLine[]) {
  const totalKg = roundKg(lines.reduce((sum, line) => sum + line.qtyKg, 0));
  const totalAmount = roundMoney(lines.reduce((sum, line) => sum + line.amount, 0));
  return { totalKg, totalAmount };
}

export function productionTotals(
  inputs: DanaProductionInput[],
  outputs: DanaProductionOutput[],
  wastes: DanaProductionWaste[],
) {
  const totalInputKg = roundKg(inputs.reduce((sum, line) => sum + line.qtyKg, 0));
  const totalGoodOutputKg = roundKg(outputs.reduce((sum, line) => sum + line.qtyKg, 0));
  const totalWasteKg = roundKg(wastes.reduce((sum, line) => sum + line.qtyKg, 0));
  const unaccountedKg = roundKg(totalInputKg - totalGoodOutputKg - totalWasteKg);
  return { totalInputKg, totalGoodOutputKg, totalWasteKg, unaccountedKg };
}

export function danaLotKey(
  lot: Pick<DanaLot, "categoryId" | "color" | "source" | "sourceBatchId" | "sourcePurchaseId" | "hallId">,
) {
  return [
    lot.categoryId,
    lot.color.trim().toLowerCase(),
    lot.source,
    lot.sourceBatchId ?? "",
    lot.sourcePurchaseId ?? "",
    lot.hallId ?? "",
  ].join("|");
}

export function aggregateDanaStock(lots: DanaLot[]) {
  const manufacturedKg = roundKg(
    lots.filter((lot) => lot.source === "manufactured").reduce((sum, lot) => sum + lot.availableKg, 0),
  );
  const purchasedKg = roundKg(
    lots.filter((lot) => lot.source === "purchased").reduce((sum, lot) => sum + lot.availableKg, 0),
  );
  return {
    manufacturedKg,
    purchasedKg,
    totalKg: roundKg(manufacturedKg + purchasedKg),
  };
}

export function validateDanaPurchase(input: {
  date: string;
  personId: string;
  lines: DanaPurchaseLine[];
  paidAmount: number;
  categories: DanaCategory[];
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Purchase date is required.");
  if (!input.personId) errors.push("Select a Dana supplier / person.");
  if (input.paidAmount < 0) errors.push("Paid amount cannot be negative.");
  if (!input.lines.length) errors.push("Add at least one Dana line.");
  const { totalAmount } = sumPurchaseLines(input.lines);
  if (input.paidAmount - totalAmount > KG_EPS) {
    errors.push("Paid amount cannot exceed total purchase amount.");
  }
  input.lines.forEach((line, index) => {
    const n = index + 1;
    if (!line.categoryId) errors.push(`Line ${n}: choose a Dana type.`);
    const category = input.categories.find((entry) => entry.id === line.categoryId);
    if (category && !category.createsDanaStock) {
      errors.push(`Line ${n}: scrap cannot be purchased into Dana inventory.`);
    }
    if (!line.color.trim()) errors.push(`Line ${n}: color is required.`);
    if (!(line.qtyKg > 0)) errors.push(`Line ${n}: quantity must be greater than 0 KG.`);
    if (line.ratePerKg < 0) errors.push(`Line ${n}: rate cannot be negative.`);
  });
  return errors;
}

export function validateDanaProduction(input: {
  date: string;
  hallId: string;
  machineId: string;
  operator: string;
  inputs: DanaProductionInput[];
  outputs: DanaProductionOutput[];
  wastes: DanaProductionWaste[];
  availableByLot: Record<string, number>;
  categories: DanaCategory[];
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Production date is required.");
  if (!input.hallId) errors.push("Select a hall.");
  if (!input.machineId) errors.push("Select a machine.");
  if (!input.operator.trim()) errors.push("Operator is required.");
  if (!input.inputs.length) errors.push("Add at least one raw plastic input line.");

  const lotUsage = new Map<string, number>();
  input.inputs.forEach((line, index) => {
    const n = index + 1;
    if (!line.rawLotId) errors.push(`Input ${n}: select a raw plastic lot.`);
    if (!(line.qtyKg > 0)) errors.push(`Input ${n}: quantity must be greater than 0 KG.`);
    lotUsage.set(line.rawLotId, roundKg((lotUsage.get(line.rawLotId) ?? 0) + line.qtyKg));
  });
  for (const [lotId, qty] of Array.from(lotUsage.entries())) {
    const available = input.availableByLot[lotId] ?? 0;
    if (qty - available > KG_EPS) {
      errors.push(`Raw lot consumption ${qty} KG exceeds available ${available} KG.`);
    }
  }

  if (!input.outputs.length && !input.wastes.length) {
    errors.push("Record at least one good Dana output or scrap line.");
  }

  input.outputs.forEach((line, index) => {
    const n = index + 1;
    if (!line.categoryId) errors.push(`Output ${n}: choose a Dana category.`);
    const category = input.categories.find((entry) => entry.id === line.categoryId);
    if (!category?.createsDanaStock) {
      errors.push(`Output ${n}: use scrap lines for scrap/waste — not good Dana outputs.`);
    }
    if (category?.kind === "scrap") {
      errors.push(`Output ${n}: scrap belongs under waste lines.`);
    }
    if (!line.color.trim()) errors.push(`Output ${n}: color is required.`);
    if (!(line.qtyKg > 0)) errors.push(`Output ${n}: quantity must be greater than 0 KG.`);
  });

  input.wastes.forEach((line, index) => {
    const n = index + 1;
    if (!line.categoryId) errors.push(`Waste ${n}: choose a scrap category.`);
    const category = input.categories.find((entry) => entry.id === line.categoryId);
    if (category && category.kind !== "scrap") {
      errors.push(`Waste ${n}: Self-Waste Dana is good output, not scrap. Use output lines.`);
    }
    if (!(line.qtyKg > 0)) errors.push(`Waste ${n}: quantity must be greater than 0 KG.`);
  });

  const totals = productionTotals(input.inputs, input.outputs, input.wastes);
  if (totals.totalGoodOutputKg + totals.totalWasteKg - totals.totalInputKg > KG_EPS) {
    errors.push(
      `Good Dana (${totals.totalGoodOutputKg} KG) + scrap (${totals.totalWasteKg} KG) exceeds input (${totals.totalInputKg} KG).`,
    );
  }

  return errors;
}

export function blankPurchaseLine(categories: DanaCategory[]): DanaPurchaseLine {
  const category = goodDanaCategories(categories)[0];
  return {
    id: `pline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    categoryId: category?.id ?? "",
    color: category?.defaultColor ?? "",
    qtyKg: 0,
    ratePerKg: 0,
    amount: 0,
  };
}

export function blankProductionInput(): DanaProductionInput {
  return {
    id: `din_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    rawLotId: "",
    qtyKg: 0,
  };
}

export function blankProductionOutput(categories: DanaCategory[]): DanaProductionOutput {
  const category = goodDanaCategories(categories)[0];
  return {
    id: `dout_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    categoryId: category?.id ?? "",
    color: category?.defaultColor ?? "",
    qtyKg: 0,
  };
}

export function blankProductionWaste(categories: DanaCategory[]): DanaProductionWaste {
  const category = scrapDanaCategories(categories)[0];
  return {
    id: `dwaste_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    categoryId: category?.id ?? "",
    qtyKg: 0,
    note: "",
  };
}

export function exampleDashboardOutputs(categories: DanaCategory[]): {
  outputs: DanaProductionOutput[];
  wastes: DanaProductionWaste[];
} {
  const white = categories.find((entry) => entry.id === "dana_washing_white");
  const colorful = categories.find((entry) => entry.id === "dana_washing_colorful");
  const selfWaste = categories.find((entry) => entry.id === "dana_self_waste");
  const scrap = categories.find((entry) => entry.id === "dana_scrap");
  return {
    outputs: [
      {
        id: "ex_white",
        categoryId: white?.id ?? "",
        color: white?.defaultColor ?? "White",
        qtyKg: 300,
      },
      {
        id: "ex_colorful",
        categoryId: colorful?.id ?? "",
        color: colorful?.defaultColor ?? "Colorful",
        qtyKg: 400,
      },
      {
        id: "ex_self",
        categoryId: selfWaste?.id ?? "",
        color: selfWaste?.defaultColor ?? "Self-Waste",
        qtyKg: 100,
      },
    ],
    wastes: [
      {
        id: "ex_scrap",
        categoryId: scrap?.id ?? "",
        qtyKg: 180,
        note: "Machine scrap (not Self-Waste Dana)",
      },
    ],
  };
}

export type { DanaProductionBatch };
