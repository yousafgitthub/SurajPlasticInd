# Bag Quantity Configuration — Implementation Plan (Final)

Status: **implemented** (additive `kg_per_bag` on masters; Bags mode is UI-only; transactions remain KG-only).

## Core rule

The database stores **transaction quantities in KG only**.  
Bag count is an **application input/display conversion**. It is never a stored inventory or ledger unit.

---

## Scope decisions (locked)

| Decision | Choice |
| --- | --- |
| Master `kg_per_bag` | `mis_bag_products` + `mis_dana_categories` only |
| Waste / plastic purchase | **KG-only** (no bag mode) |
| Transaction tables | **No** `qty_bags` / `kg_per_bag` columns |
| Existing Dana `qty_bags` | Leave column unused for new bag-mode logic; do not drive stock/amount; prefer not expanding its use |
| Stock / FIFO / posting / rate / amount / Khata / payments | **Unchanged** — still use `qty_kg` |
| Silent default weight | **Forbidden** |
| Inactive masters | Cannot use Bags mode |
| Order → invoice | Copy existing **KG**; never recompute from a later bag setting |
| Historical display | Always show stored KG; optional approximate bags from **current** config, labeled when not exact |

---

## Database (additive only)

### Masters

| Table | Change |
| --- | --- |
| `mis_bag_products` | Add nullable `kg_per_bag` `decimal(14,3)` (or project money/kg precision) |
| `mis_dana_categories` | Same |

Rules:

- When set for Bags mode: must be **> 0**
- `null` / missing / inactive → Bags mode blocked with clear message; KG mode still works
- No destructive migrations; no data wipe

### Transaction / stock tables

**Do not add** bag snapshot or bag-count columns to:

- `mis_dana_purchase_lines`
- `mis_plastic_receipt_lines`
- `mis_sales_customer_order_lines`
- `mis_sales_invoice_lines`
- stock lots / movements

Existing `qty_kg` remains the only quantity source of truth.

---

## Administration UI

**Packaging / Bag Configuration** lives under Administration (`/admin/packaging`), not company Settings.

- Route: `admin.packaging.edit` / `admin.packaging.update` (admin middleware)
- Controller: `App\Http\Controllers\Admin\PackagingController`
- Page: `resources/js/Pages/Admin/Packaging/Edit.tsx`
- Linked from Administration overview

- List finished bag products and Dana categories
- Edit KG per bag; validate `> 0` when provided
- Show product/category name, KG per bag, active status
- Persist on master rows (not opaque per-product settings keys)

Company Settings remains company profile / receipt language only.

---

## Transaction forms (application conversion)

Applicable forms only:

- Dana Purchase
- Dana Sales (invoice/order lines with `line_type = dana`)
- Finished Bag Sales (invoice/order lines with `line_type = bag`)
- Sales order forms (same line types)

**Not in scope:** Waste / Plastic Purchase (KG-only).

### Quantity modes

1. **KG** — user enters `qty_kg` as today  
2. **Bags** — user enters number of bags; UI loads configured `kg_per_bag` for selected product/category  

Bags mode calculation (client + server validation):

```text
qty_kg = number_of_bags × kg_per_bag
```

- Display calculated KG immediately  
- Line amount = existing `qty_kg × rate_per_kg` (`MisMath`)  
- Submit/persist **only `qty_kg`** (and existing rate/amount fields)  
- If no valid config (missing, ≤ 0, or inactive): **block Bags mode** with a clear message; keep KG entry  

Server must re-validate: if client claims bags conversion, reject unless master has active `kg_per_bag > 0` and computed KG matches (or simply ignore bags and require `qty_kg` only — preferred: accept only `qty_kg` on the wire; bags never leave the browser except as UX).

**Preferred API contract:** request bodies stay KG-only. Bags mode is UI-only.

---

## Display (read paths)

Where bag counts help operators (lists/detail/print — only where useful):

```text
approx_bags = qty_kg / current_kg_per_bag
```

- Use **current** master `kg_per_bag`  
- If KG is not an exact multiple, label as **approximate**  
- Never rewrite stored `qty_kg`  
- If config missing, show KG only (no invented bags)

Order → invoice: copy order line `qty_kg` as today; do not recompute from bag settings.

---

## Inventory and accounting

- Base unit remains KG  
- Existing stock movements, FIFO, locking, posting, pricing, payments, Khata unchanged  
- No bag inventory balances  

---

## Affected files (planned)

| Layer | Targets |
| --- | --- |
| Migration | Additive `kg_per_bag` on `mis_bag_products`, `mis_dana_categories` |
| Models | `BagProduct`, `DanaCategory` fillable/casts |
| Administration | `Admin\PackagingController`, `UpdatePackagingSettingsRequest`, `Admin/Packaging/Edit.tsx` |
| Forms | `PurchaseFormMysql.tsx` (Dana), `OrderFormMysql.tsx`, `InvoiceFormMysql.tsx` |
| Shared options | Ensure product/dana options include `kg_per_bag` + `is_active` for forms |
| Validation | FormRequests remain KG-based; no new bag columns |
| Tests | Config CRUD; 25 kg & 30 kg conversion; missing/inactive config; KG-only path; order→invoice KG preserved; historical KG stable after config change |
| Docs | This file + short completion notes after ship |

---

## Test plan

1. Configure product A = 25 KG/bag, category B = 30 KG/bag  
2. Bags mode: 2 bags → `qty_kg = 50` / `60`; amount uses KG × rate  
3. Missing config / inactive → Bags blocked; KG works  
4. Change config after posting → historical document KG unchanged  
5. Direct KG entry unchanged  
6. Order→invoice preserves order KG  
7. Stock deduction / FIFO / Khata amounts match KG (regression)  
8. Approximate bags display labeled when not exact  

---

## Explicit non-goals

- No `qty_bags` / `kg_per_bag` on transaction tables  
- No waste bag mode  
- No parallel configuration product system  
- No migrate:fresh / wipe / truncate / drop of data  
- No posting, FIFO, payment, or Khata formula changes  
