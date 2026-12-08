import { roundKg } from "@/rawPlastic/utils";
import type { DateRange } from "@/components/ui/DateRangeFilter";
import { inDateRange } from "./filters";

export type DanaMysqlBatch = {
  id: number;
  date: string;
  number: string;
  hallName: string;
  machineName: string;
  operator: string;
  totalInputKg: number;
  totalGoodOutputKg: number;
  totalWasteKg: number;
  unaccountedKg: number;
  whiteKg: number;
  colorfulKg: number;
  selfWasteKg: number;
  href: string;
};

export type BagMysqlBatch = {
  id: number;
  date: string;
  number: string;
  productName: string;
  hallName: string;
  machineName: string;
  operator: string;
  totalDanaKg: number;
  finishedKg: number;
  wasteKg: number;
  differenceKg: number;
  unaccountedKg: number;
  danaKeys: { key: string; type: string; color: string; kg: number }[];
  href: string;
};

function groupRows<T extends { name: string }>(
  rows: Map<string, T & { inputKg?: number; goodKg?: number; scrapKg?: number; finishedKg?: number; wasteKg?: number; danaKg?: number }>,
) {
  return Array.from(rows.values());
}

export function aggregateDanaMysql(batches: DanaMysqlBatch[], range: DateRange) {
  const inRange = batches.filter((row) => inDateRange(row.date, range));
  const hallRows = new Map<string, { id: string; name: string; inputKg: number; goodKg: number; scrapKg: number }>();
  const machineRows = new Map<string, { id: string; name: string; inputKg: number; goodKg: number; scrapKg: number }>();
  const operatorRows = new Map<string, { id: string; name: string; inputKg: number; goodKg: number; scrapKg: number }>();

  const add = (
    map: Map<string, { id: string; name: string; inputKg: number; goodKg: number; scrapKg: number }>,
    id: string,
    name: string,
    batch: DanaMysqlBatch,
  ) => {
    const existing = map.get(id) ?? { id, name, inputKg: 0, goodKg: 0, scrapKg: 0 };
    existing.inputKg = roundKg(existing.inputKg + batch.totalInputKg);
    existing.goodKg = roundKg(existing.goodKg + batch.totalGoodOutputKg);
    existing.scrapKg = roundKg(existing.scrapKg + batch.totalWasteKg);
    map.set(id, existing);
  };

  for (const batch of inRange) {
    add(hallRows, batch.hallName, batch.hallName, batch);
    add(machineRows, batch.machineName, batch.machineName, batch);
    add(operatorRows, batch.operator, batch.operator, batch);
  }

  return {
    batches: inRange,
    totals: {
      inputKg: roundKg(inRange.reduce((sum, row) => sum + row.totalInputKg, 0)),
      goodKg: roundKg(inRange.reduce((sum, row) => sum + row.totalGoodOutputKg, 0)),
      scrapKg: roundKg(inRange.reduce((sum, row) => sum + row.totalWasteKg, 0)),
      unaccountedKg: roundKg(inRange.reduce((sum, row) => sum + row.unaccountedKg, 0)),
      whiteKg: roundKg(inRange.reduce((sum, row) => sum + row.whiteKg, 0)),
      colorfulKg: roundKg(inRange.reduce((sum, row) => sum + row.colorfulKg, 0)),
      selfWasteKg: roundKg(inRange.reduce((sum, row) => sum + row.selfWasteKg, 0)),
    },
    hallRows: groupRows(hallRows).sort((a, b) => (b.goodKg ?? 0) - (a.goodKg ?? 0)),
    machineRows: groupRows(machineRows).sort((a, b) => (b.goodKg ?? 0) - (a.goodKg ?? 0)),
    operatorRows: groupRows(operatorRows).sort((a, b) => (b.goodKg ?? 0) - (a.goodKg ?? 0)),
  };
}

export function aggregateBagMysql(batches: BagMysqlBatch[], range: DateRange) {
  const inRange = batches.filter((row) => inDateRange(row.date, range));
  const byProduct = new Map<string, { id: string; name: string; finishedKg: number; wasteKg: number; danaKg: number }>();
  const byHall = new Map<string, { id: string; name: string; finishedKg: number; wasteKg: number; danaKg: number }>();
  const byMachine = new Map<string, { id: string; name: string; finishedKg: number; wasteKg: number; danaKg: number }>();
  const danaUse = new Map<string, { key: string; type: string; color: string; kg: number }>();

  const add = (
    map: Map<string, { id: string; name: string; finishedKg: number; wasteKg: number; danaKg: number }>,
    id: string,
    name: string,
    batch: BagMysqlBatch,
  ) => {
    const existing = map.get(id) ?? { id, name, finishedKg: 0, wasteKg: 0, danaKg: 0 };
    existing.finishedKg = roundKg(existing.finishedKg + batch.finishedKg);
    existing.wasteKg = roundKg(existing.wasteKg + batch.wasteKg);
    existing.danaKg = roundKg(existing.danaKg + batch.totalDanaKg);
    map.set(id, existing);
  };

  for (const batch of inRange) {
    add(byProduct, batch.productName, batch.productName, batch);
    add(byHall, batch.hallName, batch.hallName, batch);
    add(byMachine, batch.machineName, batch.machineName, batch);
    for (const row of batch.danaKeys) {
      const existing = danaUse.get(row.key) ?? { ...row, kg: 0 };
      existing.kg = roundKg(existing.kg + row.kg);
      danaUse.set(row.key, existing);
    }
  }

  return {
    batches: inRange,
    totals: {
      finishedKg: roundKg(inRange.reduce((sum, row) => sum + row.finishedKg, 0)),
      wasteKg: roundKg(inRange.reduce((sum, row) => sum + row.wasteKg, 0)),
      danaKg: roundKg(inRange.reduce((sum, row) => sum + row.totalDanaKg, 0)),
      differenceKg: roundKg(inRange.reduce((sum, row) => sum + (row.differenceKg ?? row.finishedKg - row.totalDanaKg), 0)),
      unaccountedKg: roundKg(inRange.reduce((sum, row) => sum + row.unaccountedKg, 0)),
    },
    productRows: Array.from(byProduct.values()).sort((a, b) => b.finishedKg - a.finishedKg),
    hallRows: Array.from(byHall.values()).sort((a, b) => b.finishedKg - a.finishedKg),
    machineRows: Array.from(byMachine.values()).sort((a, b) => b.finishedKg - a.finishedKg),
    danaRows: Array.from(danaUse.values()).sort((a, b) => b.kg - a.kg),
  };
}
