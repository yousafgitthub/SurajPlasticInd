import type { DateRange } from "@/components/ui/DateRangeFilter";
import { inDateRange } from "./filters";
import { roundKg, roundMoney } from "@/rawPlastic/utils";

export type MysqlReceipt = {
  id: number;
  date: string;
  number: string;
  personName: string;
  totalKg: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  lines: { key: number; material: string; color: string; kg: number; amount: number }[];
};

export type MysqlSorting = {
  id: number;
  date: string;
  number: string;
  inputKg: number;
  sortedKg: number;
  remainderKg: number;
  yieldPct: number;
};

export type MysqlDanaTypeRow = {
  key: string;
  type: string;
  color: string;
  manufacturedKg: number;
  purchasedKg: number;
  availableKg: number;
};

export type MysqlMovement = { id: number; at: string; type: string; qtyKg: number; note: string };

export type MysqlWasteRow = {
  id: string;
  date: string;
  source: string;
  category: string;
  hall: string;
  machine: string;
  kg: number;
};

export type MysqlFinishedRow = {
  id: number;
  product: string;
  availableKg: number;
  producedKg: number;
  soldKg: number;
  adjustedKg: number;
  closingKg: number;
};

export type MysqlKhataPerson = {
  id: number;
  name: string;
  roles: string;
  payable: number;
  receivable: number;
  balance: number;
  entries: { date: string; type: string; amount: number }[];
};

export type MysqlPayrollRow = {
  id: number;
  date: string;
  number: string;
  personName: string;
  amount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: string;
};

export type MysqlExpenseRow = {
  id: number;
  date: string;
  number: string;
  categoryName: string;
  personName?: string | null;
  hallName: string;
  amount: number;
  paidAmount?: number;
  remainingAmount?: number;
  paymentStatus?: string;
  paymentMethod: string;
  description: string;
};

export type MysqlPurchaseRow = {
  id: number;
  date: string;
  number: string;
  personName: string;
  totalKg: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
};

export type MysqlInvoiceRow = {
  id: number;
  date: string;
  number: string;
  personName: string;
  totalKg: number;
  totalAmount: number;
  receivedAmount: number;
  outstandingAmount: number;
  paymentStatus: string;
};

export function aggregateRawPlastic(
  report: { receipts: MysqlReceipt[]; sortings: MysqlSorting[]; sortedStockKg: number; unsortedStockKg: number },
  range: DateRange,
) {
  const receipts = report.receipts.filter((row) => inDateRange(row.date, range));
  const sortings = report.sortings.filter((row) => inDateRange(row.date, range));
  const materialMap = new Map<string, { key: string; material: string; color: string; kg: number; amount: number }>();
  for (const receipt of receipts) {
    for (const line of receipt.lines) {
      const key = `${line.material}|${line.color}`;
      const existing = materialMap.get(key) ?? { key, material: line.material, color: line.color, kg: 0, amount: 0 };
      existing.kg = roundKg(existing.kg + line.kg);
      existing.amount = roundMoney(existing.amount + line.amount);
      materialMap.set(key, existing);
    }
  }
  return {
    receipts,
    sortings,
    materialRows: Array.from(materialMap.values()).sort((a, b) => b.kg - a.kg),
    totalReceivedKg: roundKg(receipts.reduce((sum, row) => sum + row.totalKg, 0)),
    totalReceivedAmount: roundMoney(receipts.reduce((sum, row) => sum + row.totalAmount, 0)),
    sortedStockKg: report.sortedStockKg,
    unsortedStockKg: report.unsortedStockKg,
  };
}

export function aggregateSuppliers(receipts: MysqlReceipt[], range: DateRange) {
  const map = new Map<
    string,
    { personId: string; name: string; receiptCount: number; kg: number; amount: number; paid: number; outstanding: number }
  >();
  for (const receipt of receipts.filter((row) => inDateRange(row.date, range))) {
    const key = receipt.personName;
    const existing = map.get(key) ?? {
      personId: key,
      name: receipt.personName,
      receiptCount: 0,
      kg: 0,
      amount: 0,
      paid: 0,
      outstanding: 0,
    };
    existing.receiptCount += 1;
    existing.kg = roundKg(existing.kg + receipt.totalKg);
    existing.amount = roundMoney(existing.amount + receipt.totalAmount);
    existing.paid = roundMoney(existing.paid + receipt.paidAmount);
    existing.outstanding = roundMoney(existing.outstanding + receipt.outstandingAmount);
    map.set(key, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.kg - a.kg);
}

export function aggregateDanaStock(report: {
  typeRows: MysqlDanaTypeRow[];
  movements: MysqlMovement[];
  bagConsumptionKg: number;
}) {
  return {
    typeRows: [...report.typeRows].sort((a, b) => b.availableKg - a.availableKg),
    totalAvailable: roundKg(report.typeRows.reduce((sum, row) => sum + row.availableKg, 0)),
    manufacturedTotal: roundKg(report.typeRows.reduce((sum, row) => sum + row.manufacturedKg, 0)),
    purchasedTotal: roundKg(report.typeRows.reduce((sum, row) => sum + row.purchasedKg, 0)),
    bagConsumptionKg: report.bagConsumptionKg,
    movements: report.movements,
  };
}

export function aggregateWaste(rows: MysqlWasteRow[], range: DateRange) {
  const filtered = rows.filter((row) => inDateRange(row.date, range)).sort((a, b) => b.date.localeCompare(a.date));
  return {
    rows: filtered,
    totalKg: roundKg(filtered.reduce((sum, row) => sum + row.kg, 0)),
    danaKg: roundKg(filtered.filter((row) => row.source.startsWith("Dana")).reduce((sum, row) => sum + row.kg, 0)),
    bagKg: roundKg(filtered.filter((row) => row.source.startsWith("Bag")).reduce((sum, row) => sum + row.kg, 0)),
  };
}

export function aggregateFinished(rows: MysqlFinishedRow[]) {
  return {
    rows: [...rows].sort((a, b) => b.availableKg - a.availableKg),
    totalAvailable: roundKg(rows.reduce((sum, row) => sum + row.availableKg, 0)),
    totalProduced: roundKg(rows.reduce((sum, row) => sum + row.producedKg, 0)),
    totalSold: roundKg(rows.reduce((sum, row) => sum + row.soldKg, 0)),
  };
}

export function aggregateKhata(people: MysqlKhataPerson[], range: DateRange) {
  return people
    .map((person) => {
      const ranged = person.entries.filter((entry) => inDateRange(entry.date, range));
      return {
        ...person,
        periodEntries: ranged.length,
        periodPayable: roundMoney(ranged.filter((entry) => entry.type === "payable").reduce((sum, entry) => sum + entry.amount, 0)),
        periodReceivable: roundMoney(
          ranged.filter((entry) => entry.type === "receivable").reduce((sum, entry) => sum + entry.amount, 0),
        ),
        periodPayments: roundMoney(ranged.filter((entry) => entry.type === "payment").reduce((sum, entry) => sum + entry.amount, 0)),
        periodReceipts: roundMoney(ranged.filter((entry) => entry.type === "receipt").reduce((sum, entry) => sum + entry.amount, 0)),
      };
    })
    .filter((row) => row.periodEntries > 0 || row.payable !== 0 || row.receivable !== 0)
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
}

export function aggregatePayroll(payrolls: MysqlPayrollRow[], range: DateRange) {
  const rows = payrolls.filter((row) => inDateRange(row.date, range));
  const posted = rows.filter((row) => row.status === "posted");
  return {
    payrolls: rows,
    payrollPaid: roundMoney(posted.reduce((sum, row) => sum + row.paidAmount, 0)),
    payrollOutstanding: roundMoney(posted.reduce((sum, row) => sum + row.outstandingAmount, 0)),
    payrollGross: roundMoney(posted.reduce((sum, row) => sum + row.amount, 0)),
  };
}

export function aggregateExpenses(expenses: MysqlExpenseRow[], range: DateRange) {
  const rows = expenses.filter((row) => inDateRange(row.date, range));
  const byCategory = new Map<string, { id: string; name: string; amount: number; count: number }>();
  const byHall = new Map<string, { id: string; name: string; amount: number; count: number }>();
  for (const expense of rows) {
    const cat = byCategory.get(expense.categoryName) ?? {
      id: expense.categoryName,
      name: expense.categoryName,
      amount: 0,
      count: 0,
    };
    cat.amount = roundMoney(cat.amount + expense.amount);
    cat.count += 1;
    byCategory.set(expense.categoryName, cat);

    const hall = byHall.get(expense.hallName) ?? { id: expense.hallName, name: expense.hallName, amount: 0, count: 0 };
    hall.amount = roundMoney(hall.amount + expense.amount);
    hall.count += 1;
    byHall.set(expense.hallName, hall);
  }
  const total = roundMoney(rows.reduce((sum, row) => sum + row.amount, 0));
  const paid = roundMoney(rows.reduce((sum, row) => sum + (row.paidAmount ?? 0), 0));
  return {
    expenses: rows,
    total,
    paid,
    remaining: roundMoney(Math.max(total - paid, 0)),
    categoryRows: Array.from(byCategory.values()).sort((a, b) => b.amount - a.amount),
    hallRows: Array.from(byHall.values()).sort((a, b) => b.amount - a.amount),
  };
}

export function aggregatePurchases(purchases: MysqlPurchaseRow[], range: DateRange) {
  const rows = purchases.filter((row) => inDateRange(row.date, range));
  return {
    purchases: rows,
    totalKg: roundKg(rows.reduce((sum, row) => sum + row.totalKg, 0)),
    totalAmount: roundMoney(rows.reduce((sum, row) => sum + row.totalAmount, 0)),
    totalOutstanding: roundMoney(rows.reduce((sum, row) => sum + row.outstandingAmount, 0)),
  };
}

export function aggregateSales(invoices: MysqlInvoiceRow[], range: DateRange) {
  const rows = invoices.filter((row) => inDateRange(row.date, range));
  return {
    invoices: rows,
    totalKg: roundKg(rows.reduce((sum, row) => sum + row.totalKg, 0)),
    totalAmount: roundMoney(rows.reduce((sum, row) => sum + row.totalAmount, 0)),
    totalReceived: roundMoney(rows.reduce((sum, row) => sum + row.receivedAmount, 0)),
    totalOutstanding: roundMoney(rows.reduce((sum, row) => sum + row.outstandingAmount, 0)),
  };
}

export function aggregateFinancial(report: {
  receipts: MysqlReceipt[];
  purchases: MysqlPurchaseRow[];
  invoices: MysqlInvoiceRow[];
  expenses: MysqlExpenseRow[];
  payrolls: MysqlPayrollRow[];
  payments: { id: number; date: string; amount: number }[];
  people: MysqlKhataPerson[];
  note: string;
}, range: DateRange) {
  const khata = aggregateKhata(report.people, range);
  const expenses = aggregateExpenses(report.expenses, range);
  const payroll = aggregatePayroll(report.payrolls, range);
  const sales = aggregateSales(report.invoices, range);
  const plastic = report.receipts.filter((row) => inDateRange(row.date, range));
  const dana = report.purchases.filter((row) => inDateRange(row.date, range));
  const payments = report.payments.filter((row) => inDateRange(row.date, range));

  return {
    supplierPayables: roundMoney(khata.reduce((sum, row) => sum + Math.max(row.payable, 0), 0)),
    customerReceivables: roundMoney(khata.reduce((sum, row) => sum + Math.max(row.receivable, 0), 0)),
    salesTotal: sales.totalAmount,
    purchaseTotal: roundMoney(
      plastic.reduce((sum, row) => sum + row.totalAmount, 0) + dana.reduce((sum, row) => sum + row.totalAmount, 0),
    ),
    expenseTotal: expenses.total,
    payrollPaid: payroll.payrollPaid,
    payrollOutstanding: payroll.payrollOutstanding,
    paymentTotal: roundMoney(payments.reduce((sum, row) => sum + row.amount, 0)),
    salesCount: sales.invoices.length,
    purchaseCount: plastic.length + dana.length,
    invoices: sales.invoices,
    note: report.note,
  };
}

export function aggregateStock(report: {
  dana: { typeRows: MysqlDanaTypeRow[]; movements: MysqlMovement[]; bagConsumptionKg: number };
  finished: { rows: MysqlFinishedRow[] };
}) {
  const finished = aggregateFinished(report.finished.rows);
  const dana = aggregateDanaStock(report.dana);
  const rows = [
    ...finished.rows.map((row) => ({
      id: `fin-${row.id}`,
      section: "Finished bags",
      name: row.product,
      availableKg: row.closingKg,
    })),
    ...dana.typeRows.map((row) => ({
      id: `dana-${row.key}`,
      section: "Dana",
      name: `${row.type} · ${row.color}`,
      availableKg: row.availableKg,
    })),
  ];
  return {
    rows,
    totalFinishedKg: finished.totalAvailable,
    totalDanaKg: dana.totalAvailable,
  };
}
