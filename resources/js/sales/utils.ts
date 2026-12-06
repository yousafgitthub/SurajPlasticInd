import type {
  CustomerOrder,
  InvoiceLine,
  OrderLine,
  PaymentAllocation,
  PaymentDirection,
  PaymentStatus,
  SalesInvoice,
} from "./types";
import { parseNumericInput } from "@/lib/numericInput";
import { KG_EPS, lineAmount, roundKg, roundMoney } from "@/rawPlastic/utils";

export function sumSalesLines(lines: Array<{ qtyKg: number | string; amount: number }>) {
  const totalKg = roundKg(lines.reduce((sum, line) => sum + parseNumericInput(line.qtyKg), 0));
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.amount, 0));
  return { totalKg, subtotal };
}

export function orderTotals(lines: OrderLine[], discount: number) {
  const { totalKg, subtotal } = sumSalesLines(lines);
  const disc = roundMoney(Math.max(discount, 0));
  const totalAmount = roundMoney(Math.max(subtotal - disc, 0));
  return { totalKg, subtotal, discount: disc, totalAmount };
}

export function invoiceTotals(lines: InvoiceLine[], discount: number, receivedAmount: number) {
  const base = orderTotals(lines, discount);
  const received = roundMoney(Math.max(receivedAmount, 0));
  const outstandingAmount = roundMoney(Math.max(base.totalAmount - received, 0));
  return { ...base, receivedAmount: received, outstandingAmount };
}

export function paymentStatusOf(total: number, received: number): PaymentStatus {
  if (received <= KG_EPS) return "unpaid";
  if (total - received <= KG_EPS) return "paid";
  return "partial";
}

export function validateOrder(input: {
  date: string;
  personId: string;
  lines: OrderLine[];
  discount: number;
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Order date is required.");
  if (!input.personId) errors.push("Select a customer.");
  if (!input.lines.length) errors.push("Add at least one product line.");
  if (input.discount < 0) errors.push("Discount cannot be negative.");
  const { subtotal } = sumSalesLines(input.lines);
  if (input.discount - subtotal > KG_EPS) errors.push("Discount cannot exceed subtotal.");
  input.lines.forEach((line, index) => {
    const n = index + 1;
    if (!line.productId) errors.push(`Line ${n}: choose a product.`);
    if (!(line.qtyKg > 0)) errors.push(`Line ${n}: quantity must be greater than 0 KG.`);
    if (line.ratePerKg < 0) errors.push(`Line ${n}: rate cannot be negative.`);
  });
  return errors;
}

export function validateInvoice(input: {
  date: string;
  personId: string;
  lines: InvoiceLine[];
  discount: number;
  receivedAmount: number;
  availableByProduct: Record<string, number>;
}) {
  const errors = validateOrder(input);
  if (input.receivedAmount < 0) errors.push("Received amount cannot be negative.");
  const { totalAmount } = invoiceTotals(input.lines, input.discount, input.receivedAmount);
  if (input.receivedAmount - totalAmount > KG_EPS) {
    errors.push("Received amount cannot exceed invoice total.");
  }
  const usage = new Map<string, number>();
  input.lines.forEach((line) => {
    usage.set(line.productId, roundKg((usage.get(line.productId) ?? 0) + line.qtyKg));
  });
  for (const [productId, qty] of Array.from(usage.entries())) {
    const available = input.availableByProduct[productId] ?? 0;
    if (qty - available > KG_EPS) {
      errors.push(`Finished stock for a product is short: need ${qty} KG, available ${available} KG.`);
    }
  }
  return errors;
}

export function validatePaymentDoc(input: {
  date: string;
  personId: string;
  amount: number;
  direction: PaymentDirection;
  allocations: PaymentAllocation[];
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Payment date is required.");
  if (!input.personId) errors.push("Select a person.");
  if (!(input.amount > 0)) errors.push("Amount must be greater than 0.");
  const allocated = roundMoney(input.allocations.reduce((sum, line) => sum + line.amount, 0));
  if (allocated - input.amount > KG_EPS) {
    errors.push(`Allocations (${allocated}) exceed payment amount (${input.amount}).`);
  }
  input.allocations.forEach((line, index) => {
    const n = index + 1;
    if (!line.targetId) errors.push(`Allocation ${n}: select a document.`);
    if (!(line.amount > 0)) errors.push(`Allocation ${n}: amount must be greater than 0.`);
  });
  return errors;
}

export function blankOrderLine(productId = ""): OrderLine {
  return {
    id: `oline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    productId,
    qtyKg: 0,
    ratePerKg: 0,
    amount: 0,
  };
}

export function blankInvoiceLine(productId = ""): InvoiceLine {
  return {
    id: `iline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    productId,
    qtyKg: 0,
    ratePerKg: 0,
    amount: 0,
  };
}

export function withLineAmount<T extends { qtyKg: number | string; ratePerKg: number | string; amount: number }>(line: T): T {
  return { ...line, amount: lineAmount(line.qtyKg, line.ratePerKg) };
}

export type LedgerRow = {
  id: string;
  date: string;
  referenceType: string;
  referenceId: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
};

/** Party ledger: Debit = receivable or supplier payment; Credit = payable or customer receipt. */
export function buildPersonLedger(
  entries: Array<{
    id: string;
    date: string;
    type: "payable" | "payment" | "receivable" | "receipt";
    amount: number;
    referenceType: string;
    referenceId: string;
    note: string;
    createdAt: string;
  }>,
): LedgerRow[] {
  const sorted = entries
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  let running = 0;
  return sorted.map((entry) => {
    const debit = entry.type === "receivable" || entry.type === "payment" ? entry.amount : 0;
    const credit = entry.type === "payable" || entry.type === "receipt" ? entry.amount : 0;
    running = roundMoney(running + debit - credit);
    return {
      id: entry.id,
      date: entry.date,
      referenceType: entry.referenceType,
      referenceId: entry.referenceId,
      description: entry.note,
      debit,
      credit,
      runningBalance: running,
    };
  });
}

export function payableBalance(
  entries: Array<{ type: "payable" | "payment" | "receivable" | "receipt"; amount: number }>,
) {
  return roundMoney(
    entries.reduce((sum, entry) => {
      if (entry.type === "payable") return sum + entry.amount;
      if (entry.type === "payment") return sum - entry.amount;
      return sum;
    }, 0),
  );
}

export function receivableBalance(
  entries: Array<{ type: "payable" | "payment" | "receivable" | "receipt"; amount: number }>,
) {
  return roundMoney(
    entries.reduce((sum, entry) => {
      if (entry.type === "receivable") return sum + entry.amount;
      if (entry.type === "receipt") return sum - entry.amount;
      return sum;
    }, 0),
  );
}

export type { CustomerOrder, SalesInvoice };
