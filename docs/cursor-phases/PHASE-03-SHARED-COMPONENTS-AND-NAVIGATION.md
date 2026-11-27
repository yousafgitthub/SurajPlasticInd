# Phase 03 — Shared Components, Navigation & Page Patterns

## Goal

Create a consistent set of reusable UI patterns for the operational modules. Avoid implementing each module with a different visual language.

## Before coding

Inspect components already created in Phases 01–02. Reuse or improve them rather than creating duplicates. Do not introduce a new component library if the current project already has suitable components.

## Shared components to provide

Create only what the project needs; names can follow existing conventions:
- PageHeader with title, description, breadcrumbs and actions.
- PrimaryButton, SecondaryButton, OutlineButton, DangerButton.
- SearchInput.
- FilterBar and filter controls.
- DateRangeFilter.
- DataTable with sorting if supported, loading and empty states.
- Pagination.
- StatusBadge.
- SummaryCard.
- FormSection.
- FormField wrapper with label, hint and validation message.
- Modal or Drawer.
- ConfirmationDialog.
- EmptyState.
- LoadingState/Skeleton.
- Toast/notification pattern if one already exists.
- Tabs.
- DetailPanel or detail-page sections.

## Listing page standard

A listing page should normally include:
1. Breadcrumb.
2. Page title and short description.
3. Primary action.
4. Search and relevant filters.
5. Optional summary cards only where useful.
6. Data table.
7. Pagination and record count.
8. Row actions such as view/edit/print, subject to permissions and transaction status.

Avoid excessive cards above every table.

## Form page standard

A transaction form should normally include:
1. Breadcrumb and page title.
2. Transaction date and reference.
3. Main entity selection.
4. Dynamic line-item section where relevant.
5. Automatic totals.
6. Notes/attachments only when relevant.
7. Draft and Post/Submit actions.
8. Validation summary and field-level errors.

Forms should be fast to operate with a keyboard. Use sensible tab order and avoid unnecessary steps.

## Detail page standard

Use a consistent detail layout:
- Header with reference, date and status.
- Summary information.
- Line items/material breakdown.
- Payment/ledger information where relevant.
- Audit/activity history.
- Contextual actions allowed for that record's status.

## Interaction rules

- Every visible action must work.
- Destructive or irreversible actions require confirmation.
- Posted transaction corrections should use the application's approved reversal/correction workflow.
- Disabled actions should explain why they are unavailable.
- Preserve access-control checks.
- Do not expose actions the current user is not allowed to perform.

## Acceptance criteria

- Shared components are actually reused in subsequent modules.
- No duplicate, conflicting component styles.
- Forms and tables have consistent spacing and behavior.
- Keyboard focus and validation are clear.
- No dead buttons, links, filters or tabs.
- Existing routes and permissions remain intact.

## Deliverable

Document the shared components and their locations. Update `IMPLEMENTATION-STATUS.md`. Stop after Phase 03.
