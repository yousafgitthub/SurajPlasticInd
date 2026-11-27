# Phase 02 — Industrial Emerald Dashboard

## Goal

Reproduce the generated Industrial Emerald dashboard as closely as practical, using the application shell from Phase 01. The reference image is the visual acceptance target.

## Before coding

- Inspect existing dashboard data sources, API calls, state management, and existing widgets.
- Reuse real backend data wherever available.
- Do not fabricate financial or inventory figures and present them as real.
- If a required metric has no source yet, use clearly labelled demo/sample data only in the prototype and document the missing data contract.
- Keep business calculations out of presentational components where the project already has a service/domain layer.

## Overall composition

1. Top header from Phase 01.
2. Welcome/hero section.
3. Four inventory KPI cards in one row on desktop.
4. Main analytics row: Today's Production Summary and Hall-wise Production.
5. Bottom row: Quick Actions, Pending Balances, Recent Activity.
6. Footer/brand strip only if it fits the existing layout and does not waste vertical space.

The dashboard should be dense enough to show useful factory information without feeling crowded.

## Welcome section

- Heading: `Good morning, Admin!`
- Supporting text: `Here is your factory overview for today`
- Use a subtle plastic/recycling/factory visual as in the reference.
- Keep text readable over the image.
- Avoid a large image that pushes important metrics below the fold.
- Greeting and date should use real current application date/time.

## KPI cards

Create four cards:
1. Raw Plastic Stock — total KG across sorted and unsorted raw plastic.
2. Dana Stock — available Washing Dana and Self-Waste Dana stock.
3. Finished Bag Stock — available finished stock across products.
4. Waste Stock — available recorded waste/scrap stock, using the agreed stock definition.

Each card:
- Icon in a circular colored background.
- Label.
- Large quantity with `KG`.
- Optional comparison with previous day only if reliable historical data exists.
- Accent colors: emerald, blue, purple, orange respectively.
- White card, subtle border/shadow, consistent radius and spacing.

Never add stock categories together if they represent overlapping quantities.

## Today's Production Summary

Show:
- Dana input KG.
- Washing Dana (White) output KG.
- Washing Dana (Colorful) output KG.
- Self-Waste Dana output KG.
- Scrap/Waste KG.
- Good Dana output KG.
- Waste/loss/unaccounted quantity as separate values.
- Efficiency only if its formula is explicitly defined and supported by data.

Use a donut chart for output breakdown, similar to the reference. Include a readable legend and center value.

Important business rule:
- Do not assume every input-output difference is waste.
- Display unaccounted difference separately until the business defines how it is classified.
- Do not count scrap twice if it is already included in another output total.
- Use the actual production date and filters.

## Hall-wise Production

Show Hall A, Hall B, Hall C, and General.
- Bar chart with a clear legend.
- Filter by date range or period.
- Distinguish bag production and waste only if the underlying records support both series.
- Show exact quantities in KG.
- Do not invent chart values.

## Quick Actions

Provide cards for:
- Receive Plastic
- Sort Plastic
- Dana Production
- Bag Production
- Record Waste
- Add Expense

Each action must navigate to the real form/route or open a real existing modal. Do not leave decorative, dead action cards.

## Pending Balances

Two panels:
- Supplier Payable
- Customer Receivable

Show:
- Outstanding amount in PKR.
- Count of people with outstanding balances if available.
- Link to the appropriate ledger/list.
- Use red/pink tint for payable and green tint for receivable, but maintain accessible contrast.

Do not calculate payable/receivable by summing unrelated transaction amounts. Use the ledger/accounting source of truth.

## Recent Activity

Show recent posted transactions with:
- Activity type/icon.
- Title.
- Person/product/machine where relevant.
- Quantity or amount.
- Date/time.
- Link to the source transaction if supported.

Include empty state when there is no activity.

## Loading, error and empty states

- Use skeletons or the project's standard loading pattern.
- Show an understandable error state with retry if appropriate.
- Avoid displaying zero as if it were a confirmed value when the request failed.
- Show a useful empty state when there are no transactions.

## Responsive behavior

- Desktop: four KPI cards in one row; two-column analytics; three-column lower section.
- Tablet: KPI cards in two columns; analytics stack or use balanced two-column layout where space permits.
- Mobile: single-column cards and sections; charts remain readable; quick actions become a compact grid.

## Acceptance criteria

- Dashboard hierarchy and proportions match the reference.
- All displayed metrics have traceable data sources or are explicitly demo data.
- Filters work.
- Quick actions work.
- Charts have correct labels and values.
- Loading, error and empty states are handled.
- No duplicate stock counting.
- Screenshot comparison has been completed at the target desktop viewport and at tablet/mobile widths.

## Deliverable

Update `IMPLEMENTATION-STATUS.md`. Stop after Phase 02.
