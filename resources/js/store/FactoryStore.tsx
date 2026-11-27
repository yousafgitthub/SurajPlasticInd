"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { applyBagProductionPost, reverseBagProductionPost } from "@/bags/ops";
import type { BagProductionBatch, BagProductionInput } from "@/bags/types";
import { bagProductionTotals, validateBagProduction } from "@/bags/utils";
import {
  applyDanaProductionPost,
  applyDanaPurchasePost,
  reverseDanaProductionPost,
  reverseDanaPurchasePost,
} from "@/dana/ops";
import type {
  DanaProductionBatch,
  DanaProductionInput,
  DanaProductionOutput,
  DanaProductionWaste,
  DanaPurchase,
  DanaPurchaseLine,
} from "@/dana/types";
import {
  productionTotals,
  sumPurchaseLines,
  validateDanaProduction,
  validateDanaPurchase,
} from "@/dana/utils";
import { createInitialFactoryState } from "@/factory/seed";
import type { FactoryState } from "@/factory/state";
import type {
  KhataEntry,
  Person,
  PersonRole,
  PlasticReceipt,
  ReceiptLine,
  SortingBatch,
  SortingOutputLine,
  StockLot,
  StockMovement,
} from "@/rawPlastic/types";
import {
  categoryName,
  lineAmount,
  lotKey,
  newId,
  nextDocNumber,
  nowIso,
  outstandingOf,
  personKhataBalance,
  roundKg,
  roundMoney,
  sumLines,
  validateReceiptHeader,
  validateReceiptLines,
  validateSorting,
} from "@/rawPlastic/utils";
import {
  applyExpensePost,
  applyPayrollPost,
  applyThekaApproval,
  reverseExpensePost,
  reversePayrollPost,
  reverseThekaApproval,
} from "@/payroll/ops";
import type {
  ExpenseRecord,
  MachineOperator,
  OperatorPayMethod,
  PayrollDocument,
  PayrollLine,
  PayrollPeriodType,
  ThekaEntry,
} from "@/payroll/types";
import {
  payrollTotals,
  thekaEarning,
  validateExpense,
  validateOperator,
  validatePayroll,
  validateTheka,
} from "@/payroll/utils";
import {
  applyPaymentDocumentPost,
  applySalesInvoicePost,
  reversePaymentDocumentPost,
  reverseSalesInvoicePost,
} from "@/sales/ops";
import type {
  CustomerOrder,
  InvoiceLine,
  OrderLine,
  PaymentAllocation,
  PaymentDirection,
  PaymentDocument,
  PaymentMethod,
  SalesInvoice,
} from "@/sales/types";
import {
  invoiceTotals,
  orderTotals,
  paymentStatusOf,
  payableBalance,
  receivableBalance,
  validateInvoice,
  validateOrder,
  validatePaymentDoc,
} from "@/sales/utils";

const STORAGE_KEY = "suraj-plastic.factory.v6";

type SaveReceiptInput = {
  id?: string;
  date: string;
  personId: string;
  vehicleRef: string;
  notes: string;
  lines: ReceiptLine[];
  paidAmount: number;
  status: "draft" | "posted";
};

type SaveSortingInput = {
  id?: string;
  date: string;
  sourceLotId: string;
  hall: string;
  operator: string;
  notes: string;
  inputKg: number;
  outputs: SortingOutputLine[];
  unsortedRemainderKg: number;
  status: "draft" | "posted";
};

type UpsertPersonInput = {
  id?: string;
  name: string;
  phone: string;
  roles: PersonRole[];
  notes?: string;
};

type SaveDanaProductionInput = {
  id?: string;
  date: string;
  hallId: string;
  machineId: string;
  operator: string;
  shift: string;
  notes: string;
  inputs: DanaProductionInput[];
  outputs: DanaProductionOutput[];
  wastes: DanaProductionWaste[];
  status: "draft" | "posted";
};

type SaveDanaPurchaseInput = {
  id?: string;
  date: string;
  personId: string;
  notes: string;
  lines: DanaPurchaseLine[];
  paidAmount: number;
  status: "draft" | "posted";
};

type SaveBagProductionInput = {
  id?: string;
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
  status: "draft" | "posted";
};

type SaveCustomerOrderInput = {
  id?: string;
  date: string;
  personId: string;
  notes: string;
  lines: OrderLine[];
  discount: number;
  status: "draft" | "posted";
};

type SaveSalesInvoiceInput = {
  id?: string;
  date: string;
  personId: string;
  orderId?: string;
  notes: string;
  lines: InvoiceLine[];
  discount: number;
  receivedAmount: number;
  status: "draft" | "posted";
};

type SavePaymentDocumentInput = {
  id?: string;
  date: string;
  personId: string;
  direction: PaymentDirection;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes: string;
  allocations: PaymentAllocation[];
  status: "draft" | "posted";
};

type SaveOperatorInput = {
  id?: string;
  personId: string;
  hallId: string;
  machineId: string;
  perKgRate: number;
  paymentMethod: OperatorPayMethod;
  active: boolean;
  notes: string;
};

type SaveThekaInput = {
  id?: string;
  date: string;
  operatorId: string;
  productionKg: number;
  ratePerKg?: number;
  danaBatchId?: string;
  notes: string;
  approvalStatus: "draft" | "approved" | "rejected";
};

type SavePayrollInput = {
  id?: string;
  personId: string;
  periodType: PayrollPeriodType;
  periodStart: string;
  periodEnd: string;
  lines: PayrollLine[];
  advanceAmount: number;
  deductionAmount: number;
  paidAmount: number;
  paymentMethod: OperatorPayMethod;
  notes: string;
  status: "draft" | "posted";
};

type SaveExpenseInput = {
  id?: string;
  date: string;
  categoryId: string;
  hallId: string;
  amount: number;
  paymentMethod: OperatorPayMethod;
  description: string;
  attachmentName: string;
  paymentStatus: "unpaid" | "paid";
  status: "draft" | "posted";
};

type FactoryStoreValue = {
  ready: boolean;
  state: FactoryState;
  persistenceNote: string;
  upsertPerson: (input: UpsertPersonInput) => { ok: true; person: Person } | { ok: false; errors: string[] };
  saveReceipt: (input: SaveReceiptInput) => { ok: true; receipt: PlasticReceipt } | { ok: false; errors: string[] };
  cancelReceipt: (id: string) => { ok: true } | { ok: false; errors: string[] };
  saveSorting: (input: SaveSortingInput) => { ok: true; batch: SortingBatch } | { ok: false; errors: string[] };
  cancelSorting: (id: string) => { ok: true } | { ok: false; errors: string[] };
  saveDanaProduction: (
    input: SaveDanaProductionInput,
  ) => { ok: true; batch: DanaProductionBatch } | { ok: false; errors: string[] };
  cancelDanaProduction: (id: string) => { ok: true } | { ok: false; errors: string[] };
  saveDanaPurchase: (
    input: SaveDanaPurchaseInput,
  ) => { ok: true; purchase: DanaPurchase } | { ok: false; errors: string[] };
  cancelDanaPurchase: (id: string) => { ok: true } | { ok: false; errors: string[] };
  saveBagProduction: (
    input: SaveBagProductionInput,
  ) => { ok: true; batch: BagProductionBatch } | { ok: false; errors: string[] };
  cancelBagProduction: (id: string) => { ok: true } | { ok: false; errors: string[] };
  saveCustomerOrder: (
    input: SaveCustomerOrderInput,
  ) => { ok: true; order: CustomerOrder } | { ok: false; errors: string[] };
  cancelCustomerOrder: (id: string) => { ok: true } | { ok: false; errors: string[] };
  saveSalesInvoice: (
    input: SaveSalesInvoiceInput,
  ) => { ok: true; invoice: SalesInvoice } | { ok: false; errors: string[] };
  cancelSalesInvoice: (id: string) => { ok: true } | { ok: false; errors: string[] };
  savePaymentDocument: (
    input: SavePaymentDocumentInput,
  ) => { ok: true; payment: PaymentDocument } | { ok: false; errors: string[] };
  cancelPaymentDocument: (id: string) => { ok: true } | { ok: false; errors: string[] };
  saveOperator: (input: SaveOperatorInput) => { ok: true; operator: MachineOperator } | { ok: false; errors: string[] };
  saveTheka: (input: SaveThekaInput) => { ok: true; entry: ThekaEntry } | { ok: false; errors: string[] };
  cancelTheka: (id: string) => { ok: true } | { ok: false; errors: string[] };
  savePayroll: (input: SavePayrollInput) => { ok: true; payroll: PayrollDocument } | { ok: false; errors: string[] };
  cancelPayroll: (id: string) => { ok: true } | { ok: false; errors: string[] };
  saveExpense: (input: SaveExpenseInput) => { ok: true; expense: ExpenseRecord } | { ok: false; errors: string[] };
  cancelExpense: (id: string) => { ok: true } | { ok: false; errors: string[] };
  resetDemoData: () => void;
  personById: (id: string) => Person | undefined;
  receiptById: (id: string) => PlasticReceipt | undefined;
  sortingById: (id: string) => SortingBatch | undefined;
  lotById: (id: string) => StockLot | undefined;
  danaBatchById: (id: string) => DanaProductionBatch | undefined;
  danaPurchaseById: (id: string) => DanaPurchase | undefined;
  bagBatchById: (id: string) => BagProductionBatch | undefined;
  orderById: (id: string) => CustomerOrder | undefined;
  invoiceById: (id: string) => SalesInvoice | undefined;
  paymentById: (id: string) => PaymentDocument | undefined;
  operatorById: (id: string) => MachineOperator | undefined;
  thekaById: (id: string) => ThekaEntry | undefined;
  payrollById: (id: string) => PayrollDocument | undefined;
  expenseById: (id: string) => ExpenseRecord | undefined;
  khataBalance: (personId: string) => number;
  payableOf: (personId: string) => number;
  receivableOf: (personId: string) => number;
};

const FactoryStoreContext = createContext<FactoryStoreValue | null>(null);

function yearFromDate(date: string) {
  return Number(date.slice(0, 4)) || new Date().getFullYear();
}

function cloneState(state: FactoryState): FactoryState {
  return structuredClone(state);
}

function findOrCreateLot(
  lots: StockLot[],
  seed: Omit<StockLot, "id" | "availableKg" | "lastMovementAt"> & { availableKg?: number; lastMovementAt?: string },
  at: string,
) {
  const existing = lots.find(
    (lot) =>
      lotKey(lot) ===
      lotKey({
        personId: seed.personId,
        sourceReceiptId: seed.sourceReceiptId,
        categoryId: seed.categoryId,
        color: seed.color,
        sortedState: seed.sortedState,
      }),
  );
  if (existing) return existing;
  const created: StockLot = {
    id: newId("lot"),
    personId: seed.personId,
    sourceReceiptId: seed.sourceReceiptId,
    categoryId: seed.categoryId,
    color: seed.color,
    sortedState: seed.sortedState,
    availableKg: seed.availableKg ?? 0,
    avgRate: seed.avgRate,
    lastMovementAt: seed.lastMovementAt ?? at,
  };
  lots.push(created);
  return created;
}

function applyReceiptPost(state: FactoryState, receipt: PlasticReceipt) {
  const at = receipt.postedAt ?? nowIso();
  for (const line of receipt.lines) {
    const lot = findOrCreateLot(
      state.lots,
      {
        personId: receipt.personId,
        sourceReceiptId: receipt.id,
        categoryId: line.categoryId,
        color: line.color,
        sortedState: line.sortedState,
        avgRate: line.ratePerKg,
      },
      at,
    );
    const before = lot.availableKg;
    const nextQty = roundKg(before + line.qtyKg);
    if (nextQty > 0) {
      lot.avgRate = roundMoney((lot.avgRate * before + line.ratePerKg * line.qtyKg) / nextQty);
    }
    lot.availableKg = nextQty;
    lot.lastMovementAt = at;
    state.movements.push({
      id: newId("mov"),
      lotId: lot.id,
      type: "receipt_in",
      qtyKg: line.qtyKg,
      at,
      referenceType: "receipt",
      referenceId: receipt.id,
      note: `${receipt.number} received`,
    });
  }

  if (receipt.totalAmount > 0) {
    state.khata.push({
      id: newId("khata"),
      personId: receipt.personId,
      date: receipt.date,
      type: "payable",
      amount: receipt.totalAmount,
      referenceType: "plastic_receipt",
      referenceId: receipt.id,
      note: `Payable for ${receipt.number}`,
      createdAt: at,
    });
  }
  if (receipt.paidAmount > 0) {
    state.khata.push({
      id: newId("khata"),
      personId: receipt.personId,
      date: receipt.date,
      type: "payment",
      amount: receipt.paidAmount,
      referenceType: "plastic_receipt",
      referenceId: receipt.id,
      note: `Payment on ${receipt.number}`,
      createdAt: at,
    });
  }
}

function reverseReceiptPost(state: FactoryState, receipt: PlasticReceipt) {
  state.khata = state.khata.filter(
    (entry) => !(entry.referenceType === "plastic_receipt" && entry.referenceId === receipt.id),
  );
  const relatedMoves = state.movements.filter(
    (entry) => entry.referenceType === "receipt" && entry.referenceId === receipt.id,
  );
  for (const move of relatedMoves) {
    const lot = state.lots.find((entry) => entry.id === move.lotId);
    if (lot) {
      lot.availableKg = roundKg(lot.availableKg - move.qtyKg);
      lot.lastMovementAt = nowIso();
    }
  }
  state.movements = state.movements.filter(
    (entry) => !(entry.referenceType === "receipt" && entry.referenceId === receipt.id),
  );
  state.lots = state.lots.filter((lot) => lot.availableKg > 0.0005 || lot.sourceReceiptId !== receipt.id);
}

function applySortingPost(state: FactoryState, batch: SortingBatch) {
  const at = batch.postedAt ?? nowIso();
  const source = state.lots.find((lot) => lot.id === batch.sourceLotId);
  if (!source) throw new Error("Source lot missing.");
  source.availableKg = roundKg(source.availableKg - batch.inputKg);
  source.lastMovementAt = at;
  state.movements.push({
    id: newId("mov"),
    lotId: source.id,
    type: "sorting_out",
    qtyKg: -batch.inputKg,
    at,
    referenceType: "sorting",
    referenceId: batch.id,
    note: `${batch.number} sorted from lot`,
  });

  for (const line of batch.outputs) {
    const lot = findOrCreateLot(
      state.lots,
      {
        personId: source.personId,
        sourceReceiptId: source.sourceReceiptId,
        categoryId: line.categoryId,
        color: line.color,
        sortedState: "sorted",
        avgRate: source.avgRate,
      },
      at,
    );
    lot.availableKg = roundKg(lot.availableKg + line.qtyKg);
    lot.lastMovementAt = at;
    state.movements.push({
      id: newId("mov"),
      lotId: lot.id,
      type: "sorting_in",
      qtyKg: line.qtyKg,
      at,
      referenceType: "sorting",
      referenceId: batch.id,
      note: `${batch.number} → ${categoryName(state.categories, line.categoryId)}`,
    });
  }

  if (batch.unsortedRemainderKg > 0) {
    const remainder = findOrCreateLot(
      state.lots,
      {
        personId: source.personId,
        sourceReceiptId: source.sourceReceiptId,
        categoryId: source.categoryId,
        color: source.color,
        sortedState: "unsorted",
        avgRate: source.avgRate,
      },
      at,
    );
    // If remainder lot is the same as source, qty already reduced by full input; add remainder back.
    if (remainder.id === source.id) {
      remainder.availableKg = roundKg(remainder.availableKg + batch.unsortedRemainderKg);
    } else {
      remainder.availableKg = roundKg(remainder.availableKg + batch.unsortedRemainderKg);
    }
    remainder.lastMovementAt = at;
    state.movements.push({
      id: newId("mov"),
      lotId: remainder.id,
      type: "sorting_remainder",
      qtyKg: batch.unsortedRemainderKg,
      at,
      referenceType: "sorting",
      referenceId: batch.id,
      note: `${batch.number} unsorted remainder`,
    });
  }
}

function reverseSortingPost(state: FactoryState, batch: SortingBatch) {
  const related = state.movements.filter(
    (entry) => entry.referenceType === "sorting" && entry.referenceId === batch.id,
  );
  for (const move of related) {
    const lot = state.lots.find((entry) => entry.id === move.lotId);
    if (!lot) continue;
    lot.availableKg = roundKg(lot.availableKg - move.qtyKg);
    lot.lastMovementAt = nowIso();
  }
  state.movements = state.movements.filter(
    (entry) => !(entry.referenceType === "sorting" && entry.referenceId === batch.id),
  );
  state.lots = state.lots.filter((lot) => lot.availableKg > 0.0005);
}

function isFactoryState(value: unknown): value is FactoryState {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return Boolean(
    record.people &&
      record.categories &&
      record.danaCategories &&
      record.halls &&
      record.machines &&
      record.bagProducts &&
      record.finishedLots &&
      record.customerOrders &&
      record.salesInvoices &&
      record.paymentDocuments &&
      record.machineOperators &&
      record.thekaEntries &&
      record.payrollDocuments &&
      record.expenseCategories &&
      record.expenses &&
      record.financeLog,
  );
}

export function FactoryStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FactoryState>(() => createInitialFactoryState());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FactoryState;
        if (isFactoryState(parsed)) setState(parsed);
      }
    } catch {
      // Keep seed state if storage is corrupt.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, ready]);

  const upsertPerson = useCallback((input: UpsertPersonInput): { ok: true; person: Person } | { ok: false; errors: string[] } => {
    const name = input.name.trim();
    const phone = input.phone.trim();
    const errors: string[] = [];
    if (!name) errors.push("Person name is required.");
    if (!input.roles.length) errors.push("Choose at least one role.");
    if (errors.length) return { ok: false, errors };

    let result: { ok: true; person: Person } | { ok: false; errors: string[] } = {
      ok: false,
      errors: ["Could not save person."],
    };
    setState((current) => {
      const next = cloneState(current);
      const duplicate = next.people.find((entry) => {
        if (input.id && entry.id === input.id) return false;
        const sameName = entry.name.trim().toLowerCase() === name.toLowerCase();
        const samePhone = phone && entry.phone && entry.phone.replace(/\D/g, "") === phone.replace(/\D/g, "");
        return sameName || Boolean(samePhone);
      });
      if (duplicate) {
        result = {
          ok: false,
          errors: [`A person already exists: ${duplicate.name}${duplicate.phone ? ` (${duplicate.phone})` : ""}.`],
        };
        return current;
      }
      if (input.id) {
        const existing = next.people.find((entry) => entry.id === input.id);
        if (!existing) {
          result = { ok: false, errors: ["Person not found."] };
          return current;
        }
        existing.name = name;
        existing.phone = phone;
        existing.roles = input.roles;
        existing.notes = input.notes?.trim() ?? "";
        result = { ok: true, person: existing };
        return next;
      }
      const person: Person = {
        id: newId("person"),
        name,
        phone,
        roles: input.roles,
        notes: input.notes?.trim() ?? "",
        createdAt: nowIso(),
      };
      next.people.unshift(person);
      result = { ok: true, person };
      return next;
    });
    return result;
  }, []);

  const saveReceipt = useCallback((input: SaveReceiptInput) => {
    const lines = input.lines.map((line) => ({
      ...line,
      color: line.color.trim(),
      qtyKg: roundKg(line.qtyKg),
      ratePerKg: roundMoney(line.ratePerKg),
      amount: lineAmount(line.qtyKg, line.ratePerKg),
    }));
    const totals = sumLines(lines);
    const paidAmount = roundMoney(input.paidAmount);
    const errors = [
      ...validateReceiptHeader({
        date: input.date,
        personId: input.personId,
        paidAmount,
        totalAmount: totals.totalAmount,
      }),
      ...validateReceiptLines(lines),
    ];
    if (errors.length) return { ok: false as const, errors };

    let saved: PlasticReceipt | undefined;
    setState((current) => {
      const next = cloneState(current);
      const existing = input.id ? next.receipts.find((entry) => entry.id === input.id) : undefined;
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted receipts cannot return to draft. Cancel and create a correction receipt.");
        return current;
      }
      if (existing?.status === "cancelled") {
        errors.push("Cancelled receipts cannot be edited.");
        return current;
      }
      if (existing?.status === "posted") {
        const linkedSort = next.sortings.some(
          (batch) => batch.status !== "cancelled" && batch.sourceReceiptId === existing.id,
        );
        if (linkedSort) {
          errors.push("This receipt already has sorting activity. Cancel related sorting first.");
          return current;
        }
        const lotIds = new Set(next.lots.filter((lot) => lot.sourceReceiptId === existing.id).map((lot) => lot.id));
        const linkedDana = next.danaBatches.some(
          (batch) =>
            batch.status !== "cancelled" && batch.inputs.some((line) => lotIds.has(line.rawLotId)),
        );
        if (linkedDana) {
          errors.push("This receipt already feeds Dana production. Cancel related Dana batches first.");
          return current;
        }
        reverseReceiptPost(next, existing);
      }

      const stamp = nowIso();
      const number =
        existing?.number ??
        nextDocNumber("RP", yearFromDate(input.date), ++next.counters.receipt);
      const receipt: PlasticReceipt = {
        id: existing?.id ?? newId("receipt"),
        number,
        date: input.date,
        personId: input.personId,
        vehicleRef: input.vehicleRef.trim(),
        notes: input.notes.trim(),
        lines,
        totalKg: totals.totalKg,
        totalAmount: totals.totalAmount,
        paidAmount,
        outstandingAmount: outstandingOf(totals.totalAmount, paidAmount),
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };

      if (existing) {
        Object.assign(existing, receipt);
        saved = existing;
      } else {
        next.receipts.unshift(receipt);
        saved = receipt;
      }
      if (receipt.status === "posted") applyReceiptPost(next, receipt);
      return next;
    });

    if (errors.length || !saved) return { ok: false as const, errors: errors.length ? errors : ["Could not save receipt."] };
    return { ok: true as const, receipt: saved };
  }, []);

  const cancelReceipt = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const receipt = next.receipts.find((entry) => entry.id === id);
      if (!receipt) {
        errors.push("Receipt not found.");
        return current;
      }
      if (receipt.status === "cancelled") return current;
      const linkedSort = next.sortings.some(
        (batch) => batch.status !== "cancelled" && batch.sourceReceiptId === receipt.id,
      );
      if (linkedSort) {
        errors.push("Cancel related sorting batches before cancelling this receipt.");
        return current;
      }
      const lotIds = new Set(next.lots.filter((lot) => lot.sourceReceiptId === receipt.id).map((lot) => lot.id));
      const linkedDana = next.danaBatches.some(
        (batch) =>
          batch.status !== "cancelled" && batch.inputs.some((line) => lotIds.has(line.rawLotId)),
      );
      if (linkedDana) {
        errors.push("Cancel related Dana production batches before cancelling this receipt.");
        return current;
      }
      if (receipt.status === "posted") reverseReceiptPost(next, receipt);
      receipt.status = "cancelled";
      receipt.updatedAt = nowIso();
      receipt.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const saveSorting = useCallback((input: SaveSortingInput) => {
    let saved: SortingBatch | undefined;
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const source = next.lots.find((lot) => lot.id === input.sourceLotId);
      if (!source) {
        errors.push("Source lot not found.");
        return current;
      }
      if (source.sortedState !== "unsorted" || source.availableKg <= 0) {
        errors.push("Choose an unsorted lot with available KG.");
        return current;
      }
      const outputs = input.outputs.map((line) => ({
        ...line,
        color: line.color.trim(),
        qtyKg: roundKg(line.qtyKg),
      }));
      const inputKg = roundKg(input.inputKg);
      const unsortedRemainderKg = roundKg(input.unsortedRemainderKg);
      const existing = input.id ? next.sortings.find((entry) => entry.id === input.id) : undefined;
      const availableForEdit =
        existing?.status === "posted" && existing.sourceLotId === source.id
          ? roundKg(source.availableKg + existing.inputKg)
          : source.availableKg;

      errors.push(
        ...validateSorting({
          date: input.date,
          sourceLotId: input.sourceLotId,
          inputKg,
          availableKg: availableForEdit,
          outputs,
          unsortedRemainderKg,
          categories: next.categories,
        }),
      );
      if (errors.length) return current;
      if (existing?.status === "cancelled") {
        errors.push("Cancelled sorting batches cannot be edited.");
        return current;
      }
      if (existing?.status === "posted") reverseSortingPost(next, existing);

      const stamp = nowIso();
      const batch: SortingBatch = {
        id: existing?.id ?? newId("sort"),
        number:
          existing?.number ?? nextDocNumber("PS", yearFromDate(input.date), ++next.counters.sorting),
        date: input.date,
        sourceReceiptId: source.sourceReceiptId,
        sourceLotId: source.id,
        hall: input.hall.trim(),
        operator: input.operator.trim(),
        notes: input.notes.trim(),
        inputKg,
        outputs,
        unsortedRemainderKg,
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, batch);
        saved = existing;
      } else {
        next.sortings.unshift(batch);
        saved = batch;
      }
      if (batch.status === "posted") applySortingPost(next, batch);
      return next;
    });
    if (errors.length || !saved) return { ok: false as const, errors: errors.length ? errors : ["Could not save sorting."] };
    return { ok: true as const, batch: saved };
  }, []);

  const cancelSorting = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const batch = next.sortings.find((entry) => entry.id === id);
      if (!batch) {
        errors.push("Sorting batch not found.");
        return current;
      }
      if (batch.status === "cancelled") return current;
      if (batch.status === "posted") reverseSortingPost(next, batch);
      batch.status = "cancelled";
      batch.updatedAt = nowIso();
      batch.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const saveDanaProduction = useCallback((input: SaveDanaProductionInput) => {
    let saved: DanaProductionBatch | undefined;
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const existing = input.id ? next.danaBatches.find((entry) => entry.id === input.id) : undefined;
      const inputs = input.inputs.map((line) => ({
        ...line,
        qtyKg: roundKg(line.qtyKg),
      }));
      const outputs = input.outputs.map((line) => ({
        ...line,
        color: line.color.trim(),
        qtyKg: roundKg(line.qtyKg),
      }));
      const wastes = input.wastes.map((line) => ({
        ...line,
        note: line.note.trim(),
        qtyKg: roundKg(line.qtyKg),
      }));

      const availableByLot: Record<string, number> = {};
      for (const lot of next.lots) {
        availableByLot[lot.id] = lot.availableKg;
      }
      if (existing?.status === "posted") {
        for (const line of existing.inputs) {
          availableByLot[line.rawLotId] = roundKg((availableByLot[line.rawLotId] ?? 0) + line.qtyKg);
        }
      }

      errors.push(
        ...validateDanaProduction({
          date: input.date,
          hallId: input.hallId,
          machineId: input.machineId,
          operator: input.operator,
          inputs,
          outputs,
          wastes,
          availableByLot,
          categories: next.danaCategories,
        }),
      );
      const machine = next.machines.find((entry) => entry.id === input.machineId);
      if (machine && machine.hallId !== input.hallId) {
        errors.push("Selected machine does not belong to the selected hall.");
      }
      if (errors.length) return current;
      if (existing?.status === "cancelled") {
        errors.push("Cancelled Dana batches cannot be edited.");
        return current;
      }
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted Dana batches cannot return to draft. Cancel and create a correction.");
        return current;
      }
      if (existing?.status === "posted") reverseDanaProductionPost(next, existing);

      const totals = productionTotals(inputs, outputs, wastes);
      const stamp = nowIso();
      const batch: DanaProductionBatch = {
        id: existing?.id ?? newId("dbatch"),
        number:
          existing?.number ?? nextDocNumber("DP", yearFromDate(input.date), ++next.counters.danaBatch),
        date: input.date,
        hallId: input.hallId,
        machineId: input.machineId,
        operator: input.operator.trim(),
        shift: input.shift.trim(),
        notes: input.notes.trim(),
        inputs,
        outputs,
        wastes,
        totalInputKg: totals.totalInputKg,
        totalGoodOutputKg: totals.totalGoodOutputKg,
        totalWasteKg: totals.totalWasteKg,
        unaccountedKg: totals.unaccountedKg,
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, batch);
        saved = existing;
      } else {
        next.danaBatches.unshift(batch);
        saved = batch;
      }
      if (batch.status === "posted") applyDanaProductionPost(next, batch);
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save Dana production."] };
    }
    return { ok: true as const, batch: saved };
  }, []);

  const cancelDanaProduction = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const batch = next.danaBatches.find((entry) => entry.id === id);
      if (!batch) {
        errors.push("Dana production batch not found.");
        return current;
      }
      if (batch.status === "cancelled") return current;
      const lotIds = new Set(
        next.danaLots.filter((lot) => lot.sourceBatchId === batch.id).map((lot) => lot.id),
      );
      const linkedBag = next.bagBatches.some(
        (bag) => bag.status !== "cancelled" && bag.inputs.some((line) => lotIds.has(line.danaLotId)),
      );
      if (linkedBag) {
        errors.push("Cancel related bag production batches before cancelling this Dana batch.");
        return current;
      }
      if (batch.status === "posted") reverseDanaProductionPost(next, batch);
      batch.status = "cancelled";
      batch.updatedAt = nowIso();
      batch.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const saveDanaPurchase = useCallback((input: SaveDanaPurchaseInput) => {
    const lines = input.lines.map((line) => ({
      ...line,
      color: line.color.trim(),
      qtyKg: roundKg(line.qtyKg),
      ratePerKg: roundMoney(line.ratePerKg),
      amount: lineAmount(line.qtyKg, line.ratePerKg),
    }));
    const totals = sumPurchaseLines(lines);
    const paidAmount = roundMoney(input.paidAmount);
    const errors: string[] = [];
    let saved: DanaPurchase | undefined;
    setState((current) => {
      const next = cloneState(current);
      errors.push(
        ...validateDanaPurchase({
          date: input.date,
          personId: input.personId,
          lines,
          paidAmount,
          categories: next.danaCategories,
        }),
      );
      if (errors.length) return current;

      const existing = input.id ? next.danaPurchases.find((entry) => entry.id === input.id) : undefined;
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted purchases cannot return to draft.");
        return current;
      }
      if (existing?.status === "cancelled") {
        errors.push("Cancelled purchases cannot be edited.");
        return current;
      }
      if (existing?.status === "posted") reverseDanaPurchasePost(next, existing);

      const stamp = nowIso();
      const purchase: DanaPurchase = {
        id: existing?.id ?? newId("dpurchase"),
        number:
          existing?.number ??
          nextDocNumber("DX", yearFromDate(input.date), ++next.counters.danaPurchase),
        date: input.date,
        personId: input.personId,
        notes: input.notes.trim(),
        lines,
        totalKg: totals.totalKg,
        totalAmount: totals.totalAmount,
        paidAmount,
        outstandingAmount: outstandingOf(totals.totalAmount, paidAmount),
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, purchase);
        saved = existing;
      } else {
        next.danaPurchases.unshift(purchase);
        saved = purchase;
      }
      if (purchase.status === "posted") applyDanaPurchasePost(next, purchase);
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save Dana purchase."] };
    }
    return { ok: true as const, purchase: saved };
  }, []);

  const cancelDanaPurchase = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const purchase = next.danaPurchases.find((entry) => entry.id === id);
      if (!purchase) {
        errors.push("Dana purchase not found.");
        return current;
      }
      if (purchase.status === "cancelled") return current;
      if (purchase.status === "posted") reverseDanaPurchasePost(next, purchase);
      purchase.status = "cancelled";
      purchase.updatedAt = nowIso();
      purchase.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const saveBagProduction = useCallback((input: SaveBagProductionInput) => {
    let saved: BagProductionBatch | undefined;
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const existing = input.id ? next.bagBatches.find((entry) => entry.id === input.id) : undefined;
      const inputs = input.inputs.map((line) => ({
        ...line,
        qtyKg: roundKg(line.qtyKg),
      }));
      const finishedKg = roundKg(input.finishedKg);
      const wasteKg = roundKg(input.wasteKg);

      const availableByLot: Record<string, number> = {};
      for (const lot of next.danaLots) {
        availableByLot[lot.id] = lot.availableKg;
      }
      if (existing?.status === "posted") {
        for (const line of existing.inputs) {
          availableByLot[line.danaLotId] = roundKg((availableByLot[line.danaLotId] ?? 0) + line.qtyKg);
        }
      }

      errors.push(
        ...validateBagProduction({
          date: input.date,
          productId: input.productId,
          hallId: input.hallId,
          machineId: input.machineId,
          operator: input.operator,
          inputs,
          finishedKg,
          wasteKg,
          availableByLot,
          products: next.bagProducts,
        }),
      );
      const machine = next.machines.find((entry) => entry.id === input.machineId);
      if (machine && machine.hallId !== input.hallId) {
        errors.push("Selected machine does not belong to the selected hall.");
      }
      if (errors.length) return current;
      if (existing?.status === "cancelled") {
        errors.push("Cancelled bag batches cannot be edited.");
        return current;
      }
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted bag batches cannot return to draft. Cancel and create a correction.");
        return current;
      }
      if (existing?.status === "posted") reverseBagProductionPost(next, existing);

      const totals = bagProductionTotals(inputs, finishedKg, wasteKg);
      const stamp = nowIso();
      const batch: BagProductionBatch = {
        id: existing?.id ?? newId("bbatch"),
        number:
          existing?.number ?? nextDocNumber("BP", yearFromDate(input.date), ++next.counters.bagBatch),
        date: input.date,
        productId: input.productId,
        hallId: input.hallId,
        machineId: input.machineId,
        operator: input.operator.trim(),
        shift: input.shift.trim(),
        notes: input.notes.trim(),
        inputs,
        finishedKg: totals.finishedKg,
        wasteKg: totals.wasteKg,
        totalDanaKg: totals.totalDanaKg,
        unaccountedKg: totals.unaccountedKg,
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, batch);
        saved = existing;
      } else {
        next.bagBatches.unshift(batch);
        saved = batch;
      }
      if (batch.status === "posted") applyBagProductionPost(next, batch);
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save bag production."] };
    }
    return { ok: true as const, batch: saved };
  }, []);

  const cancelBagProduction = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const batch = next.bagBatches.find((entry) => entry.id === id);
      if (!batch) {
        errors.push("Bag production batch not found.");
        return current;
      }
      if (batch.status === "cancelled") return current;
      if (batch.status === "posted") reverseBagProductionPost(next, batch);
      batch.status = "cancelled";
      batch.updatedAt = nowIso();
      batch.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const saveCustomerOrder = useCallback((input: SaveCustomerOrderInput) => {
    const lines = input.lines.map((line) => ({
      ...line,
      qtyKg: roundKg(line.qtyKg),
      ratePerKg: roundMoney(line.ratePerKg),
      amount: lineAmount(line.qtyKg, line.ratePerKg),
    }));
    const discount = roundMoney(input.discount);
    const totals = orderTotals(lines, discount);
    const errors: string[] = [];
    let saved: CustomerOrder | undefined;
    setState((current) => {
      const next = cloneState(current);
      errors.push(...validateOrder({ date: input.date, personId: input.personId, lines, discount }));
      const person = next.people.find((entry) => entry.id === input.personId);
      if (person && !person.roles.includes("customer")) {
        errors.push("Selected person needs the Customer role. Edit the person or pick a customer.");
      }
      if (errors.length) return current;
      const existing = input.id ? next.customerOrders.find((entry) => entry.id === input.id) : undefined;
      if (existing?.status === "cancelled") {
        errors.push("Cancelled orders cannot be edited.");
        return current;
      }
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted orders cannot return to draft.");
        return current;
      }
      const stamp = nowIso();
      const order: CustomerOrder = {
        id: existing?.id ?? newId("order"),
        number:
          existing?.number ??
          nextDocNumber("CO", yearFromDate(input.date), ++next.counters.customerOrder),
        date: input.date,
        personId: input.personId,
        notes: input.notes.trim(),
        lines,
        subtotal: totals.subtotal,
        discount: totals.discount,
        totalAmount: totals.totalAmount,
        totalKg: totals.totalKg,
        fulfilmentStatus: existing?.fulfilmentStatus ?? "open",
        paymentStatus: existing?.paymentStatus ?? "unpaid",
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      // Orders do not reserve or reduce finished stock — only invoices do.
      if (existing) {
        Object.assign(existing, order);
        saved = existing;
      } else {
        next.customerOrders.unshift(order);
        saved = order;
      }
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save order."] };
    }
    return { ok: true as const, order: saved };
  }, []);

  const cancelCustomerOrder = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const order = next.customerOrders.find((entry) => entry.id === id);
      if (!order) {
        errors.push("Order not found.");
        return current;
      }
      if (order.status === "cancelled") return current;
      const linked = next.salesInvoices.some(
        (invoice) => invoice.status !== "cancelled" && invoice.orderId === order.id,
      );
      if (linked) {
        errors.push("Cancel related sales invoices before cancelling this order.");
        return current;
      }
      order.status = "cancelled";
      order.fulfilmentStatus = "cancelled";
      order.updatedAt = nowIso();
      order.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const saveSalesInvoice = useCallback((input: SaveSalesInvoiceInput) => {
    const lines = input.lines.map((line) => ({
      ...line,
      qtyKg: roundKg(line.qtyKg),
      ratePerKg: roundMoney(line.ratePerKg),
      amount: lineAmount(line.qtyKg, line.ratePerKg),
    }));
    const discount = roundMoney(input.discount);
    const receivedAmount = roundMoney(input.receivedAmount);
    const totals = invoiceTotals(lines, discount, receivedAmount);
    const errors: string[] = [];
    let saved: SalesInvoice | undefined;
    setState((current) => {
      const next = cloneState(current);
      const existing = input.id ? next.salesInvoices.find((entry) => entry.id === input.id) : undefined;
      const availableByProduct: Record<string, number> = {};
      for (const lot of next.finishedLots) {
        availableByProduct[lot.productId] = lot.availableKg;
      }
      if (existing?.status === "posted") {
        for (const line of existing.lines) {
          availableByProduct[line.productId] = roundKg(
            (availableByProduct[line.productId] ?? 0) + line.qtyKg,
          );
        }
      }
      errors.push(
        ...validateInvoice({
          date: input.date,
          personId: input.personId,
          lines,
          discount,
          receivedAmount,
          availableByProduct,
        }),
      );
      const person = next.people.find((entry) => entry.id === input.personId);
      if (person && !person.roles.includes("customer")) {
        errors.push("Selected person needs the Customer role.");
      }
      if (errors.length) return current;
      if (existing?.status === "cancelled") {
        errors.push("Cancelled invoices cannot be edited.");
        return current;
      }
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted invoices cannot return to draft.");
        return current;
      }
      const linkedPayments = next.paymentDocuments.some(
        (doc) =>
          doc.status !== "cancelled" &&
          doc.allocations.some((line) => line.targetType === "sales_invoice" && line.targetId === existing?.id),
      );
      if (existing?.status === "posted" && linkedPayments) {
        errors.push("This invoice has payment allocations. Cancel those payments first.");
        return current;
      }
      if (existing?.status === "posted") reverseSalesInvoicePost(next, existing);

      const stamp = nowIso();
      const invoice: SalesInvoice = {
        id: existing?.id ?? newId("invoice"),
        number:
          existing?.number ??
          nextDocNumber("SI", yearFromDate(input.date), ++next.counters.salesInvoice),
        date: input.date,
        personId: input.personId,
        orderId: input.orderId || undefined,
        notes: input.notes.trim(),
        lines,
        subtotal: totals.subtotal,
        discount: totals.discount,
        totalAmount: totals.totalAmount,
        totalKg: totals.totalKg,
        receivedAmount: totals.receivedAmount,
        outstandingAmount: totals.outstandingAmount,
        paymentStatus: paymentStatusOf(totals.totalAmount, totals.receivedAmount),
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, invoice);
        saved = existing;
      } else {
        next.salesInvoices.unshift(invoice);
        saved = invoice;
      }
      if (invoice.status === "posted") {
        applySalesInvoicePost(next, invoice);
        if (invoice.orderId) {
          const order = next.customerOrders.find((entry) => entry.id === invoice.orderId);
          if (order && order.status !== "cancelled") {
            order.fulfilmentStatus = "fulfilled";
            order.paymentStatus = invoice.paymentStatus;
            order.updatedAt = stamp;
          }
        }
      }
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save invoice."] };
    }
    return { ok: true as const, invoice: saved };
  }, []);

  const cancelSalesInvoice = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const invoice = next.salesInvoices.find((entry) => entry.id === id);
      if (!invoice) {
        errors.push("Invoice not found.");
        return current;
      }
      if (invoice.status === "cancelled") return current;
      const linkedPayments = next.paymentDocuments.some(
        (doc) =>
          doc.status !== "cancelled" &&
          doc.allocations.some((line) => line.targetType === "sales_invoice" && line.targetId === invoice.id),
      );
      if (linkedPayments) {
        errors.push("Cancel related payment documents before cancelling this invoice.");
        return current;
      }
      if (invoice.status === "posted") reverseSalesInvoicePost(next, invoice);
      invoice.status = "cancelled";
      invoice.updatedAt = nowIso();
      invoice.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const savePaymentDocument = useCallback((input: SavePaymentDocumentInput) => {
    const amount = roundMoney(input.amount);
    const allocations = input.allocations.map((line) => ({
      ...line,
      amount: roundMoney(line.amount),
    }));
    const unallocatedAmount = roundMoney(
      Math.max(amount - allocations.reduce((sum, line) => sum + line.amount, 0), 0),
    );
    const errors: string[] = [];
    let saved: PaymentDocument | undefined;
    setState((current) => {
      const next = cloneState(current);
      errors.push(
        ...validatePaymentDoc({
          date: input.date,
          personId: input.personId,
          amount,
          direction: input.direction,
          allocations,
        }),
      );
      for (const line of allocations) {
        if (line.targetType === "sales_invoice") {
          const invoice = next.salesInvoices.find((entry) => entry.id === line.targetId);
          if (!invoice || invoice.status !== "posted") {
            errors.push("Allocate only to posted sales invoices.");
            continue;
          }
          if (invoice.personId !== input.personId) errors.push("Invoice belongs to another person.");
          if (input.direction !== "in") errors.push("Customer invoice allocations require an incoming receipt.");
          if (line.amount - invoice.outstandingAmount > 0.001) {
            errors.push(`Allocation exceeds outstanding on ${invoice.number}.`);
          }
        }
        if (line.targetType === "plastic_receipt") {
          const receipt = next.receipts.find((entry) => entry.id === line.targetId);
          if (!receipt || receipt.status !== "posted") {
            errors.push("Allocate only to posted plastic receipts.");
            continue;
          }
          if (receipt.personId !== input.personId) errors.push("Receipt belongs to another person.");
          if (input.direction !== "out") errors.push("Supplier receipt allocations require an outgoing payment.");
          if (line.amount - receipt.outstandingAmount > 0.001) {
            errors.push(`Allocation exceeds outstanding on ${receipt.number}.`);
          }
        }
        if (line.targetType === "dana_purchase") {
          const purchase = next.danaPurchases.find((entry) => entry.id === line.targetId);
          if (!purchase || purchase.status !== "posted") {
            errors.push("Allocate only to posted Dana purchases.");
            continue;
          }
          if (purchase.personId !== input.personId) errors.push("Purchase belongs to another person.");
          if (input.direction !== "out") errors.push("Dana purchase allocations require an outgoing payment.");
          if (line.amount - purchase.outstandingAmount > 0.001) {
            errors.push(`Allocation exceeds outstanding on ${purchase.number}.`);
          }
        }
      }
      if (errors.length) return current;
      const existing = input.id ? next.paymentDocuments.find((entry) => entry.id === input.id) : undefined;
      if (existing?.status === "cancelled") {
        errors.push("Cancelled payments cannot be edited.");
        return current;
      }
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted payments cannot return to draft.");
        return current;
      }
      if (existing?.status === "posted") reversePaymentDocumentPost(next, existing);

      const stamp = nowIso();
      const payment: PaymentDocument = {
        id: existing?.id ?? newId("paydoc"),
        number:
          existing?.number ??
          nextDocNumber(input.direction === "in" ? "RC" : "PV", yearFromDate(input.date), ++next.counters.paymentDoc),
        date: input.date,
        personId: input.personId,
        direction: input.direction,
        amount,
        method: input.method,
        reference: input.reference.trim(),
        notes: input.notes.trim(),
        allocations,
        unallocatedAmount,
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, payment);
        saved = existing;
      } else {
        next.paymentDocuments.unshift(payment);
        saved = payment;
      }
      if (payment.status === "posted") applyPaymentDocumentPost(next, payment);
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save payment."] };
    }
    return { ok: true as const, payment: saved };
  }, []);

  const cancelPaymentDocument = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const payment = next.paymentDocuments.find((entry) => entry.id === id);
      if (!payment) {
        errors.push("Payment not found.");
        return current;
      }
      if (payment.status === "cancelled") return current;
      if (payment.status === "posted") reversePaymentDocumentPost(next, payment);
      payment.status = "cancelled";
      payment.updatedAt = nowIso();
      payment.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const saveOperator = useCallback((input: SaveOperatorInput) => {
    const errors = validateOperator(input);
    let saved: MachineOperator | undefined;
    setState((current) => {
      const next = cloneState(current);
      const person = next.people.find((entry) => entry.id === input.personId);
      if (!person) {
        errors.push("Worker not found.");
        return current;
      }
      if (!person.roles.includes("worker")) {
        errors.push("Person needs the Worker role.");
      }
      const machine = next.machines.find((entry) => entry.id === input.machineId);
      if (machine && machine.hallId !== input.hallId) {
        errors.push("Machine does not belong to the selected hall.");
      }
      const duplicate = next.machineOperators.find(
        (entry) =>
          entry.personId === input.personId &&
          entry.active &&
          entry.id !== input.id &&
          entry.machineId === input.machineId,
      );
      if (duplicate) errors.push("This worker is already assigned to that machine.");
      if (errors.length) return current;
      const stamp = nowIso();
      const existing = input.id ? next.machineOperators.find((entry) => entry.id === input.id) : undefined;
      const operator: MachineOperator = {
        id: existing?.id ?? newId("op"),
        personId: input.personId,
        hallId: input.hallId,
        machineId: input.machineId,
        perKgRate: roundMoney(input.perKgRate),
        paymentMethod: input.paymentMethod,
        active: input.active,
        notes: input.notes.trim(),
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
      };
      if (existing) {
        Object.assign(existing, operator);
        saved = existing;
      } else {
        next.machineOperators.unshift(operator);
        saved = operator;
      }
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save operator."] };
    }
    return { ok: true as const, operator: saved };
  }, []);

  const saveTheka = useCallback((input: SaveThekaInput) => {
    const errors: string[] = [];
    let saved: ThekaEntry | undefined;
    setState((current) => {
      const next = cloneState(current);
      const operator = next.machineOperators.find((entry) => entry.id === input.operatorId);
      if (!operator || !operator.active) {
        errors.push("Select an active machine operator.");
        return current;
      }
      const ratePerKg = roundMoney(input.ratePerKg ?? operator.perKgRate);
      const productionKg = roundKg(input.productionKg);
      errors.push(
        ...validateTheka({
          date: input.date,
          operatorId: input.operatorId,
          productionKg,
          ratePerKg,
        }),
      );
      if (input.danaBatchId) {
        const linked = next.thekaEntries.find(
          (entry) =>
            entry.danaBatchId === input.danaBatchId &&
            entry.approvalStatus !== "cancelled" &&
            entry.approvalStatus !== "rejected" &&
            entry.id !== input.id,
        );
        if (linked) {
          errors.push(`Dana batch already linked to Theka ${linked.number}. Do not pay twice.`);
        }
      }
      if (errors.length) return current;
      const existing = input.id ? next.thekaEntries.find((entry) => entry.id === input.id) : undefined;
      if (existing?.approvalStatus === "paid" || existing?.payrollId) {
        errors.push("Theka already included in payroll cannot be edited.");
        return current;
      }
      if (existing?.approvalStatus === "cancelled") {
        errors.push("Cancelled Theka cannot be edited.");
        return current;
      }
      if (existing?.approvalStatus === "approved") {
        reverseThekaApproval(next, existing);
      }
      const stamp = nowIso();
      const earningAmount = thekaEarning(productionKg, ratePerKg);
      const entry: ThekaEntry = {
        id: existing?.id ?? newId("theka"),
        number:
          existing?.number ?? nextDocNumber("TK", yearFromDate(input.date), ++next.counters.theka),
        date: input.date,
        operatorId: operator.id,
        personId: operator.personId,
        hallId: operator.hallId,
        machineId: operator.machineId,
        productionKg,
        ratePerKg,
        earningAmount,
        danaBatchId: input.danaBatchId || undefined,
        notes: input.notes.trim(),
        approvalStatus: input.approvalStatus,
        payrollId: existing?.payrollId,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        approvedAt: input.approvalStatus === "approved" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, entry);
        saved = existing;
      } else {
        next.thekaEntries.unshift(entry);
        saved = entry;
      }
      if (entry.approvalStatus === "approved") applyThekaApproval(next, entry);
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save Theka."] };
    }
    return { ok: true as const, entry: saved };
  }, []);

  const cancelTheka = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const entry = next.thekaEntries.find((row) => row.id === id);
      if (!entry) {
        errors.push("Theka entry not found.");
        return current;
      }
      if (entry.payrollId) {
        errors.push("Cancel related payroll before cancelling this Theka.");
        return current;
      }
      if (entry.approvalStatus === "cancelled") return current;
      if (entry.approvalStatus === "approved" || entry.approvalStatus === "paid") {
        reverseThekaApproval(next, entry);
      }
      entry.approvalStatus = "cancelled";
      entry.updatedAt = nowIso();
      entry.approvedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const savePayroll = useCallback((input: SavePayrollInput) => {
    const lines = input.lines.map((line) => ({
      ...line,
      description: line.description.trim(),
      amount: roundMoney(line.amount),
    }));
    const totals = payrollTotals(lines, input.advanceAmount, input.deductionAmount, input.paidAmount);
    const errors: string[] = [];
    let saved: PayrollDocument | undefined;
    setState((current) => {
      const next = cloneState(current);
      errors.push(
        ...validatePayroll({
          personId: input.personId,
          periodType: input.periodType,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          lines,
          advanceAmount: totals.advanceAmount,
          deductionAmount: totals.deductionAmount,
          paidAmount: totals.paidAmount,
        }),
      );
      for (const line of lines) {
        if (!line.thekaEntryId) continue;
        const theka = next.thekaEntries.find((entry) => entry.id === line.thekaEntryId);
        if (!theka || theka.approvalStatus !== "approved") {
          errors.push("Only approved unpaid Theka lines can be included.");
          continue;
        }
        if (theka.personId !== input.personId) errors.push("Theka belongs to another worker.");
        if (theka.payrollId && theka.payrollId !== input.id) {
          errors.push(`Theka ${theka.number} is already on another payroll.`);
        }
      }
      if (errors.length) return current;
      const existing = input.id ? next.payrollDocuments.find((entry) => entry.id === input.id) : undefined;
      if (existing?.status === "cancelled") {
        errors.push("Cancelled payroll cannot be edited.");
        return current;
      }
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted payroll cannot return to draft.");
        return current;
      }
      if (existing?.status === "posted") reversePayrollPost(next, existing);
      const stamp = nowIso();
      const payroll: PayrollDocument = {
        id: existing?.id ?? newId("payroll"),
        number:
          existing?.number ??
          nextDocNumber("PR", yearFromDate(input.periodEnd), ++next.counters.payroll),
        personId: input.personId,
        periodType: input.periodType,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        lines,
        grossEarning: totals.grossEarning,
        advanceAmount: totals.advanceAmount,
        deductionAmount: totals.deductionAmount,
        netPayable: totals.netPayable,
        paidAmount: totals.paidAmount,
        outstandingAmount: totals.outstandingAmount,
        paymentMethod: input.paymentMethod,
        notes: input.notes.trim(),
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, payroll);
        saved = existing;
      } else {
        next.payrollDocuments.unshift(payroll);
        saved = payroll;
      }
      if (payroll.status === "posted") applyPayrollPost(next, payroll);
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save payroll."] };
    }
    return { ok: true as const, payroll: saved };
  }, []);

  const cancelPayroll = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const payroll = next.payrollDocuments.find((entry) => entry.id === id);
      if (!payroll) {
        errors.push("Payroll not found.");
        return current;
      }
      if (payroll.status === "cancelled") return current;
      if (payroll.status === "posted") reversePayrollPost(next, payroll);
      payroll.status = "cancelled";
      payroll.updatedAt = nowIso();
      payroll.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const saveExpense = useCallback((input: SaveExpenseInput) => {
    const amount = roundMoney(input.amount);
    const errors = validateExpense({
      date: input.date,
      categoryId: input.categoryId,
      hallId: input.hallId,
      amount,
    });
    let saved: ExpenseRecord | undefined;
    setState((current) => {
      const next = cloneState(current);
      if (!next.expenseCategories.some((entry) => entry.id === input.categoryId && entry.active)) {
        errors.push("Category is not configured.");
      }
      if (input.hallId !== "hall_general" && !next.halls.some((hall) => hall.id === input.hallId)) {
        errors.push("Hall allocation is invalid.");
      }
      if (errors.length) return current;
      const existing = input.id ? next.expenses.find((entry) => entry.id === input.id) : undefined;
      if (existing?.status === "cancelled") {
        errors.push("Cancelled expenses cannot be edited.");
        return current;
      }
      if (existing?.status === "posted" && input.status === "draft") {
        errors.push("Posted expenses cannot return to draft.");
        return current;
      }
      if (existing?.status === "posted") reverseExpensePost(next, existing);
      const stamp = nowIso();
      const expense: ExpenseRecord = {
        id: existing?.id ?? newId("expense"),
        number:
          existing?.number ?? nextDocNumber("EX", yearFromDate(input.date), ++next.counters.expense),
        date: input.date,
        categoryId: input.categoryId,
        hallId: input.hallId,
        amount,
        paymentMethod: input.paymentMethod,
        description: input.description.trim(),
        attachmentName: input.attachmentName.trim(),
        paymentStatus: input.paymentStatus,
        status: input.status,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        postedAt: input.status === "posted" ? stamp : undefined,
      };
      if (existing) {
        Object.assign(existing, expense);
        saved = existing;
      } else {
        next.expenses.unshift(expense);
        saved = expense;
      }
      if (expense.status === "posted") applyExpensePost(next, expense);
      return next;
    });
    if (errors.length || !saved) {
      return { ok: false as const, errors: errors.length ? errors : ["Could not save expense."] };
    }
    return { ok: true as const, expense: saved };
  }, []);

  const cancelExpense = useCallback((id: string) => {
    const errors: string[] = [];
    setState((current) => {
      const next = cloneState(current);
      const expense = next.expenses.find((entry) => entry.id === id);
      if (!expense) {
        errors.push("Expense not found.");
        return current;
      }
      if (expense.status === "cancelled") return current;
      if (expense.status === "posted") reverseExpensePost(next, expense);
      expense.status = "cancelled";
      expense.updatedAt = nowIso();
      expense.postedAt = undefined;
      return next;
    });
    if (errors.length) return { ok: false as const, errors };
    return { ok: true as const };
  }, []);

  const resetDemoData = useCallback(() => {
    setState(createInitialFactoryState());
  }, []);

  const value = useMemo<FactoryStoreValue>(
    () => ({
      ready,
      state,
      persistenceNote:
        "Saved in this browser only (local workspace). No server API is connected yet.",
      upsertPerson,
      saveReceipt,
      cancelReceipt,
      saveSorting,
      cancelSorting,
      saveDanaProduction,
      cancelDanaProduction,
      saveDanaPurchase,
      cancelDanaPurchase,
      saveBagProduction,
      cancelBagProduction,
      saveCustomerOrder,
      cancelCustomerOrder,
      saveSalesInvoice,
      cancelSalesInvoice,
      savePaymentDocument,
      cancelPaymentDocument,
      saveOperator,
      saveTheka,
      cancelTheka,
      savePayroll,
      cancelPayroll,
      saveExpense,
      cancelExpense,
      resetDemoData,
      personById: (id) => state.people.find((entry) => entry.id === id),
      receiptById: (id) => state.receipts.find((entry) => entry.id === id),
      sortingById: (id) => state.sortings.find((entry) => entry.id === id),
      lotById: (id) => state.lots.find((entry) => entry.id === id),
      danaBatchById: (id) => state.danaBatches.find((entry) => entry.id === id),
      danaPurchaseById: (id) => state.danaPurchases.find((entry) => entry.id === id),
      bagBatchById: (id) => state.bagBatches.find((entry) => entry.id === id),
      orderById: (id) => state.customerOrders.find((entry) => entry.id === id),
      invoiceById: (id) => state.salesInvoices.find((entry) => entry.id === id),
      paymentById: (id) => state.paymentDocuments.find((entry) => entry.id === id),
      operatorById: (id) => state.machineOperators.find((entry) => entry.id === id),
      thekaById: (id) => state.thekaEntries.find((entry) => entry.id === id),
      payrollById: (id) => state.payrollDocuments.find((entry) => entry.id === id),
      expenseById: (id) => state.expenses.find((entry) => entry.id === id),
      khataBalance: (personId) =>
        personKhataBalance(state.khata.filter((entry) => entry.personId === personId)),
      payableOf: (personId) =>
        payableBalance(state.khata.filter((entry) => entry.personId === personId)),
      receivableOf: (personId) =>
        receivableBalance(state.khata.filter((entry) => entry.personId === personId)),
    }),
    [
      ready,
      state,
      upsertPerson,
      saveReceipt,
      cancelReceipt,
      saveSorting,
      cancelSorting,
      saveDanaProduction,
      cancelDanaProduction,
      saveDanaPurchase,
      cancelDanaPurchase,
      saveBagProduction,
      cancelBagProduction,
      saveCustomerOrder,
      cancelCustomerOrder,
      saveSalesInvoice,
      cancelSalesInvoice,
      savePaymentDocument,
      cancelPaymentDocument,
      saveOperator,
      saveTheka,
      cancelTheka,
      savePayroll,
      cancelPayroll,
      saveExpense,
      cancelExpense,
      resetDemoData,
    ],
  );

  return <FactoryStoreContext.Provider value={value}>{children}</FactoryStoreContext.Provider>;
}

export function useFactoryStore() {
  const value = useContext(FactoryStoreContext);
  if (!value) throw new Error("useFactoryStore must be used within FactoryStoreProvider");
  return value;
}

export type {
  SaveReceiptInput,
  SaveSortingInput,
  SaveDanaProductionInput,
  SaveDanaPurchaseInput,
  SaveBagProductionInput,
  SaveCustomerOrderInput,
  SaveSalesInvoiceInput,
  SavePaymentDocumentInput,
  UpsertPersonInput,
  KhataEntry,
  StockMovement,
};
