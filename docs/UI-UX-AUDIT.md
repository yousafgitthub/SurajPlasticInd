# New Suraj Plastic Industry — UI/UX Audit (Dec 2025)

## Summary

The ERP already uses a coherent shell (navy sidebar, emerald accents, `app.css` design tokens, shared `Button`/`DataTable`/`Modal`/`FormPage`). Gaps are **inconsistent form density**, **per-row card layouts** on multi-line forms, **FormSection’s默认 2-column grid** squeezing wide tables, and **mixed listing chrome** (some pages use `ListingPage` + `DataTable`, admin uses `Table`).

No fake dashboard data — `DashboardScreen` is wired to `DashboardService` MySQL aggregates.

## Findings by area

| Area | Issues | Priority |
|------|--------|----------|
| **Shell** | Sidebar/topbar solid; collapse works; search OK | Low |
| **Dashboard** | KPI sections exist; welcome banner heavy on small screens | Medium |
| **Forms** | Multi-line flows (sorting, Dana/bag production, sales) use stacked cards; narrow dropdowns; extra vertical space | **High** |
| **Receiving** | Material lines → table layout (done) | — |
| **Listings** | `table-wrap` + `data-table` consistent; filters vary by page | Medium |
| **Admin** | Search + `Table`; no glass card grouping | Low |
| **Modals** | Focus bug fixed (`Modal` effect deps on `open` only) | — |
| **Website** | Separate `website.css`; professional baseline | Medium |
| **Mobile** | Sidebar overlay OK; wide tables need horizontal scroll wrappers | Medium |

## Design direction (implementation)

- **Tokens:** Existing `--navy`, `--emerald`, `--workspace`, `--border` in `app.css`.
- **Forms:** `FormSection` `layout="stack"` for wide sections; `.erp-line-table` for line items.
- **Listings:** Reuse `table-wrap` / `data-table`; `.listing-toolbar` for search + meta.
- **Typography:** 14px body, 24px page titles — avoid enlarging inputs.

## Out of scope (per requirements)

Business logic, API contracts, calculations, stock/accounting rules, new dependencies.

## Implementation status (this pass)

- **Design tokens / CSS:** `.erp-line-table*`, `.listing-toolbar`, `.listing-surface`, tighter `.form-section`, responsive `.page-title`.
- **Components:** `ErpLineTable` pattern; `FormSection` `layout="stack"`; wider `FormPage` (1280px).
- **Forms → table rows:** Raw receiving material lines, sorting classified outputs, Dana production inputs/outputs/scrap.
- **Admin listings:** Category & color index search bars use `listing-toolbar`.
- **Modal focus:** Fixed in shared `Modal` (effect depends only on `open`).
- **Remaining (same pattern):** Bag production Dana lines, Dana purchase lines, sales order/invoice lines; optional website hero polish; apply `listing-toolbar` to other list pages incrementally.