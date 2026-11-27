import type { DocStatus } from "@/rawPlastic/types";

export type OperatorPayMethod = "cash" | "bank" | "jazzcash" | "easypaisa" | "other";

/** Machine operator assignment — links a worker person to hall/machine and per-KG rate. */
export type MachineOperator = {
  id: string;
  personId: string;
  hallId: string;
  machineId: string;
  perKgRate: number;
  paymentMethod: OperatorPayMethod;
  active: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type ThekaApprovalStatus = "draft" | "approved" | "rejected" | "cancelled" | "paid";

/**
 * Dana machine Theka (per-KG earnings).
 * productionKg is explicitly approved payable KG — not inferred from input vs good output.
 */
export type ThekaEntry = {
  id: string;
  number: string;
  date: string;
  operatorId: string;
  personId: string;
  hallId: string;
  machineId: string;
  productionKg: number;
  ratePerKg: number;
  earningAmount: number;
  /** Optional link to a Dana batch for traceability only — never pays twice. */
  danaBatchId?: string;
  notes: string;
  approvalStatus: ThekaApprovalStatus;
  payrollId?: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
};

export type PayrollPeriodType = "weekly" | "monthly" | "other";

export type PayrollLine = {
  id: string;
  thekaEntryId?: string;
  description: string;
  amount: number;
};

export type PayrollDocument = {
  id: string;
  number: string;
  personId: string;
  periodType: PayrollPeriodType;
  periodStart: string;
  periodEnd: string;
  lines: PayrollLine[];
  grossEarning: number;
  advanceAmount: number;
  deductionAmount: number;
  netPayable: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentMethod: OperatorPayMethod;
  notes: string;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type ExpenseCategory = {
  id: string;
  name: string;
  active: boolean;
};

/** Hall allocation for expenses — includes General (not a production hall). */
export type ExpenseHallId = string; // hall_a | hall_b | hall_c | hall_general

export type ExpenseRecord = {
  id: string;
  number: string;
  date: string;
  categoryId: string;
  hallId: ExpenseHallId;
  amount: number;
  paymentMethod: OperatorPayMethod;
  description: string;
  attachmentName: string;
  paymentStatus: "unpaid" | "paid";
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

/** Non-party financial audit rows (expenses). Worker wages use Khata. */
export type FinanceLogEntry = {
  id: string;
  date: string;
  type: "expense_out" | "expense_reversal";
  amount: number;
  referenceType: "expense";
  referenceId: string;
  note: string;
  createdAt: string;
};

export type PayrollSlice = {
  machineOperators: MachineOperator[];
  thekaEntries: ThekaEntry[];
  payrollDocuments: PayrollDocument[];
  expenseCategories: ExpenseCategory[];
  expenses: ExpenseRecord[];
  financeLog: FinanceLogEntry[];
};
