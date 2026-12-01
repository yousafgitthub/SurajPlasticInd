import type { FactoryState } from "@/factory/state";
import { expenseHallLabel } from "@/payroll/utils";
import { personKhataBalance } from "@/rawPlastic/utils";
import { payableBalance, receivableBalance } from "@/sales/utils";
import { roundKg, roundMoney } from "@/rawPlastic/utils";
import type { DateRange } from "@/components/ui/DateRangeFilter";
import { inDateRange } from "./filters";

function categoryName(state: FactoryState, id: string) {
  return state.categories.find((entry) => entry.id === id)?.name ?? id;
}

function danaCategoryName(state: FactoryState, id: string) {
  return state.danaCategories.find((entry) => entry.id === id)?.name ?? id;
}

function hallName(state: FactoryState, id: string) {
  return state.halls.find((entry) => entry.id === id)?.name ?? id;
}

function machineName(state: FactoryState, id: string) {
  return state.machines.find((entry) => entry.id === id)?.name ?? id;
}

function personName(state: FactoryState, id: string) {
  return state.people.find((entry) => entry.id === id)?.name ?? id;
}

function productName(state: FactoryState, id: string) {
  return state.bagProducts.find((entry) => entry.id === id)?.name ?? id;
}

export function rawPlasticReport(state: FactoryState, range: DateRange) {
  const receipts = state.receipts.filter(
    (row) => row.status === "posted" && inDateRange(row.date, range),
  );
  const sortings = state.sortings.filter(
    (row) => row.status === "posted" && inDateRange(row.date, range),
  );
  const totalReceivedKg = roundKg(receipts.reduce((sum, row) => sum + row.totalKg, 0));
  const totalReceivedAmount = roundMoney(receipts.reduce((sum, row) => sum + row.totalAmount, 0));
  const sortedStockKg = roundKg(
    state.lots.filter((lot) => lot.sortedState === "sorted").reduce((sum, lot) => sum + lot.availableKg, 0),
  );
  const unsortedStockKg = roundKg(
    state.lots.filter((lot) => lot.sortedState === "unsorted").reduce((sum, lot) => sum + lot.availableKg, 0),
  );

  const materialMap = new Map<string, { key: string; material: string; color: string; kg: number; amount: number }>();
  for (const receipt of receipts) {
    for (const line of receipt.lines) {
      const key = `${line.categoryId}|${line.color}`;
      const existing = materialMap.get(key) ?? {
        key,
        material: categoryName(state, line.categoryId),
        color: line.color,
        kg: 0,
        amount: 0,
      };
      existing.kg = roundKg(existing.kg + line.qtyKg);
      existing.amount = roundMoney(existing.amount + line.amount);
      materialMap.set(key, existing);
    }
  }

  const sortingRows = sortings.map((batch) => ({
    id: batch.id,
    number: batch.number,
    date: batch.date,
    inputKg: batch.inputKg,
    sortedKg: roundKg(batch.outputs.reduce((sum, line) => sum + line.qtyKg, 0)),
    remainderKg: batch.unsortedRemainderKg,
    yieldPct: batch.inputKg > 0 ? Math.round((batch.outputs.reduce((s, l) => s + l.qtyKg, 0) / batch.inputKg) * 100) : 0,
  }));

  return {
    receipts,
    totalReceivedKg,
    totalReceivedAmount,
    sortedStockKg,
    unsortedStockKg,
    materialRows: Array.from(materialMap.values()).sort((a, b) => b.kg - a.kg),
    sortingRows,
  };
}

export function supplierPlasticReport(state: FactoryState, range: DateRange) {
  const receipts = state.receipts.filter(
    (row) => row.status === "posted" && inDateRange(row.date, range),
  );
  const map = new Map<
    string,
    { personId: string; name: string; receiptCount: number; kg: number; amount: number; paid: number; outstanding: number }
  >();
  for (const receipt of receipts) {
    const existing = map.get(receipt.personId) ?? {
      personId: receipt.personId,
      name: personName(state, receipt.personId),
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
    map.set(receipt.personId, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.kg - a.kg);
}

export function danaProductionReport(state: FactoryState, range: DateRange) {
  const batches = state.danaBatches.filter(
    (row) => row.status === "posted" && inDateRange(row.date, range),
  );
  const totals = {
    inputKg: roundKg(batches.reduce((sum, row) => sum + row.totalInputKg, 0)),
    goodKg: roundKg(batches.reduce((sum, row) => sum + row.totalGoodOutputKg, 0)),
    scrapKg: roundKg(batches.reduce((sum, row) => sum + row.totalWasteKg, 0)),
    unaccountedKg: roundKg(batches.reduce((sum, row) => sum + row.unaccountedKg, 0)),
    whiteKg: 0,
    colorfulKg: 0,
    selfWasteKg: 0,
  };

  const byHall = new Map<string, { id: string; name: string; inputKg: number; goodKg: number; scrapKg: number }>();
  const byMachine = new Map<string, { id: string; name: string; inputKg: number; goodKg: number; scrapKg: number }>();
  const byOperator = new Map<string, { id: string; name: string; inputKg: number; goodKg: number; scrapKg: number }>();

  for (const batch of batches) {
    for (const output of batch.outputs) {
      const cat = state.danaCategories.find((entry) => entry.id === output.categoryId);
      if (cat?.kind === "self_waste") totals.selfWasteKg = roundKg(totals.selfWasteKg + output.qtyKg);
      else if (output.color.toLowerCase().includes("color")) totals.colorfulKg = roundKg(totals.colorfulKg + output.qtyKg);
      else totals.whiteKg = roundKg(totals.whiteKg + output.qtyKg);
    }

    const hall = byHall.get(batch.hallId) ?? {
      id: batch.hallId,
      name: hallName(state, batch.hallId),
      inputKg: 0,
      goodKg: 0,
      scrapKg: 0,
    };
    hall.inputKg = roundKg(hall.inputKg + batch.totalInputKg);
    hall.goodKg = roundKg(hall.goodKg + batch.totalGoodOutputKg);
    hall.scrapKg = roundKg(hall.scrapKg + batch.totalWasteKg);
    byHall.set(batch.hallId, hall);

    const machine = byMachine.get(batch.machineId) ?? {
      id: batch.machineId,
      name: machineName(state, batch.machineId),
      inputKg: 0,
      goodKg: 0,
      scrapKg: 0,
    };
    machine.inputKg = roundKg(machine.inputKg + batch.totalInputKg);
    machine.goodKg = roundKg(machine.goodKg + batch.totalGoodOutputKg);
    machine.scrapKg = roundKg(machine.scrapKg + batch.totalWasteKg);
    byMachine.set(batch.machineId, machine);

    const opKey = batch.operator || "unassigned";
    const operator = byOperator.get(opKey) ?? {
      id: opKey,
      name: batch.operator || "Unassigned",
      inputKg: 0,
      goodKg: 0,
      scrapKg: 0,
    };
    operator.inputKg = roundKg(operator.inputKg + batch.totalInputKg);
    operator.goodKg = roundKg(operator.goodKg + batch.totalGoodOutputKg);
    operator.scrapKg = roundKg(operator.scrapKg + batch.totalWasteKg);
    byOperator.set(opKey, operator);
  }

  return {
    batches,
    totals,
    hallRows: Array.from(byHall.values()).sort((a, b) => b.goodKg - a.goodKg),
    machineRows: Array.from(byMachine.values()).sort((a, b) => b.goodKg - a.goodKg),
    operatorRows: Array.from(byOperator.values()).sort((a, b) => b.goodKg - a.goodKg),
  };
}

export function danaStockReport(state: FactoryState) {
  const byType = new Map<
    string,
    { key: string; type: string; color: string; manufacturedKg: number; purchasedKg: number; availableKg: number }
  >();
  for (const lot of state.danaLots) {
    const key = `${lot.categoryId}|${lot.color}`;
    const existing = byType.get(key) ?? {
      key,
      type: danaCategoryName(state, lot.categoryId),
      color: lot.color,
      manufacturedKg: 0,
      purchasedKg: 0,
      availableKg: 0,
    };
    existing.availableKg = roundKg(existing.availableKg + lot.availableKg);
    if (lot.source === "manufactured") existing.manufacturedKg = roundKg(existing.manufacturedKg + lot.availableKg);
    else existing.purchasedKg = roundKg(existing.purchasedKg + lot.availableKg);
    byType.set(key, existing);
  }

  const movements = [...state.danaMovements].sort((a, b) => b.at.localeCompare(a.at));
  const bagConsumption = movements
    .filter((row) => row.type === "bag_out")
    .reduce((sum, row) => sum + Math.abs(row.qtyKg), 0);

  return {
    typeRows: Array.from(byType.values()).sort((a, b) => b.availableKg - a.availableKg),
    totalAvailable: roundKg(Array.from(byType.values()).reduce((sum, row) => sum + row.availableKg, 0)),
    manufacturedTotal: roundKg(Array.from(byType.values()).reduce((sum, row) => sum + row.manufacturedKg, 0)),
    purchasedTotal: roundKg(Array.from(byType.values()).reduce((sum, row) => sum + row.purchasedKg, 0)),
    bagConsumptionKg: roundKg(bagConsumption),
    movements: movements.slice(0, 200),
  };
}

/** Production scrap only — Phase 6 waste stock register is not implemented. */
export function wasteReport(state: FactoryState, range: DateRange) {
  const danaScrap: Array<{
    id: string;
    date: string;
    source: string;
    category: string;
    hall: string;
    machine: string;
    kg: number;
  }> = [];
  for (const batch of state.danaBatches) {
    if (batch.status !== "posted" || !inDateRange(batch.date, range)) continue;
    for (const waste of batch.wastes) {
      danaScrap.push({
        id: `${batch.id}-${waste.id}`,
        date: batch.date,
        source: `Dana ${batch.number}`,
        category: danaCategoryName(state, waste.categoryId),
        hall: hallName(state, batch.hallId),
        machine: machineName(state, batch.machineId),
        kg: waste.qtyKg,
      });
    }
  }

  const bagScrap = state.bagBatches
    .filter((batch) => batch.status === "posted" && batch.wasteKg > 0 && inDateRange(batch.date, range))
    .map((batch) => ({
      id: batch.id,
      date: batch.date,
      source: `Bag ${batch.number}`,
      category: "Bag production waste",
      hall: hallName(state, batch.hallId),
      machine: machineName(state, batch.machineId),
      kg: batch.wasteKg,
    }));

  const rows = [...danaScrap, ...bagScrap].sort((a, b) => b.date.localeCompare(a.date));
  return {
    rows,
    totalKg: roundKg(rows.reduce((sum, row) => sum + row.kg, 0)),
    danaKg: roundKg(danaScrap.reduce((sum, row) => sum + row.kg, 0)),
    bagKg: roundKg(bagScrap.reduce((sum, row) => sum + row.kg, 0)),
    note: "Shows scrap recorded on production batches only. Reused / sold / disposed waste stock (Phase 6) is not available.",
  };
}

export function bagProductionReport(state: FactoryState, range: DateRange) {
  const batches = state.bagBatches.filter(
    (row) => row.status === "posted" && inDateRange(row.date, range),
  );
  const byProduct = new Map<string, { id: string; name: string; finishedKg: number; wasteKg: number; danaKg: number }>();
  const byHall = new Map<string, { id: string; name: string; finishedKg: number; wasteKg: number; danaKg: number }>();
  const byMachine = new Map<string, { id: string; name: string; finishedKg: number; wasteKg: number; danaKg: number }>();
  const danaUse = new Map<string, { key: string; type: string; color: string; kg: number }>();

  for (const batch of batches) {
    const product = byProduct.get(batch.productId) ?? {
      id: batch.productId,
      name: productName(state, batch.productId),
      finishedKg: 0,
      wasteKg: 0,
      danaKg: 0,
    };
    product.finishedKg = roundKg(product.finishedKg + batch.finishedKg);
    product.wasteKg = roundKg(product.wasteKg + batch.wasteKg);
    product.danaKg = roundKg(product.danaKg + batch.totalDanaKg);
    byProduct.set(batch.productId, product);

    const hall = byHall.get(batch.hallId) ?? {
      id: batch.hallId,
      name: hallName(state, batch.hallId),
      finishedKg: 0,
      wasteKg: 0,
      danaKg: 0,
    };
    hall.finishedKg = roundKg(hall.finishedKg + batch.finishedKg);
    hall.wasteKg = roundKg(hall.wasteKg + batch.wasteKg);
    hall.danaKg = roundKg(hall.danaKg + batch.totalDanaKg);
    byHall.set(batch.hallId, hall);

    const machine = byMachine.get(batch.machineId) ?? {
      id: batch.machineId,
      name: machineName(state, batch.machineId),
      finishedKg: 0,
      wasteKg: 0,
      danaKg: 0,
    };
    machine.finishedKg = roundKg(machine.finishedKg + batch.finishedKg);
    machine.wasteKg = roundKg(machine.wasteKg + batch.wasteKg);
    machine.danaKg = roundKg(machine.danaKg + batch.totalDanaKg);
    byMachine.set(batch.machineId, machine);

    for (const input of batch.inputs) {
      const lot = state.danaLots.find((entry) => entry.id === input.danaLotId);
      const type = lot ? danaCategoryName(state, lot.categoryId) : "Unknown Dana";
      const color = lot?.color ?? "—";
      const key = `${lot?.categoryId ?? "unknown"}|${color}`;
      const existing = danaUse.get(key) ?? { key, type, color, kg: 0 };
      existing.kg = roundKg(existing.kg + input.qtyKg);
      danaUse.set(key, existing);
    }
  }

  return {
    batches,
    totals: {
      finishedKg: roundKg(batches.reduce((sum, row) => sum + row.finishedKg, 0)),
      wasteKg: roundKg(batches.reduce((sum, row) => sum + row.wasteKg, 0)),
      danaKg: roundKg(batches.reduce((sum, row) => sum + row.totalDanaKg, 0)),
      unaccountedKg: roundKg(batches.reduce((sum, row) => sum + row.unaccountedKg, 0)),
    },
    productRows: Array.from(byProduct.values()).sort((a, b) => b.finishedKg - a.finishedKg),
    hallRows: Array.from(byHall.values()).sort((a, b) => b.finishedKg - a.finishedKg),
    machineRows: Array.from(byMachine.values()).sort((a, b) => b.finishedKg - a.finishedKg),
    danaRows: Array.from(danaUse.values()).sort((a, b) => b.kg - a.kg),
  };
}

export function finishedStockReport(state: FactoryState) {
  const rows = state.finishedLots.map((lot) => {
    const produced = roundKg(
      state.finishedMovements
        .filter((m) => m.lotId === lot.id && m.type === "production_in")
        .reduce((sum, m) => sum + m.qtyKg, 0),
    );
    const sold = roundKg(
      state.finishedMovements
        .filter((m) => m.lotId === lot.id && m.type === "sale_out")
        .reduce((sum, m) => sum + Math.abs(m.qtyKg), 0),
    );
    const adjusted = roundKg(
      state.finishedMovements
        .filter((m) => m.lotId === lot.id && m.type === "adjustment")
        .reduce((sum, m) => sum + m.qtyKg, 0),
    );
    return {
      id: lot.id,
      product: productName(state, lot.productId),
      availableKg: lot.availableKg,
      producedKg: lot.producedKg || produced,
      soldKg: lot.soldKg || sold,
      adjustedKg: lot.adjustedKg || adjusted,
      closingKg: lot.availableKg,
    };
  });
  return {
    rows: rows.sort((a, b) => b.availableKg - a.availableKg),
    totalAvailable: roundKg(rows.reduce((sum, row) => sum + row.availableKg, 0)),
    totalProduced: roundKg(rows.reduce((sum, row) => sum + row.producedKg, 0)),
    totalSold: roundKg(rows.reduce((sum, row) => sum + row.soldKg, 0)),
  };
}

export function khataReport(state: FactoryState, range: DateRange) {
  const entries = state.khata.filter((row) => inDateRange(row.date, range));
  const people = state.people.map((person) => {
    const ledger = state.khata.filter((row) => row.personId === person.id);
    const ranged = entries.filter((row) => row.personId === person.id);
    return {
      id: person.id,
      name: person.name,
      roles: person.roles.join(", "),
      payable: payableBalance(ledger),
      receivable: receivableBalance(ledger),
      balance: personKhataBalance(ledger),
      periodEntries: ranged.length,
      periodPayable: roundMoney(
        ranged.filter((e) => e.type === "payable").reduce((s, e) => s + e.amount, 0),
      ),
      periodReceivable: roundMoney(
        ranged.filter((e) => e.type === "receivable").reduce((s, e) => s + e.amount, 0),
      ),
      periodPayments: roundMoney(
        ranged.filter((e) => e.type === "payment").reduce((s, e) => s + e.amount, 0),
      ),
      periodReceipts: roundMoney(
        ranged.filter((e) => e.type === "receipt").reduce((s, e) => s + e.amount, 0),
      ),
    };
  });
  return people
    .filter((row) => row.periodEntries > 0 || row.payable !== 0 || row.receivable !== 0)
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
}

export function payrollReport(state: FactoryState, range: DateRange) {
  const theka = state.thekaEntries.filter(
    (row) =>
      row.approvalStatus !== "cancelled" &&
      row.approvalStatus !== "rejected" &&
      inDateRange(row.date, range),
  );
  const payrolls = state.payrollDocuments.filter(
    (row) => row.status !== "cancelled" && inDateRange(row.periodStart, range),
  );
  return {
    theka,
    payrolls,
    thekaEarning: roundMoney(theka.reduce((sum, row) => sum + row.earningAmount, 0)),
    approvedOpen: roundMoney(
      theka
        .filter((row) => row.approvalStatus === "approved" && !row.payrollId)
        .reduce((sum, row) => sum + row.earningAmount, 0),
    ),
    payrollGross: roundMoney(payrolls.filter((p) => p.status === "posted").reduce((s, p) => s + p.grossEarning, 0)),
    payrollPaid: roundMoney(payrolls.filter((p) => p.status === "posted").reduce((s, p) => s + p.paidAmount, 0)),
    payrollOutstanding: roundMoney(
      payrolls.filter((p) => p.status === "posted").reduce((s, p) => s + p.outstandingAmount, 0),
    ),
    advances: roundMoney(payrolls.filter((p) => p.status === "posted").reduce((s, p) => s + p.advanceAmount, 0)),
  };
}

export function expenseReport(state: FactoryState, range: DateRange) {
  const expenses = state.expenses.filter(
    (row) => row.status === "posted" && inDateRange(row.date, range),
  );
  const byCategory = new Map<string, { id: string; name: string; amount: number; count: number }>();
  const byHall = new Map<string, { id: string; name: string; amount: number; count: number }>();
  for (const expense of expenses) {
    const catName = state.expenseCategories.find((c) => c.id === expense.categoryId)?.name ?? expense.categoryId;
    const cat = byCategory.get(expense.categoryId) ?? { id: expense.categoryId, name: catName, amount: 0, count: 0 };
    cat.amount = roundMoney(cat.amount + expense.amount);
    cat.count += 1;
    byCategory.set(expense.categoryId, cat);

    const hallLabel = expenseHallLabel(expense.hallId, state.halls);
    const hall = byHall.get(expense.hallId) ?? { id: expense.hallId, name: hallLabel, amount: 0, count: 0 };
    hall.amount = roundMoney(hall.amount + expense.amount);
    hall.count += 1;
    byHall.set(expense.hallId, hall);
  }
  return {
    expenses,
    total: roundMoney(expenses.reduce((sum, row) => sum + row.amount, 0)),
    categoryRows: Array.from(byCategory.values()).sort((a, b) => b.amount - a.amount),
    hallRows: Array.from(byHall.values()).sort((a, b) => b.amount - a.amount),
  };
}

export function danaPurchaseReport(state: FactoryState, range: DateRange) {
  const purchases = state.danaPurchases.filter(
    (row) => row.status === "posted" && inDateRange(row.date, range),
  );
  return {
    purchases,
    totalKg: roundKg(purchases.reduce((sum, row) => sum + row.totalKg, 0)),
    totalAmount: roundMoney(purchases.reduce((sum, row) => sum + row.totalAmount, 0)),
    totalOutstanding: roundMoney(purchases.reduce((sum, row) => sum + row.outstandingAmount, 0)),
  };
}

export function salesReport(state: FactoryState, range: DateRange) {
  const invoices = state.salesInvoices.filter(
    (row) => row.status === "posted" && inDateRange(row.date, range),
  );
  return {
    invoices,
    totalKg: roundKg(invoices.reduce((sum, row) => sum + row.totalKg, 0)),
    totalAmount: roundMoney(invoices.reduce((sum, row) => sum + row.totalAmount, 0)),
    totalReceived: roundMoney(invoices.reduce((sum, row) => sum + row.receivedAmount, 0)),
    totalOutstanding: roundMoney(invoices.reduce((sum, row) => sum + row.outstandingAmount, 0)),
  };
}

/** Combined Dana + finished bag stock snapshot for operational stock reporting. */
export function stockReport(state: FactoryState) {
  const finished = finishedStockReport(state);
  const dana = danaStockReport(state);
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
    finished,
    dana,
    totalFinishedKg: finished.totalAvailable,
    totalDanaKg: dana.totalAvailable,
  };
}

export function financialOverview(state: FactoryState, range: DateRange) {
  const khata = khataReport(state, range);
  const expenses = expenseReport(state, range);
  const payroll = payrollReport(state, range);
  const sales = state.salesInvoices.filter((row) => row.status === "posted" && inDateRange(row.date, range));
  const plasticPurchases = state.receipts.filter((row) => row.status === "posted" && inDateRange(row.date, range));
  const danaPurchases = state.danaPurchases.filter((row) => row.status === "posted" && inDateRange(row.date, range));
  const payments = state.paymentDocuments.filter((row) => row.status === "posted" && inDateRange(row.date, range));

  const supplierPayables = roundMoney(khata.reduce((sum, row) => sum + Math.max(row.payable, 0), 0));
  const customerReceivables = roundMoney(khata.reduce((sum, row) => sum + Math.max(row.receivable, 0), 0));
  const salesTotal = roundMoney(sales.reduce((sum, row) => sum + row.totalAmount, 0));
  const purchaseTotal = roundMoney(
    plasticPurchases.reduce((sum, row) => sum + row.totalAmount, 0) +
      danaPurchases.reduce((sum, row) => sum + row.totalAmount, 0),
  );
  const paymentTotal = roundMoney(payments.reduce((sum, row) => sum + row.amount, 0));

  return {
    supplierPayables,
    customerReceivables,
    salesTotal,
    purchaseTotal,
    expenseTotal: expenses.total,
    payrollPaid: payroll.payrollPaid,
    payrollOutstanding: payroll.payrollOutstanding,
    paymentTotal,
    salesCount: sales.length,
    purchaseCount: plasticPurchases.length + danaPurchases.length,
    note: "Totals are operational money and material figures from posted documents. This is not a profit report — full costing is not defined.",
  };
}
