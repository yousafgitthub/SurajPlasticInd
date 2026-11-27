import { createInitialFactoryState } from "@/factory/seed";

/** @deprecated Prefer createInitialFactoryState — kept for Phase 4 import paths. */
export function createInitialRawPlasticState() {
  return createInitialFactoryState();
}
