# Khata Statement Printing (A4)

Per-person printable Khata statements from `/people/khata`, with Debit/Credit and optional date filters. No posting or balance formula changes.

## Entry points

| Surface | Behaviour |
| --- | --- |
| Khata list row **Print** | Opens `/people/khata/{person}/statement` for that person only |
| Statement page | Full history (not list pagination), filters, **Print A4** via browser print |

Route: `GET /people/khata/{person}/statement` → `people.khata.statement` → Inertia `people/khata-statement`.

## Branding / logo

| Asset | Path |
| --- | --- |
| Official logo | `public/images/ns-logo.png` (530×437 intrinsic; same file as website, auth, sidebar, thermal receipts) |
| URL helper | `brandLogoSrc()` in `resources/js/lib/brand.ts` (reads `meta[name="brand-logo"]`, falls back to `/images/ns-logo.png`) |

Print header places the logo on the left (original aspect ratio via `object-fit: contain`, max ~22×18 mm in print). **Print A4** waits for the logo to load/decode before `window.print()`. Company name text remains if the image fails. No replacement or invented logo.

## Save as PDF filename

Browsers suggest the PDF name from `document.title`. The statement sets the title to exactly:

`{Person Name} - {DD-MM-YYYY}`

Example: `Ali Khan - 13-12-2026` → Save as PDF suggests `Ali Khan - 13-12-2026.pdf`.

- Person name comes from the selected `mis_people` row.
- Date is the user’s local calendar date (`DD-MM-YYYY`).
- Invalid filename characters (`<>:"/\|?*` and control chars) are stripped; readable name spacing is preserved.
- Set on mount and again immediately before `window.print()` (avoids the global Inertia `title · App` suffix that would otherwise appear in the PDF name).
- Title is restored after `afterprint`.
- Not a generic name such as `Khata Statement.pdf`.

## Layout (simplified)

**Header:** official logo + company name, **KHATA STATEMENT**, person (+ phone), period or as-of date, generation time. Side filter shown only when not “All”.

**Top balances:** two compact cards — current **Customer Receivable** and **Supplier Payable** (lifetime outstanding from `totals()`, never netted).

**Period summary:** selected debit total, credit total, transaction count. Opening balances appear in one compact line only when a date range is set.

**Table columns:** Date · Voucher · Transaction · Debit · Credit.

- Account, Description, and Running Balance are omitted from the print table (ledger rows still include them in the API payload).
- Extra detail under the transaction name appears only when the note adds information beyond the type/voucher.

**Totals footer (required):** highlighted row with transaction count + total debit + total credit for the **currently filtered** rows.

**Below table:** Closing Customer Receivable, Closing Supplier Payable, and informational **Net position** = supplier payable − customer receivable (labelled info-only; accounts are not merged).

## Debit / credit (existing ledger)

| Side | `entry_type` | Typical meaning |
| --- | --- | --- |
| **Debit** | `receivable`, `payment` | Customer sale / receivable increase; supplier or payroll payment |
| **Credit** | `payable`, `receipt` | Supplier purchase / payable increase; customer receipt |

Filters use these amounts, not “purchase vs sale” guesses.

## Account separation

Customer receivable and supplier payable stay separate:

- Opening / closing report both accounts independently
- Period movements on each account reconcile: opening + period activity → closing
- List/statement never nets the two for posting or remaining outstanding

## Filters

Query params: `side=all|debit|credit`, `from=YYYY-MM-DD`, `to=YYYY-MM-DD`.

| Filter | Displayed rows | Totals footer | Opening / closing |
| --- | --- | --- | --- |
| All | All rows in date window | Same as period | Full chronological ledger |
| Debit / Credit | Matching side only | Selected side only (note shown) | Still full ledger |
| Date range | `entry_date` in `[from, to]` | Within range (+ side) | Opening before `from`; closing through `to` |

Server-side filtering; statement loads every `mis_khata_entries` row for that `person_id`, ordered by `entry_date`, `id`.

## Source labels

Same classification as the Khata detail ledger. Sales invoices resolve line types:

- Bag-only → **Bag Sale**
- Dana-only → **Dana Sale**
- Mixed → **Sale (Bags + Dana)**

Other labels: Dana Purchase, Waste Purchase, Customer/Supplier Payment, Payroll, etc.

## A4 print

- `@page { size: A4 portrait; margin: 12mm… }`
- App chrome, filters, and action buttons hidden
- Logo forced visible in print CSS (`print-color-adjust: exact`); not stretched
- Compact header + balance cards + table; `thead` / `tfoot` repeat where the browser supports it
- Logo is in the first-page statement header (browser print does not reliably repeat custom HTML headers); later pages keep the text footer with brand + person + generation date
- Highlighted totals row; money columns right-aligned
- Footer strip: brand, person, generation date; page counter when `counter(page)` works

Printed content matches the active filters on screen.

## Logo verification

| Check | Result |
| --- | --- |
| Asset present | `public/images/ns-logo.png` (official NS logo used across site) |
| Statement header | Logo left of brand / title / person |
| Aspect ratio | Intrinsic width/height attrs + CSS `object-fit: contain` |
| Print preload | `printKhataStatement()` preloads logo before print |
| Print CSS | Logo not hidden; sized for A4 without crowding title |

## Reconciliation example (Feroz-style dual role)

For a person with both supplier Dana purchases/payments and customer sales/receipts, period totals are the sum of ledger debit/credit amounts (not category guesses). Closing receivable and payable are computed independently from their own entry types. Example shape from local data:

| Check | Expectation |
| --- | --- |
| Transaction count | All selected rows |
| Total debit / credit | Sum of filtered debit / credit columns |
| Closing customer receivable | Lifetime (or through `to`) customer running |
| Closing supplier payable | Lifetime (or through `to`) supplier running |

## Files

| Area | Path |
| --- | --- |
| Service | `app/Services/Mis/People/KhataTransactionService.php` (`statement()`, sale kind) |
| Controller | `app/Http/Controllers/People/PersonKhataController.php` (`statement`) |
| Route | `routes/web.php` (`people.khata.statement`) |
| UI | `resources/js/components/people/PeopleKhataStatementMysql.tsx`, list Print on `PeopleKhataMysql.tsx` |
| Page | `resources/js/Pages/people/khata-statement.tsx` |
| CSS | `resources/css/app.css` (`.khata-statement-*`, `@media print`) |
| Tests | `tests/Feature/People/PersonKhataBalanceTest.php` |

## Out of scope

- No changes to Khata posting, payment recording, or SQL balance aggregates
- No historical entry edits or duplicate ledger rows
- No PDF library; browser print + CSS only
