# Phase 09 — Machine Operators, Payroll & Hall Expenses

## Goal

Implement operator production earnings, weekly/monthly salary payments, and hall-wise factory expense recording.

## Before coding

Inspect existing worker/operator, attendance, payroll, payment and expense modules. Confirm whether payroll is already calculated by the backend. Do not introduce a second salary calculation path.

## Screen A — Machine Operators

List:
- Worker/operator.
- Contact.
- Assigned machine/hall.
- Payment method.
- Per-KG rate where applicable.
- Status.

Worker profile:
- Overview.
- Production entries.
- Earnings.
- Advances.
- Payments.
- Balance/history.

## Screen B — Theka / per-KG earnings

Dana machine workers may be paid by KG produced.

Show daily operator production:
- Date.
- Machine.
- Operator.
- Approved production KG.
- Applicable rate per KG.
- Calculated earning.
- Approval/payment status.

Example:
- Worker A: 1,000 KG × Rs. 5 = Rs. 5,000.
- Worker B: 800 KG × Rs. 5 = Rs. 4,000.

These are examples only. Use configured rates and approved production quantities.

Important:
- Confirm which production output quantity determines payable KG.
- Do not assume input KG or good output KG without the factory's rule.
- Do not pay on unapproved or cancelled production records.
- Preserve historical rates on approved earnings.

## Screen C — Weekly/Monthly Payroll

Support the payment arrangements the business uses:
- Weekly payment.
- Monthly salary.
- Other approved payment.
- Advance.
- Partial payment.
- Outstanding balance.

Show:
- Worker.
- Period.
- Gross earning/salary.
- Advance/deductions where supported.
- Paid amount.
- Remaining amount.
- Status.

## Screen D — Expenses

Categories may include:
- Electricity.
- Gas.
- Machine repair.
- Kitchen.
- Maintenance.
- Other configurable categories.

Hall allocation:
- Hall A.
- Hall B.
- Hall C.
- General.

Expense entry:
- Date.
- Category.
- Hall.
- Amount PKR.
- Payment account/method.
- Description.
- Receipt/attachment if supported.

Expense list:
- Date.
- Reference.
- Category.
- Hall.
- Amount.
- Payment status.
- Actions.

Filters:
- Date range.
- Category.
- Hall.
- Payment account.
- Search.

## Rules

- Payroll and machine production records must be linked.
- Do not calculate the same worker earning twice.
- Advances and payments must be traceable.
- General expenses remain General unless explicitly allocated.
- Do not allocate one expense to multiple halls without a defined split.
- Preserve posted expense/payment history.
- Respect existing financial ledger rules.

## Acceptance criteria

- Operator production and rate are visible.
- Earnings use the confirmed quantity basis and rate.
- Weekly/monthly payments are supported.
- Advances and partial payments reconcile.
- Expenses can be assigned to Hall A/B/C/General.
- Expense reports can filter by category, hall and period.
- No duplicate payroll or financial postings.

## Deliverable

Update `IMPLEMENTATION-STATUS.md` and stop after Phase 09.
