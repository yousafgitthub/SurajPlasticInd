import type { FactoryState } from "@/factory/state";
import type { DanaLot, DanaProductionBatch, DanaPurchase } from "./types";
import { danaCategoryName, danaLotKey } from "./utils";
import { categoryName, newId, nowIso, roundKg, roundMoney } from "@/rawPlastic/utils";

function findOrCreateDanaLot(
  lots: DanaLot[],
  seed: Omit<DanaLot, "id" | "availableKg" | "lastMovementAt"> & {
    availableKg?: number;
    lastMovementAt?: string;
  },
  at: string,
) {
  const existing = lots.find((lot) => danaLotKey(lot) === danaLotKey(seed));
  if (existing) return existing;
  const created: DanaLot = {
    id: newId("dlot"),
    categoryId: seed.categoryId,
    color: seed.color,
    source: seed.source,
    sourceBatchId: seed.sourceBatchId,
    sourcePurchaseId: seed.sourcePurchaseId,
    personId: seed.personId,
    hallId: seed.hallId,
    availableKg: seed.availableKg ?? 0,
    avgRate: seed.avgRate,
    lastMovementAt: seed.lastMovementAt ?? at,
  };
  lots.push(created);
  return created;
}

export function applyDanaProductionPost(state: FactoryState, batch: DanaProductionBatch) {
  const at = batch.postedAt ?? nowIso();

  for (const input of batch.inputs) {
    const lot = state.lots.find((entry) => entry.id === input.rawLotId);
    if (!lot) throw new Error("Raw plastic lot missing for Dana production.");
    lot.availableKg = roundKg(lot.availableKg - input.qtyKg);
    lot.lastMovementAt = at;
    state.movements.push({
      id: newId("mov"),
      lotId: lot.id,
      type: "production_out",
      qtyKg: -input.qtyKg,
      at,
      referenceType: "dana_production",
      referenceId: batch.id,
      note: `${batch.number} consumed ${categoryName(state.categories, lot.categoryId)}`,
    });
  }

  for (const output of batch.outputs) {
    const lot = findOrCreateDanaLot(
      state.danaLots,
      {
        categoryId: output.categoryId,
        color: output.color,
        source: "manufactured",
        sourceBatchId: batch.id,
        hallId: batch.hallId,
        avgRate: 0,
      },
      at,
    );
    lot.availableKg = roundKg(lot.availableKg + output.qtyKg);
    lot.lastMovementAt = at;
    state.danaMovements.push({
      id: newId("dmov"),
      lotId: lot.id,
      type: "production_in",
      qtyKg: output.qtyKg,
      at,
      referenceType: "dana_production",
      referenceId: batch.id,
      note: `${batch.number} → ${danaCategoryName(state.danaCategories, output.categoryId)}`,
    });
  }
  // Scrap and unaccounted are recorded on the batch only — no Dana stock movement.
}

export function reverseDanaProductionPost(state: FactoryState, batch: DanaProductionBatch) {
  const rawMoves = state.movements.filter(
    (entry) => entry.referenceType === "dana_production" && entry.referenceId === batch.id,
  );
  for (const move of rawMoves) {
    const lot = state.lots.find((entry) => entry.id === move.lotId);
    if (!lot) continue;
    lot.availableKg = roundKg(lot.availableKg - move.qtyKg);
    lot.lastMovementAt = nowIso();
  }
  state.movements = state.movements.filter(
    (entry) => !(entry.referenceType === "dana_production" && entry.referenceId === batch.id),
  );

  const danaMoves = state.danaMovements.filter(
    (entry) => entry.referenceType === "dana_production" && entry.referenceId === batch.id,
  );
  for (const move of danaMoves) {
    const lot = state.danaLots.find((entry) => entry.id === move.lotId);
    if (!lot) continue;
    lot.availableKg = roundKg(lot.availableKg - move.qtyKg);
    lot.lastMovementAt = nowIso();
  }
  state.danaMovements = state.danaMovements.filter(
    (entry) => !(entry.referenceType === "dana_production" && entry.referenceId === batch.id),
  );
  state.danaLots = state.danaLots.filter((lot) => lot.availableKg > 0.0005);
}

export function applyDanaPurchasePost(state: FactoryState, purchase: DanaPurchase) {
  const at = purchase.postedAt ?? nowIso();
  for (const line of purchase.lines) {
    const lot = findOrCreateDanaLot(
      state.danaLots,
      {
        categoryId: line.categoryId,
        color: line.color,
        source: "purchased",
        sourcePurchaseId: purchase.id,
        personId: purchase.personId,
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
    state.danaMovements.push({
      id: newId("dmov"),
      lotId: lot.id,
      type: "purchase_in",
      qtyKg: line.qtyKg,
      at,
      referenceType: "dana_purchase",
      referenceId: purchase.id,
      note: `${purchase.number} purchased @ ${line.ratePerKg}/KG`,
    });
  }

  if (purchase.totalAmount > 0) {
    state.khata.push({
      id: newId("khata"),
      personId: purchase.personId,
      date: purchase.date,
      type: "payable",
      amount: purchase.totalAmount,
      referenceType: "dana_purchase",
      referenceId: purchase.id,
      note: `Payable for ${purchase.number}`,
      createdAt: at,
    });
  }
  if (purchase.paidAmount > 0) {
    state.khata.push({
      id: newId("khata"),
      personId: purchase.personId,
      date: purchase.date,
      type: "payment",
      amount: purchase.paidAmount,
      referenceType: "dana_purchase",
      referenceId: purchase.id,
      note: `Payment on ${purchase.number}`,
      createdAt: at,
    });
  }
}

export function reverseDanaPurchasePost(state: FactoryState, purchase: DanaPurchase) {
  state.khata = state.khata.filter(
    (entry) => !(entry.referenceType === "dana_purchase" && entry.referenceId === purchase.id),
  );
  const moves = state.danaMovements.filter(
    (entry) => entry.referenceType === "dana_purchase" && entry.referenceId === purchase.id,
  );
  for (const move of moves) {
    const lot = state.danaLots.find((entry) => entry.id === move.lotId);
    if (!lot) continue;
    lot.availableKg = roundKg(lot.availableKg - move.qtyKg);
    lot.lastMovementAt = nowIso();
  }
  state.danaMovements = state.danaMovements.filter(
    (entry) => !(entry.referenceType === "dana_purchase" && entry.referenceId === purchase.id),
  );
  state.danaLots = state.danaLots.filter((lot) => lot.availableKg > 0.0005);
}
