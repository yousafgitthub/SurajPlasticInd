# Khata Clarity Fix — Customer vs Supplier Ledgers

## Problem

The Khata detail page (`/people/khata?person=…`) mixed or hid source transactions:

1. History showed only `payment` / `receipt` rows via `KhataTransactionService::payments()`.
2. Labels were generic (`Payment` / `Payment received`), ignoring `reference_type`.
3. Summary cards used combined `total` and `paid` (sales + purchases, receipts + supplier payments), which confuses dual-role people.
4. Dana purchases, waste purchases, and sales never appeared as typed ledger rows.

Posting rules and `entry_type` balances were already correct. This fix is classification + presentation, not a rewrite of historical Khata amounts.

## Source → Khata mapping (unchanged posting)

| Source document | `reference_type` | `entry_type` | Account | UI label |
| --- | --- | --- | --- | --- |
| Dana purchase total | `dana_purchase` | `payable` | Supplier | Dana Purchase |
| Dana purchase paid-on-doc | `dana_purchase` | `payment` | Supplier | Supplier Payment |
| Plastic / waste receipt total | `plastic_receipt` | `payable` | Supplier | Waste Purchase |
| Plastic receipt paid-on-doc | `plastic_receipt` | `payment` | Supplier | Supplier Payment |
| Sales invoice total | `sales_invoice` | `receivable` | Customer | Sale |
| Sales invoice received-on-doc | `sales_invoice` | `receipt` | Customer | Customer Payment |
| Payment doc direction `in` | `payment_doc` | `receipt` | Customer | Customer Payment |
| Payment doc direction `out` | `payment_doc` | `payment` | Supplier | Supplier Payment |
| Payroll net | `payroll` | `payable` | Supplier (payable side) | Payroll |
| Payroll paid-on-doc | `payroll` | `payment` | Supplier | Payroll Payment |

Expenses post to `mis_finance_log_entries` only — they do **not** create `mis_khata_entries`, so there is no Expense Payment row in Khata.

## Balance model (unchanged SQL, clearer UI)

Customer account:

- Total sales = `SUM(receivable)`
- Total received = `SUM(receipt)`
- Customer receivable = sales − received

Supplier account:

- Total purchases = `SUM(payable)` (includes payroll payable)
- Total paid = `SUM(payment)`
- Supplier payable = purchases − paid

These sides are **never netted**. List “open total” remains `max(receivable,0) + max(payable,0)`.

Debit / credit follows the existing party-ledger convention:

- Debit = receivable or supplier/payroll payment
- Credit = payable or customer receipt

Running balances are computed **separately**:

- Customer running = cumulative receivable remaining after each customer row
- Supplier running = cumulative payable remaining after each supplier row

Filters (`all` / `purchases` / `sales` / `payments`) use `reference_type` + `entry_type` classification. Filters change displayed rows only; account summaries always use the full history.

## Why combined Total / Paid looked wrong (Feroz example)

Local Laragon currently has **Feroz as `mis_people.id = 8`** (not 88). Production URLs may use a different id. Feroz’s Khata rows are supplier-only:

| Document | Type | Amount |
| --- | --- | --- |
| DX-2026-0002 | Dana Purchase | 531,250 |
| DX-2026-0002 | Supplier Payment (paid on purchase) | 150,000 |
| PV-2026-0001 | Supplier Payment (payment doc) | 100,000 |
| DX-2026-0006 | Dana Purchase | 562,500 |
| DX-2026-0006 | Supplier Payment (paid on purchase) | 100,000 |

Independent reconcile:

- Supplier purchases = 1,093,750
- Supplier paid = 350,000
- Supplier payable = **743,750**
- Customer sales / received / receivable = **0**

Old UI showed one **Total** (1,093,750) and **Total paid** (350,000) and a payment list where every money-out row looked like “Payment”, including on-document Dana payments and `PV-…` payment docs. Staff could not see the two Dana purchases that created the payable.

If a person also has sales (dual role), old **Total** / **Paid** mixed:

- Total = customer sales + supplier purchases
- Paid = customer receipts + supplier payments

Those must stay separate. A payment is **not** assumed to be a supplier payment: `entry_type` (and payment-doc direction) decides customer vs supplier.

Dual-role shape covered by PHPUnit (`Feroz Dual`): sales 40,000 / received 10,000 → receivable 30,000; purchases 40,000 / paid 5,000 → payable 35,000; open total 65,000 without netting.

## Local reconciliation (Laragon DB)

After this change, independent `mis_khata_entries` sums matched the service for Feroz (8) and Sartaj (9): `RECON ok?YES`. Dual-role labelling/filters are asserted in feature tests.

## Code touchpoints

- `app/Services/Mis/People/KhataTransactionService.php` — labels, account summaries, filtered transactions, separate running balances
- `app/Http/Controllers/People/PersonKhataController.php` — `type` filter + enriched ledger props
- `resources/js/components/people/PeopleKhataMysql.tsx` — customer/supplier sections, badges, filters, debit/credit table
- `resources/css/app.css` — Khata layout helpers
- `tests/Feature/People/PersonKhataBalanceTest.php`, `PayrollKhataTest.php`

No migrations. No writes to historical Khata rows. No duplicate posting.

## Tests run

```text
phpunit tests/Feature/People/PersonKhataBalanceTest.php tests/Feature/People/PayrollKhataTest.php
→ 18 passed (471 assertions)
```
