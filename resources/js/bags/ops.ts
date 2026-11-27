import type { FactoryState } from "@/factory/state";
import type { BagProductionBatch, FinishedLot } from "./types";
import { bagProductName } from "./utils";
import { danaCategoryName } from "@/dana/utils";
import { newId, nowIso, roundKg } from "@/rawPlastic/utils";

function findOrCreateFinishedLot(lots: FinishedLot[], productId: string, at: string) {
  const existing = lots.find((lot) => lot.productId === productId);
  if (existing) return existing;
  const created: FinishedLot = {
    id: newId("flot"),
    productId,
    availableKg: 0,
    producedKg: 0,
    soldKg: 0,
    adjustedKg: 0,
    lastMovementAt: at,
  };
  lots.push(created);
  return created;
}

export function applyBagProductionPost(state: FactoryState, batch: BagProductionBatch) {
  const at = batch.postedAt ?? nowIso();

  for (const input of batch.inputs) {
    const lot = state.danaLots.find((entry) => entry.id === input.danaLotId);
    if (!lot) throw new Error("Dana lot missing for bag production.");
    lot.availableKg = roundKg(lot.availableKg - input.qtyKg);
    lot.lastMovementAt = at;
    state.danaMovements.push({
      id: newId("dmov"),
      lotId: lot.id,
      type: "bag_out",
      qtyKg: -input.qtyKg,
      at,
      referenceType: "bag_production",
      referenceId: batch.id,
      note: `${batch.number} consumed ${danaCategoryName(state.danaCategories, lot.categoryId)} / ${lot.color}`,
    });
  }

  const finished = findOrCreateFinishedLot(state.finishedLots, batch.productId, at);
  finished.availableKg = roundKg(finished.availableKg + batch.finishedKg);
  finished.producedKg = roundKg(finished.producedKg + batch.finishedKg);
  finished.lastMovementAt = at;
  state.finishedMovements.push({
    id: newId("fmov"),
    lotId: finished.id,
    type: "production_in",
    qtyKg: batch.finishedKg,
    at,
    referenceType: "bag_production",
    referenceId: batch.id,
    note: `${batch.number} → ${bagProductName(state.bagProducts, batch.productId)}`,
  });
  // Waste and unaccounted stay on the batch only — no finished-stock movement for waste.
}

export function reverseBagProductionPost(state: FactoryState, batch: BagProductionBatch) {
  const danaMoves = state.danaMovements.filter(
    (entry) => entry.referenceType === "bag_production" && entry.referenceId === batch.id,
  );
  for (const move of danaMoves) {
    const lot = state.danaLots.find((entry) => entry.id === move.lotId);
    if (!lot) continue;
    lot.availableKg = roundKg(lot.availableKg - move.qtyKg);
    lot.lastMovementAt = nowIso();
  }
  state.danaMovements = state.danaMovements.filter(
    (entry) => !(entry.referenceType === "bag_production" && entry.referenceId === batch.id),
  );

  const finishedMoves = state.finishedMovements.filter(
    (entry) => entry.referenceType === "bag_production" && entry.referenceId === batch.id,
  );
  for (const move of finishedMoves) {
    const lot = state.finishedLots.find((entry) => entry.id === move.lotId);
    if (!lot) continue;
    lot.availableKg = roundKg(lot.availableKg - move.qtyKg);
    if (move.type === "production_in") {
      lot.producedKg = roundKg(Math.max(lot.producedKg - move.qtyKg, 0));
    }
    lot.lastMovementAt = nowIso();
  }
  state.finishedMovements = state.finishedMovements.filter(
    (entry) => !(entry.referenceType === "bag_production" && entry.referenceId === batch.id),
  );
  state.finishedLots = state.finishedLots.filter(
    (lot) => lot.availableKg > 0.0005 || lot.producedKg > 0.0005 || lot.soldKg > 0.0005,
  );
}
