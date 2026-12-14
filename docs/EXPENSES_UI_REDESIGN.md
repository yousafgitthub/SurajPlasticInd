# Expenses UI Redesign — Listing + Add Expense FormPage

## Goal

Separate expense listing from expense creation so Expenses matches the rest of the app (list → FormPage), not a one-off drawer.

## Pattern (aligned with payroll / receiving)

| Screen | Route | Component |
|--------|-------|-----------|
| Listing | `GET /people/expenses` | `ExpensesMysql` + `ListingPage` |
| Create | `GET /people/expenses/new` | `ExpenseFormMysql` + `FormPage` |
| Store | `POST /people/expenses` | redirects to listing |

## Listing

- Header + **Add Expense** → `/people/expenses/new`
- Summary cards, filters (including expense item), table, cancel action
- No create form / drawer on the list page

## Add expense (FormPage)

- Full-page form like payroll/receiving
- Category → Expense Item (optional, category-scoped) → hall, payee, amounts
- Quick-add modals for category, item, hall, person
- Footer: Cancel · Save draft · Save expense (confirm before post)

## Non-changes

- Posting, paid/remaining, finance log, Khata, daily closing unchanged
- No expense edit route yet

## Verify

```text
npm run build
php artisan test --filter=ExpenseTest
```
