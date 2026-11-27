# Phase 07 — Shopping Bag Production & Finished Stock

## Goal

Implement production entry for shopping bag products, recording Dana consumption by type/color and finished output in KG.

## Product examples

Initial products:
- Suraj
- Light Start
- Abha
- Crystal

Products should be configurable, not hardcoded into the UI.

## Before coding

Inspect product, machine, hall, production, stock and waste models/APIs. Confirm whether production is recorded per batch, shift, machine, or another unit. Reuse existing backend contracts.

## Screen A — Bag Production list

Columns:
- Batch/reference.
- Date.
- Product.
- Hall.
- Machine.
- Operator.
- Total Dana consumed KG.
- Finished output KG.
- Waste KG.
- Status.
- Actions.

Filters:
- Date range.
- Product.
- Hall.
- Machine.
- Operator.
- Status.

## Screen B — New Bag Production entry

Header:
- Production date.
- Product.
- Hall.
- Machine.
- Operator.
- Shift if supported.
- Notes.

Dana consumption section:
- Allow multiple material lines.
- Dana category/type.
- Color.
- Source/lot if lot tracking exists.
- Available KG.
- Consumed KG.

Finished output:
- Finished product KG.
- Waste KG and category where applicable.
- Other outputs only if supported by actual factory workflow.

Summary:
- Total Dana consumed KG.
- Finished output KG.
- Recorded waste KG.
- Unaccounted difference.
- Optional yield/efficiency only when formula is defined.

Example only:
- Washing White: 70 KG.
- Washing Colorful: 20 KG.
- Self-Waste: 10 KG.
- Total consumption: 100 KG.
- Finished bags: 95 KG.
- Waste: 5 KG.

Do not assume all production batches have exactly this balance or that the difference always represents waste.

## Screen C — Production detail/history

Show:
- Batch header.
- Dana consumption breakdown.
- Finished output.
- Waste.
- Stock movements.
- Hall/machine/operator.
- Audit history.

## Screen D — Finished Goods Stock

Group by product and any supported variant:
- Product.
- Variant/type.
- Available KG.
- Produced KG.
- Sold KG.
- Adjusted KG.
- Last movement.

Provide stock movement history.

## Rules

- Consuming Dana reduces the correct Dana stock.
- Finished output increases finished goods stock.
- Waste is recorded once only.
- Prevent consumption beyond available stock.
- Preserve links to source Dana lots when lot tracking exists.
- Sales must reduce finished stock through the existing sales workflow.
- Do not hardcode product names into business logic.

## Acceptance criteria

- Multiple Dana inputs can be recorded in one batch.
- Product and hall/machine details are recorded.
- Finished KG and waste KG are distinct.
- Dana consumption and finished stock movements are traceable.
- Finished stock is filterable by product.
- No duplicate stock posting.
- Forms and history screens work on desktop/mobile.

## Deliverable

Update `IMPLEMENTATION-STATUS.md` and stop after Phase 07.
