# Dana Sales on Customer Orders & Sales Invoices

## Audit summary (current state)

- Orders/invoices are **finished-bag only**. Lines key on required `product_id` → `mis_bag_products`.
- Posting: `SalesInvoicePostingService::post` deducts one **finished** `StockLot` per product (`sale_out` / `reference_type=sale`).
- Cancel: `undoStock` reverses all `sale` movements for the invoice id (already multi-lot safe).
- Dana stock lives on the same `mis_stock_lots` table (`stock_kind=dana`, `dana_source` purchased|manufactured).
- FIFO by category+color (ascending lot `id`) already exists for bag production (`BagProductionService::allocateGroupedInputs`).
- Public options API: `BagProductionService::danaLotOptions()` (grouped available KG).
- Khata/payments use invoice header totals — product mix does not need separate ledgers.
- Historical invoices must keep working as bag lines.

## Goals

- One invoice (and order) may mix **Finished Bags** and **Dana** lines.
- Dana posts deduct real Dana lots via FIFO; bags keep existing finished-lot deduction.
- No parallel sales module; no supplier payable for Dana sales; no double Khata/stock posts.

## Schema (additive)

On `mis_sales_invoice_lines` and `mis_sales_customer_order_lines`:

| Column | Change |
|--------|--------|
| `line_type` | `string(16)` default `'bag'` (`bag` \| `dana`) |
| `product_id` | **nullable** (bag lines only) |
| `dana_category_id` | nullable FK → `mis_dana_categories` |
| `color` | nullable string (Dana variant) |

Existing rows default to `bag`. No data rewrite.

## Backend plan

1. **Normalize/validate** lines by `line_type`: bag requires `product_id`; dana requires `dana_category_id` + `color`; shared `qty_kg` / `rate_per_kg` / server `amount`.
2. **Draft** stores lines only — no stock/Khata.
3. **Post** (`SalesInvoicePostingService`):
   - Bag lines: existing finished-lot path.
   - Dana lines: FIFO across `stock_kind=dana` lots for category+color (purchased + manufactured), `lockForUpdate`, reject insufficient stock, write `sale_out` / `reference_type=sale` / `reference_id=invoice.id`, bump `sold_kg`.
4. **Cancel**: reuse `undoStock` (same sale reference).
5. **Order progress**: match order lines by `order_line_id`, and by product or dana identity when attaching.
6. **Availability**: reuse `danaLotOptions()` for UI; recheck on post.
7. **Listing filter** (optional): `product_type=all|bag|dana` via line `line_type`.
8. **Receipt/print**: show product type + bag name or Dana category/color.
9. **Reports**: invoice money totals already include all lines; avoid counting Dana KG as finished-bag sold. Where practical, expose bag vs Dana vs total sales splits on sales summaries/reports.

## Frontend plan

- Line field: Product type (Bags | Dana).
- Bags: existing product select + available finished KG.
- Dana: select from live `danaOptions` (category/color/availableKg); qty KG + rate.
- Mixed lines allowed; detail/list/print show type clearly.

## Tests

Bags-only regression; Dana-only; mixed; purchased + manufactured FIFO; insufficient Dana; partial/full payment; cancel reverse; double-post guard.

## Out of scope

- Changing bag production math, unrelated finance rules, destructive migrations, separate Dana customer accounts.

## Implemented

### Migration
- `database/migrations/2026_12_13_140000_add_sales_line_product_types.php` — additive `line_type`, `dana_category_id`, `color`; nullable `product_id` on MySQL.
- Create migration updated so fresh installs (SQLite tests) start with nullable `product_id`.

### APIs / services
- Lines accept `line_type=bag|dana` (defaults to `bag` when omitted).
- `SalesInvoicePostingService` deducts bags via finished lots; Dana via FIFO across `stock_kind=dana` lots (`sale_out` / `reference_type=sale`).
- Cancel reuses existing `undoStock`.
- Controllers pass `danaOptions` from `BagProductionService::danaLotOptions()`.
- Invoice index filter `product_type=all|bag|dana`; summaries include bag/dana/total splits.

### Frontend
- Order and invoice forms: product type selector; bag product or Dana category/color from live stock.
- Detail/list/print show type + name; thermal receipt prefixes type label.

### Tests
- `tests/Feature/Sales/DanaSalesInvoiceTest.php` — bags-only, Dana FIFO (purchased+manufactured), mixed, insufficient, full pay, cancel reverse, double-post.
- Existing `SalesInvoiceTest` + `SalesOrderInvoiceWorkflowTest` still green.

### Verification
- `artisan test --filter="SalesInvoiceTest|DanaSalesInvoiceTest|SalesOrderInvoiceWorkflowTest"` → 26 passed.
- `npm run build` → passed.
- Local migrate applied `2026_12_13_140000_add_sales_line_product_types`.
