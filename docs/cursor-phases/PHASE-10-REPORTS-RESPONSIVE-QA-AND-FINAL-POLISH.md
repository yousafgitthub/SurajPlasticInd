# Phase 10 — Reports, Responsive QA & Final Polish

## Goal

Complete useful factory reports, verify responsive behavior, and perform a full UI/functional quality review.

## Before coding

Inspect all modules from Phases 01–09. Reuse their data sources and filters. Do not build reports from hardcoded sample data. Identify missing backend reporting endpoints and document them rather than inventing them.

## Reports to implement

### 1. Raw Plastic Reports
- Receipts by date.
- Supplier/person-wise received KG.
- Material/color breakdown.
- Sorted versus unsorted stock.
- Sorting yield and remaining unsorted quantity.

### 2. Dana Production Reports
- Daily/weekly/monthly production.
- Machine-wise input/output.
- Hall-wise production.
- Operator-wise approved production.
- Washing White output.
- Washing Colorful output.
- Self-Waste output.
- Scrap/waste.
- Unaccounted difference.

### 3. Dana Stock Reports
- Available stock by Dana type/color.
- Manufactured versus purchased.
- Stock movement history.
- Consumption by bag production.

### 4. Waste Reports
- Waste by source.
- Waste by category.
- Waste by hall/machine.
- Reused, sold, disposed and available stock, where supported.

### 5. Bag Production Reports
- Product-wise production.
- Hall-wise production.
- Machine-wise production.
- Dana consumption by type/color.
- Finished output and waste.

### 6. Finished Stock Reports
- Product-wise available KG.
- Production receipts.
- Sales/issues.
- Adjustments and closing balance.

### 7. Financial Reports
- Supplier payables.
- Customer receivables.
- Person-wise ledger.
- Payments.
- Purchases.
- Sales.
- Expenses by category/hall.
- Payroll and outstanding worker payments.

Do not label a report as profit unless the system has a complete, agreed costing and accounting method. Sales minus expenses alone is not necessarily profit.

## Report UI standard

- Page title and description.
- Date range.
- Relevant filters.
- Summary figures.
- Table/chart appropriate to the data.
- Export/print if supported.
- Clear no-data and error states.
- Show units and currency clearly (KG and PKR).

## Responsive QA

Check at minimum:
- Desktop: 1440px wide.
- Laptop: 1280px wide.
- Tablet: approximately 768px wide.
- Mobile: approximately 390px wide.

Verify:
- Sidebar behavior.
- Header layout.
- KPI cards.
- Charts and legends.
- Forms and line-item tables.
- Modals/drawers.
- Filters.
- Pagination.
- Long text and large quantities.
- No unwanted horizontal page overflow.

## Functional QA checklist

- All navigation items resolve correctly.
- All visible buttons and links work.
- Search and filters affect the correct data.
- Form validation is clear.
- Draft/post/cancel states follow backend behavior.
- Stock movements are not duplicated.
- Supplier/customer ledgers reconcile to transactions.
- Payroll does not duplicate earnings.
- Empty/loading/error states work.
- Permissions are respected.
- Existing features remain operational.
- No blocking browser console errors.
- No broken images or icons.

## Visual QA

Compare all major screens to the Industrial Emerald reference language:
- Deep Navy sidebar.
- Emerald actions and selected states.
- Soft Slate workspace.
- White cards.
- Inter typography.
- Consistent radii, borders and shadows.
- Consistent page headers, forms and tables.

Do not force the dashboard's exact layout onto forms and tables. Preserve the same design language while choosing layouts appropriate to each task.

## Final deliverables

1. Updated `IMPLEMENTATION-STATUS.md`.
2. List of completed routes/screens.
3. List of tests/manual checks.
4. List of known limitations and missing backend contracts.
5. Screenshots of desktop and mobile key screens.
6. Confirmation that no destructive database operations were performed.
7. Confirmation that existing functionality was preserved.

Stop after final QA and report any remaining issues honestly.
