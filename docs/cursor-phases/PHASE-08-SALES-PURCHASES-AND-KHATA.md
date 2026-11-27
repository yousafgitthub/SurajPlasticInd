# Phase 08 — Customer Orders, Sales, Purchases & People Khata

## Goal

Implement customer order/sales screens, purchase visibility where not already covered by Dana Purchases, and unified people profiles/ledgers.

## Important people model

A person can have multiple roles:
- Raw plastic supplier.
- Dana supplier.
- Customer.
- Employee/worker.

Do not create duplicate person records when the same person has more than one role. Reuse the existing people model and role/relationship structure.

## Before coding

Inspect existing customer, supplier, purchase, sales, invoice, payment, cash/bank, and ledger contracts. Identify which purchase flows are already implemented in Phase 04/05. Do not create duplicate purchase modules or duplicate ledger entries.

## Screen A — Customer Orders

List:
- Order number.
- Date.
- Customer.
- Product/lines.
- Total KG.
- Order value.
- Fulfilment status.
- Payment status.

Order form:
- Customer.
- Order date.
- Product.
- Quantity KG.
- Rate per KG.
- Line total.
- Additional lines.
- Discount if supported.
- Subtotal and total.
- Notes.

Clarify whether an order reserves stock or only a confirmed invoice/delivery reduces finished stock. Follow existing backend business rules; do not assume.

## Screen B — Sales Invoices

Show:
- Invoice number.
- Customer.
- Date.
- Product.
- Quantity KG.
- Rate per KG.
- Subtotal.
- Discount.
- Total.
- Received.
- Outstanding.
- Payment status.

Example:
- Product: Abha.
- Quantity: 100 KG.
- Rate: Rs. 500/KG.
- Total: Rs. 50,000.

Support partial payments if supported by the backend.

## Screen C — People & Khata directory

List:
- Person name.
- Roles.
- Phone/contact.
- Payable balance.
- Receivable balance.
- Net balance only if the accounting convention is clearly defined.
- Last transaction.

Filters:
- Role.
- Outstanding balance.
- Search.

## Screen D — Person profile

Tabs:
1. Overview.
2. Material Transactions.
3. Purchases/Sales.
4. Payments.
5. Ledger.

Show role-specific activity while maintaining one person identity.

## Ledger

Display:
- Date.
- Reference.
- Transaction type.
- Description.
- Debit.
- Credit.
- Running balance.
- Payment/reference.

Use the existing ledger sign convention. Do not invent debit/credit semantics.

## Screen E — Payments

Where the existing system supports it:
- Person.
- Date.
- Amount.
- Payment method/account.
- Reference.
- Notes.
- Allocation to one or more outstanding transactions.

Prevent duplicate payment posting. Show unallocated amounts if the business permits them.

## Rules

- Material quantity records and financial ledger records are related but distinct.
- Do not assume receiving material always means immediate cash payment.
- Preserve transaction references.
- Do not silently change posted invoices or ledger entries.
- Use existing invoice numbering and accounting rules.
- Ensure supplier and customer roles can coexist for one person.

## Acceptance criteria

- One person can have multiple roles.
- Customer order and invoice flows are distinct where required.
- KG/rate/amount calculations are correct.
- Partial payment and outstanding balances follow backend rules.
- Ledger entries link back to source transactions.
- No duplicate people or payment entries.
- Search, filters, profile tabs and print/export work where supported.

## Deliverable

Update `IMPLEMENTATION-STATUS.md` and stop after Phase 08.
