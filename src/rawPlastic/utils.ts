import { parseNumericInput } from "@/lib/numericInput";
import type {
  MaterialCategory,
  PlasticReceipt,
  ReceiptLine,
  SortingBatch,
  SortingOutputLine,
  StockLot,
  StockMovement,
} from "./types";

export const KG_EPS = 0.001;

export function roundKg(value: number | string) {
  return Math.round(parseNumericInput(value) * 1000) / 1000;
}

export function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function lineAmount(qtyKg: number | string, ratePerKg: number | string) {
  return roundMoney(roundKg(parseNumericInput(qtyKg)) * parseNumericInput(ratePerKg));
}

export function sumLines(lines: ReceiptLine[]) {
  const totalKg = roundKg(lines.reduce((sum, line) => sum + parseNumericInput(line.qtyKg), 0));
  const totalAmount = roundMoney(lines.reduce((sum, line) => sum + parseNumericInput(line.amount), 0));
  return { totalKg, totalAmount };
}

export function outstandingOf(totalAmount: number, paidAmount: number) {
  return roundMoney(Math.max(totalAmount - paidAmount, 0));
}

export function validateReceiptLines(lines: ReceiptLine[]) {
  const errors: string[] = [];
  if (!lines.length) errors.push("Add at least one material line.");
  lines.forEach((line, index) => {
    const n = index + 1;
    if (!line.categoryId) errors.push(`Line ${n}: choose a material category.`);
    if (!line.color.trim()) errors.push(`Line ${n}: color is required.`);
    if (!(parseNumericInput(line.qtyKg) > 0)) errors.push(`Line ${n}: quantity must be greater than 0 KG.`);
    if (parseNumericInput(line.ratePerKg) < 0) errors.push(`Line ${n}: rate cannot be negative.`);
  });
  return errors;
}

export function validateReceiptHeader(input: {
  date: string;
  personId: string;
  paidAmount: number;
  totalAmount: number;
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Receipt date is required.");
  if (!input.personId) errors.push("Select a supplier / person.");
  if (input.paidAmount < 0) errors.push("Paid amount cannot be negative.");
  if (input.paidAmount - input.totalAmount > KG_EPS) {
    errors.push("Paid amount cannot exceed total material amount.");
  }
  return errors;
}

export function validateSorting(input: {
  date: string;
  sourceLotId: string;
  inputKg: number;
  availableKg: number;
  outputs: SortingOutputLine[];
  unsortedRemainderKg: number;
  categories: MaterialCategory[];
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Sorting date is required.");
  if (!input.sourceLotId) errors.push("Select a source unsorted lot.");
  if (!(input.inputKg > 0)) errors.push("Input quantity must be greater than 0 KG.");
  if (input.inputKg - input.availableKg > KG_EPS) {
    errors.push(`Input ${input.inputKg} KG exceeds available ${input.availableKg} KG on the source lot.`);
  }
  if (input.unsortedRemainderKg < 0) errors.push("Unsorted remainder cannot be negative.");
  if (!input.outputs.length && input.unsortedRemainderKg <= 0) {
    errors.push("Add classified outputs or keep unsorted remainder.");
  }
  input.outputs.forEach((line, index) => {
    const n = index + 1;
    if (!line.categoryId) errors.push(`Output ${n}: choose a material category.`);
    const category = input.categories.find((entry) => entry.id === line.categoryId);
    if (category?.isUnsortedBucket) {
      errors.push(`Output ${n}: use the unsorted remainder field for unsorted material.`);
    }
    if (!line.color.trim()) errors.push(`Output ${n}: color is required.`);
    if (!(parseNumericInput(line.qtyKg) > 0)) errors.push(`Output ${n}: quantity must be greater than 0 KG.`);
  });
  const classified = roundKg(input.outputs.reduce((sum, line) => sum + parseNumericInput(line.qtyKg), 0));
  const accounted = roundKg(classified + input.unsortedRemainderKg);
  const gap = roundKg(accounted - input.inputKg);
  if (Math.abs(gap) > KG_EPS) {
    errors.push(
      `Outputs (${classified} KG) + unsorted remainder (${input.unsortedRemainderKg} KG) = ${accounted} KG, but input is ${input.inputKg} KG. Difference ${gap} KG is not allowed.`,
    );
  }
  return errors;
}

export function categoryName(categories: MaterialCategory[], id: string) {
  return categories.find((entry) => entry.id === id)?.name ?? "Unknown";
}

export function lotKey(lot: Pick<StockLot, "personId" | "sourceReceiptId" | "categoryId" | "color" | "sortedState">) {
  return [lot.personId, lot.sourceReceiptId, lot.categoryId, lot.color.trim().toLowerCase(), lot.sortedState].join("|");
}

export function aggregateStock(lots: StockLot[]) {
  const sortedKg = roundKg(
    lots.filter((lot) => lot.sortedState === "sorted").reduce((sum, lot) => sum + lot.availableKg, 0),
  );
  const unsortedKg = roundKg(
    lots.filter((lot) => lot.sortedState === "unsorted").reduce((sum, lot) => sum + lot.availableKg, 0),
  );
  return {
    sortedKg,
    unsortedKg,
    totalKg: roundKg(sortedKg + unsortedKg),
  };
}

/** Net party position: positive = we owe them (payables), negative = they owe us (receivables). */
export function personKhataBalance(
  entries: { type: "payable" | "payment" | "receivable" | "receipt"; amount: number }[],
) {
  return roundMoney(
    entries.reduce((sum, entry) => {
      if (entry.type === "payable") return sum + entry.amount;
      if (entry.type === "payment") return sum - entry.amount;
      if (entry.type === "receivable") return sum - entry.amount;
      if (entry.type === "receipt") return sum + entry.amount;
      return sum;
    }, 0),
  );
}

export function movementsForLot(movements: StockMovement[], lotId: string) {
  return movements
    .filter((entry) => entry.lotId === lotId)
    .sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
}

export function receiptLabel(receipt: PlasticReceipt) {
  return receipt.number;
}

export function nextDocNumber(prefix: string, year: number, seq: number) {
  return `${prefix}-${year}-${String(seq).padStart(4, "0")}`;
}

export function todayIsoDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function nowIso() {
  return new Date().toISOString();
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
