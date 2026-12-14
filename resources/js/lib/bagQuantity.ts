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
    if (kind === "dana") return "Select a Dana first to use Bags mode.";
    if (kind === "dana-category") return "Select a data type first to use Bags mode.";
    return "Select a product first to use Bags mode.";
  }
  if (kind === "dana" || kind === "dana-category") {
    return "Bags mode needs KG per bag on this Dana category in Administration → Packaging.";
  }
  return "Bags mode needs KG per bag on this finished bag product in Administration → Packaging.";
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
    return { text: `≈ ${shown} bags`, approximate: true };
  }
  return { text: `${nearest} bag${nearest === 1 ? "" : "s"}`, approximate: false };
}
