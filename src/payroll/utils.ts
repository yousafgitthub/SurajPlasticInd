import type {
  ExpenseRecord,
  MachineOperator,
  PayrollDocument,
  PayrollLine,
  ThekaEntry,
} from "./types";
import { parseNumericInput } from "@/lib/numericInput";
import { KG_EPS, roundKg, roundMoney } from "@/rawPlastic/utils";

export function thekaEarning(productionKg: number, ratePerKg: number) {
  return roundMoney(roundKg(productionKg) * ratePerKg);
}

export function payrollTotals(lines: PayrollLine[], advanceAmount: number, deductionAmount: number, paidAmount: number) {
  const grossEarning = roundMoney(lines.reduce((sum, line) => sum + parseNumericInput(line.amount), 0));
  const advance = roundMoney(Math.max(advanceAmount, 0));
  const deduction = roundMoney(Math.max(deductionAmount, 0));
  const netPayable = roundMoney(Math.max(grossEarning - advance - deduction, 0));
  const paid = roundMoney(Math.max(paidAmount, 0));
  const outstandingAmount = roundMoney(Math.max(netPayable - paid, 0));
  return { grossEarning, advanceAmount: advance, deductionAmount: deduction, netPayable, paidAmount: paid, outstandingAmount };
}

export function validateOperator(input: {
  personId: string;
  hallId: string;
  machineId: string;
  perKgRate: number;
}) {
  const errors: string[] = [];
  if (!input.personId) errors.push("Select a worker.");
  if (!input.hallId) errors.push("Select a hall.");
  if (!input.machineId) errors.push("Select a machine.");
  if (input.perKgRate < 0) errors.push("Per-KG rate cannot be negative.");
  return errors;
}

export function validateTheka(input: {
  date: string;
  operatorId: string;
  productionKg: number;
  ratePerKg: number;
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Date is required.");
  if (!input.operatorId) errors.push("Select an operator.");
  if (!(input.productionKg > 0)) errors.push("Approved production KG must be greater than 0.");
  if (input.ratePerKg < 0) errors.push("Rate per KG cannot be negative.");
  return errors;
}

export function validatePayroll(input: {
  personId: string;
  periodType: string;
  periodStart: string;
  periodEnd: string;
  lines: PayrollLine[];
  advanceAmount: number;
  deductionAmount: number;
  paidAmount: number;
}) {
  const errors: string[] = [];
  if (!input.personId) errors.push("Select a worker.");
  if (!input.periodStart || !input.periodEnd) errors.push("Period start and end are required.");
  if (input.periodEnd < input.periodStart) errors.push("Period end cannot be before start.");
  if (!input.lines.length) errors.push("Add at least one earning line (Theka or manual).");
  if (input.advanceAmount < 0) errors.push("Advance cannot be negative.");
  if (input.deductionAmount < 0) errors.push("Deduction cannot be negative.");
  if (input.paidAmount < 0) errors.push("Paid amount cannot be negative.");
  const totals = payrollTotals(input.lines, input.advanceAmount, input.deductionAmount, input.paidAmount);
  if (input.paidAmount - totals.netPayable > KG_EPS) {
    errors.push("Paid amount cannot exceed net payable.");
  }
  return errors;
}

export function validateExpense(input: {
  date: string;
  categoryId: string;
  hallId: string;
  amount: number;
}) {
  const errors: string[] = [];
  if (!input.date) errors.push("Date is required.");
  if (!input.categoryId) errors.push("Select a category.");
  if (!input.hallId) errors.push("Select a hall allocation.");
  if (!(input.amount > 0)) errors.push("Amount must be greater than 0.");
  return errors;
}

export function operatorOutstanding(
  thekaEntries: ThekaEntry[],
  payrollDocuments: PayrollDocument[],
  personId: string,
) {
  const approvedUnpaid = thekaEntries
    .filter(
      (entry) =>
        entry.personId === personId &&
        (entry.approvalStatus === "approved" || entry.approvalStatus === "paid"),
    )
    .reduce((sum, entry) => sum + entry.earningAmount, 0);
  // Actually paid theka shouldn't double — use approved only for outstanding wages not yet in posted payroll
  const openTheka = thekaEntries
    .filter((entry) => entry.personId === personId && entry.approvalStatus === "approved" && !entry.payrollId)
    .reduce((sum, entry) => sum + entry.earningAmount, 0);
  const payrollOut = payrollDocuments
    .filter((doc) => doc.personId === personId && doc.status === "posted")
    .reduce((sum, doc) => sum + doc.outstandingAmount, 0);
  void approvedUnpaid;
  return roundMoney(openTheka + payrollOut);
}

export function blankPayrollLine(description = "Manual earning", amount = 0): PayrollLine {
  return {
    id: `pline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    description,
    amount,
  };
}

export function expenseHallLabel(hallId: string, halls: Array<{ id: string; name: string }>) {
  if (hallId === "hall_general") return "General";
  return halls.find((entry) => entry.id === hallId)?.name ?? hallId;
}

export type { MachineOperator, ThekaEntry, PayrollDocument, ExpenseRecord };
