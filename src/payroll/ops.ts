import type { FactoryState } from "@/factory/state";
import type { ExpenseRecord, PayrollDocument, ThekaEntry } from "./types";
import { newId, nowIso, outstandingOf, roundMoney } from "@/rawPlastic/utils";

/** Approve Theka → one worker payable. Never posts twice for the same entry. */
export function applyThekaApproval(state: FactoryState, entry: ThekaEntry) {
  const existing = state.khata.find(
    (row) => row.referenceType === "theka" && row.referenceId === entry.id && row.type === "payable",
  );
  if (existing) return;
  const at = entry.approvedAt ?? nowIso();
  state.khata.push({
    id: newId("khata"),
    personId: entry.personId,
    date: entry.date,
    type: "payable",
    amount: entry.earningAmount,
    referenceType: "theka",
    referenceId: entry.id,
    note: `Theka payable ${entry.number} (${entry.productionKg} KG × ${entry.ratePerKg})`,
    createdAt: at,
  });
}

export function reverseThekaApproval(state: FactoryState, entry: ThekaEntry) {
  state.khata = state.khata.filter(
    (row) => !(row.referenceType === "theka" && row.referenceId === entry.id),
  );
}

/** Payroll post → one payment Khata row for paidAmount (if any). Advances are deductions on the doc, not a second wage calc. */
export function applyPayrollPost(state: FactoryState, doc: PayrollDocument) {
  const at = doc.postedAt ?? nowIso();
  if (doc.paidAmount > 0) {
    const existing = state.khata.find(
      (row) => row.referenceType === "payroll" && row.referenceId === doc.id && row.type === "payment",
    );
    if (!existing) {
      state.khata.push({
        id: newId("khata"),
        personId: doc.personId,
        date: doc.periodEnd || doc.periodStart,
        type: "payment",
        amount: doc.paidAmount,
        referenceType: "payroll",
        referenceId: doc.id,
        note: `Payroll ${doc.number} payment`,
        createdAt: at,
      });
    }
  }
  for (const line of doc.lines) {
    if (!line.thekaEntryId) continue;
    const theka = state.thekaEntries.find((entry) => entry.id === line.thekaEntryId);
    if (!theka) continue;
    theka.payrollId = doc.id;
    if (doc.outstandingAmount <= 0.001 && doc.paidAmount + 0.001 >= doc.netPayable) {
      theka.approvalStatus = "paid";
    }
    theka.updatedAt = at;
  }
}

export function reversePayrollPost(state: FactoryState, doc: PayrollDocument) {
  state.khata = state.khata.filter(
    (row) => !(row.referenceType === "payroll" && row.referenceId === doc.id),
  );
  for (const line of doc.lines) {
    if (!line.thekaEntryId) continue;
    const theka = state.thekaEntries.find((entry) => entry.id === line.thekaEntryId);
    if (!theka) continue;
    if (theka.payrollId === doc.id) {
      theka.payrollId = undefined;
      if (theka.approvalStatus === "paid") theka.approvalStatus = "approved";
      theka.updatedAt = nowIso();
    }
  }
}

export function applyExpensePost(state: FactoryState, expense: ExpenseRecord) {
  const at = expense.postedAt ?? nowIso();
  const existing = state.financeLog.find(
    (row) => row.referenceType === "expense" && row.referenceId === expense.id && row.type === "expense_out",
  );
  if (existing) return;
  state.financeLog.push({
    id: newId("flog"),
    date: expense.date,
    type: "expense_out",
    amount: expense.amount,
    referenceType: "expense",
    referenceId: expense.id,
    note: `${expense.number} expense`,
    createdAt: at,
  });
}

export function reverseExpensePost(state: FactoryState, expense: ExpenseRecord) {
  state.financeLog = state.financeLog.filter(
    (row) => !(row.referenceType === "expense" && row.referenceId === expense.id),
  );
}

export function syncPayrollOutstanding(doc: PayrollDocument) {
  doc.outstandingAmount = outstandingOf(doc.netPayable, doc.paidAmount);
  doc.paidAmount = roundMoney(doc.paidAmount);
}
