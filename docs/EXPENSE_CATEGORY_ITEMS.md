# Expense Category Items (SurajPlasticInd)

**Date:** 13 December 2026  
**App:** Laravel + Inertia (`ExpenseFormMysql` FormPage + `ExpensesMysql` listing)

---

## Root cause (why Add expense had no item field)

The live UI is **`SurajPlasticInd`**, not the Next.js `bagFactoryNew` prototype.

Create previously lived in a drawer on the list page and had **Category** only—no `mis_expense_items` table/API/UI. Create is now a **FormPage** at `/people/expenses/new` (same pattern as payroll).

---

## Implementation

### Data

- Table `mis_expense_items` (`category_id`, `name`, `is_active`)
- Nullable `mis_expenses.expense_item_id` (historical rows stay NULL)
- Seed items for Kitchen, Electricity, Maintenance, Gas, Machine repair, Other (seed only—not hardcoded in the drawer)

### Backend

- Model `ExpenseItem`; relations on `Expense` / `ExpenseCategory`
- `StoreExpenseRequest` validates optional item belongs to selected category
- `ExpenseService` saves/filters/lists item without changing amount/payment/Khata posting
- Quick-add: `POST /mis/quick-master/expense-items` (duplicate name blocked per category)

### Frontend

**Create form** (`/people/expenses/new` — FormPage):

- Searchable **Expense Item** immediately below Category
- Disabled until a category is selected; options filtered to that category
- Clears item when category changes; quick-add modal selects the new item
- Empty state when the category has no items

**Listing** shows an Item column; filters include Expense item (scoped by category when set).

---

## Financial safety

Expense items are classification only. Unchanged: totals, paid/remaining, finance log, Khata, daily closing.

---

## Verify

```bash
php artisan migrate
php artisan test --filter=ExpenseTest
php artisan test --filter=QuickMasterDataTest
npm run build
```
