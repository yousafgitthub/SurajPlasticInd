import { t } from "@/lib/labels";

/** UI helpers for Bags ↔ KG conversion. Transaction APIs stay KG-only. */

export type QtyMode = "kg" | "bags";

export function usableKgPerBag(value: number | null | undefined, isActive = true): number | null {
  if (!isActive) {
    return null;
  }
  if (value == null || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return Math.round(value * 1000) / 1000;
}

/** Hint when Bags mode cannot convert yet (missing selection or missing packaging weight). */
export function bagsModeBlockedHint(
  kind: "dana" | "bag" | "dana-category",
  hasSelection: boolean,
): string {
  if (!hasSelection) {
    if (kind === "dana") return t("bagsModeSelectDana");
    if (kind === "dana-category") return t("bagsModeSelectType");
    return t("bagsModeSelectProduct");
  }
  if (kind === "dana" || kind === "dana-category") {
    return t("bagsModeNeedDanaKg");
  }
  return t("bagsModeNeedBagKg");
}

export function bagsToKg(bagCount: number, kgPerBag: number): number {
  return Math.round(bagCount * kgPerBag * 1000) / 1000;
}

export type ApproxBagsLabel = {
  text: string;
  approximate: boolean;
};

/** Display-only conversion from stored KG using the current master config. */
export function approxBagsFromKg(qtyKg: number, kgPerBag: number | null | undefined): ApproxBagsLabel | null {
  const perBag = usableKgPerBag(kgPerBag);
  if (perBag == null || qtyKg <= 0) {
    return null;
  }
  const raw = qtyKg / perBag;
  const nearest = Math.round(raw);
  const remainder = Math.abs(qtyKg - nearest * perBag);
  const approximate = remainder > 0.0005;
  if (approximate) {
    const shown = Math.round(raw * 1000) / 1000;
    return { text: t("approxBags").replace("{n}", String(shown)), approximate: true };
  }
  return {
    text: (nearest === 1 ? t("bagCount") : t("bagCountPlural")).replace("{n}", String(nearest)),
    approximate: false,
  };
}
