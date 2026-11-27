# Phase 05 — Dana Production, Dana Inventory & Dana Purchases

## Goal

Implement the Dana machine workflow and external Dana purchasing UI. Keep internally manufactured Dana distinct from purchased Dana.

## Business concepts

Dana machine output categories include:
- Washing Dana — White.
- Washing Dana — Colorful.
- Self-Waste Dana (no washing).
- Scrap/waste generated during processing.

Dana colors/types and machine configuration should be data-driven where supported.

## Before coding

Inspect existing production and inventory APIs/models. Confirm the current business rules for:
- Which raw plastic categories each machine accepts.
- Whether one batch can consume multiple input materials.
- Whether output can contain multiple Dana types/colors.
- How machine waste is recorded.
- Whether production records are draft/posted.
- Whether the backend posts stock movements automatically.

Do not guess these rules. Document questions and avoid duplicating stock postings.

## Screen A — Dana Production list

Columns:
- Batch/reference.
- Date.
- Hall.
- Machine.
- Operator.
- Input KG.
- Good Dana output KG.
- Scrap/waste KG.
- Status.
- Actions.

Filters:
- Date range.
- Hall.
- Machine.
- Operator.
- Dana output type/color.
- Status.

## Screen B — New Dana Production batch

Header:
- Production date.
- Hall.
- Machine.
- Operator.
- Shift, if supported.
- Notes.

Input materials:
- One or multiple raw plastic stock lines.
- Material type/color.
- Available KG.
- Consumed KG.

Output lines:
- Output category: Washing Dana, Self-Waste Dana, or another configured output category.
- Dana type/color.
- Produced KG.

Waste lines:
- Waste category.
- Quantity KG.
- Reusable/saleable/disposal classification only if the business has defined it.

Summary:
- Total input KG.
- Total good Dana KG.
- Total recorded waste KG.
- Difference/unaccounted KG.
- Efficiency only if the agreed formula is available.

Important:
- Do not automatically classify every difference as waste.
- Display unaccounted difference separately.
- Do not double-count scrap in total output.
- Validate available raw stock before posting.
- Use actual machine and hall configuration.
- Do not infer that Self-Waste Dana and scrap are the same thing.

## Screen C — Dana Production detail/history

Show:
- Batch header.
- Input material breakdown.
- Output breakdown.
- Waste breakdown.
- Operator/machine/hall.
- Stock movements created by the batch.
- Audit history and status.

## Screen D — Dana Inventory

Group/filter by:
- Dana category.
- Color.
- Source: Manufactured or Purchased.
- Hall/location if tracked.

Columns:
- Dana type.
- Color.
- Source.
- Available KG.
- Last movement.
- Actions/detail.

Movement history should identify:
- Production receipt.
- External purchase receipt.
- Bag production consumption.
- Transfer/adjustment/reversal.

## Screen E — External Dana Purchases

List:
- Purchase reference.
- Date.
- Supplier.
- Dana type/color.
- Quantity KG.
- Rate per KG.
- Total.
- Paid.
- Outstanding.
- Status.

Purchase form:
- Supplier.
- Date.
- Multiple Dana lines.
- Type/color.
- Quantity KG.
- Rate per KG.
- Line total.
- Discount/other charges only if supported.
- Paid amount/payment details.
- Notes.

Rules:
- Purchased Dana must remain distinguishable from manufactured Dana.
- Preserve historical purchase rates.
- Avoid duplicate supplier payable/payment creation.
- Do not let a purchase silently create a second stock movement if the backend already handles it.

## Acceptance criteria

- Dana batches record inputs, outputs and waste separately.
- Unaccounted difference is visible.
- Manufactured and purchased Dana can be distinguished.
- Dana stock movement history is traceable.
- External purchases update the correct supplier ledger through existing backend rules.
- Filters, details and forms work.
- No invented business formulas or API endpoints.

## Deliverable

Update `IMPLEMENTATION-STATUS.md`, record unresolved production rules/API contracts, and stop after Phase 05.
