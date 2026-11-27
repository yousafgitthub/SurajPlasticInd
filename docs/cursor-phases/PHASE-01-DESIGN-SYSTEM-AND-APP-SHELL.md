# Phase 01 — Design System & Application Shell

## Goal

Create the shared Industrial Emerald visual foundation and application shell. This phase is about the global layout and reusable styling foundation, not implementing every module's business workflow.

## Before coding

1. Inspect the repository structure, framework, package manager, existing entry points, routes, layout components, CSS strategy, icon library, and current dashboard.
2. Identify the existing application shell and determine the smallest safe set of changes.
3. Identify existing responsive breakpoints and conventions.
4. Report the findings and proposed files to change before implementation.
5. Preserve the existing app and all current routes.

## Design reference

Use `docs/design-reference/industrial-emerald-dashboard.png` as the visual source of truth when available. Match its overall proportions and visual language. Do not invent a different theme.

## Theme tokens

Create centralized tokens using the project's existing styling approach.

| Token | Value |
|---|---|
| Navy sidebar | `#102A43` |
| Sidebar active | `#1E4668` |
| Emerald primary | `#0D9488` |
| Emerald hover | `#0F766E` |
| Secondary blue | `#2563EB` |
| Workspace | `#F5F7FA` |
| Surface/card | `#FFFFFF` |
| Main text | `#1E293B` |
| Muted text | `#64748B` |
| Border | `#E2E8F0` |
| Success | `#16A34A` |
| Warning | `#F97316` |
| Danger | `#DC2626` |

Typography:
- Inter, if it is already available or can be added safely using the project's current font-loading approach.
- Page title: approximately 24px, semibold.
- Section title: approximately 16px, semibold.
- Body: approximately 14px.
- Dense table text: 13–14px.
- Use consistent line heights and weights.

Visual language:
- White surfaces on a soft slate workspace.
- Deep navy sidebar.
- Emerald primary action and selected states.
- Subtle borders and restrained shadows.
- Rounded corners around 10–14px.
- Avoid excessive gradients, glass effects, animation, or decorative clutter.
- Use one consistent icon family and consistent icon sizing.

## Sidebar

Implement or refine a persistent sidebar with:
- New Suraj brand mark/name at the top.
- Collapsible/expandable behavior.
- Clearly separated navigation groups.
- Active route styling.
- Hover and keyboard-focus states.
- Icons aligned consistently.
- Scrollable navigation if content exceeds viewport.
- Bottom user/profile area where supported by the existing app.

Navigation groups and entries:
1. Overview: Dashboard
2. Raw Material: Plastic Receiving, Plastic Sorting, Raw Plastic Stock
3. Dana Operations: Dana Production, Dana Inventory, Dana Purchases
4. Waste Management: Waste Register, Waste Stock
5. Bag Production: Bag Production, Finished Stock
6. Sales & Purchases: Customer Orders, Sales Invoices, Purchases
7. People & Finance: People & Khata, Machine Operators, Payroll, Expenses
8. Reports: Stock Reports, Production Reports, Financial Reports
9. Settings: Settings

Important:
- Reuse existing route paths where they exist.
- If a destination is not implemented, do not invent a misleading working route. Use the project's established placeholder/disabled-page convention or record it as pending.
- Do not remove existing navigation entries that are not listed above; reconcile them with the groups.

## Top header

Include, where supported:
- Sidebar toggle.
- Global search entry point (can be non-functional only if the application has no search capability yet; clearly record this).
- Current date display using the application's date/time conventions.
- Notifications entry point if an existing notification feature exists.
- User profile/menu.

Keep the header white, compact, and visually separated from the workspace.

## Shared global styles

Establish consistent styles for:
- Buttons: primary, secondary, outline, danger, icon-only.
- Inputs, selects, textareas, date controls.
- Labels and helper text.
- Cards and section headers.
- Tables and table headers.
- Status badges.
- Dropdowns and popovers.
- Modal/drawer surfaces.
- Focus rings, disabled states, loading states.

Do not build full module workflows in this phase.

## Responsive behavior

- Desktop: full sidebar and content layout.
- Tablet: sidebar can collapse or become a drawer.
- Mobile: navigation becomes a drawer; content uses a single-column layout; no horizontal page overflow.
- Tables may use controlled horizontal scrolling or a mobile-friendly presentation consistent with existing conventions.

## Acceptance criteria

- Application shell is consistent across all existing routes.
- Sidebar expands/collapses and active route state is correct.
- Header and content spacing are consistent.
- Theme tokens are centralized rather than scattered as unrelated hardcoded values.
- Buttons, forms, cards, tables and badges share a coherent style.
- No existing route or feature has been removed.
- Desktop, tablet and mobile layouts have been checked.
- No blocking console errors or broken assets.
- Screenshot comparison against the reference has been performed.

## Deliverable

Update `IMPLEMENTATION-STATUS.md` with implementation notes, files changed, checks performed, and remaining issues. Stop after Phase 01.
