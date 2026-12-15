import { Link, router } from "@inertiajs/react";
import { useEffect } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { Field, Input, OutlineButton, PrimaryButton, Table } from "@/components/ui";
import {
  brandLogoSrc,
  BRAND_LOGO_HEIGHT,
  BRAND_LOGO_WIDTH,
  BRAND_NAME,
} from "@/lib/brand";
import { formatDisplayDate, formatPkr } from "@/lib/format";

/** Strip filesystem-illegal characters; keep the readable person name. */
export function sanitizeKhataPdfNamePart(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim();

  return cleaned || "Person";
}

/** Basename for Save as PDF (browser appends .pdf). Local calendar date DD-MM-YYYY. */
export function khataStatementPdfBasename(personName: string, when: Date = new Date()): string {
  const day = String(when.getDate()).padStart(2, "0");
  const month = String(when.getMonth() + 1).padStart(2, "0");
  const year = String(when.getFullYear());

  return `${sanitizeKhataPdfNamePart(personName)} - ${day}-${month}-${year}`;
}

function preloadBrandLogo(): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      resolve();
    };
    const img = new Image();
    img.addEventListener(
      "load",
      () => {
        const decode = (img as HTMLImageElement & { decode?: () => Promise<void> }).decode;
        if (typeof decode === "function") {
          void decode.call(img).finally(finish);
        } else {
          finish();
        }
      },
      { once: true },
    );
    img.addEventListener("error", finish, { once: true });
    img.src = brandLogoSrc();
    if (img.complete && img.naturalWidth > 0) {
      const decode = (img as HTMLImageElement & { decode?: () => Promise<void> }).decode;
      if (typeof decode === "function") {
        void decode.call(img).finally(finish);
      } else {
        finish();
      }
    }
    window.setTimeout(finish, 2500);
  });
}

const KHATA_PRINT_STYLE_ID = "khata-statement-print-page-style";

/**
 * Print A4 uses content-box padding for visible side margins.
 * Injected @page margin:0 prevents double insets when the dialog honors @page,
 * and still leaves a reliable inset when the dialog uses Margins: None.
 */
function beginKhataPrint(): void {
  document.documentElement.classList.add("printing-khata-statement");
  document.body.classList.add("printing-khata-statement");
  if (document.getElementById(KHATA_PRINT_STYLE_ID)) {
    return;
  }
  const style = document.createElement("style");
  style.id = KHATA_PRINT_STYLE_ID;
  style.media = "print";
  style.textContent = "@page { size: A4 portrait; margin: 0; }";
  document.head.appendChild(style);
}

function endKhataPrint(): void {
  document.documentElement.classList.remove("printing-khata-statement");
  document.body.classList.remove("printing-khata-statement");
  document.getElementById(KHATA_PRINT_STYLE_ID)?.remove();
}

function printKhataStatement(personName: string): void {
  const suggestedTitle = khataStatementPdfBasename(personName);
  const previousTitle = document.title;

  const restoreAfterPrint = () => {
    document.title = previousTitle;
    endKhataPrint();
    window.removeEventListener("afterprint", restoreAfterPrint);
  };

  void preloadBrandLogo().then(() => {
    beginKhataPrint();
    document.title = suggestedTitle;
    window.addEventListener("afterprint", restoreAfterPrint);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  });
}

type SideFilter = "all" | "debit" | "credit";

type StatementRow = {
  id: number;
  date: string;
  voucherNumber: string | null;
  typeLabel: string;
  accountLabel: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  account: "customer" | "supplier";
};

type BalancePair = {
  customerReceivable: number;
  supplierPayable: number;
};

type Totals = {
  debit: number;
  credit: number;
  count: number;
};

type Props = {
  person: { id: number; name: string; phone: string | null };
  generatedAt: string;
  statement: {
    transactions: StatementRow[];
    opening: BalancePair;
    closing: BalancePair;
    periodTotals: Totals;
    filteredTotals: Totals;
    filters: { side: SideFilter; from: string | null; to: string | null; sideLabel: string };
  };
  accounts: {
    customer: { totalSales: number; totalReceived: number; receivable: number };
    supplier: { totalPurchases: number; totalPaid: number; payable: number };
  };
  filters: { side: string; from: string; to: string };
};

const SIDE_OPTIONS: Array<{ id: SideFilter; label: string }> = [
  { id: "all", label: "All Transactions" },
  { id: "debit", label: "Debit" },
  { id: "credit", label: "Credit" },
];

function moneyCell(value: number): string {
  return value > 0.00001 ? formatPkr(value) : "—";
}

function periodLabel(from: string | null, to: string | null, generatedAt: string): string {
  if (!from && !to) {
    return `As of ${generatedAt}`;
  }
  if (from && to) {
    return `${formatDisplayDate(from)} – ${formatDisplayDate(to)}`;
  }
  if (from) {
    return `From ${formatDisplayDate(from)}`;
  }
  return `Through ${formatDisplayDate(to!)}`;
}

/** Hide notes that only restate the voucher or transaction type. */
function usefulDetail(row: StatementRow): string | null {
  const raw = (row.description || "").trim();
  if (!raw) {
    return null;
  }
  const voucher = (row.voucherNumber || "").trim();
  const type = row.typeLabel.trim();
  if (raw.toLowerCase() === type.toLowerCase()) {
    return null;
  }
  if (voucher && raw.toLowerCase().includes(voucher.toLowerCase())) {
    const residual = raw
      .replace(new RegExp(voucher.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "")
      .replace(
        /^(payable for|receivable for|payment on|receipt on|payment on dana purchase|payment on waste purchase|dana purchase|waste\s*\/?\s*plastic purchase|bag sale invoice|dana sale invoice|sale invoice(?:\s*\(bags \+ dana\))?|customer payment|supplier payment|payroll payment|payroll)\s*/i,
        "",
      )
      .replace(/^[\s\-–—:()]+|[\s\-–—:()]+$/g, "")
      .trim();
    if (!residual || residual.length < 3) {
      return null;
    }
    return residual;
  }
  if (
    /^(payable|receivable|payment|receipt|customer payment|supplier payment|dana purchase|waste|payroll)\b/i.test(
      raw,
    )
  ) {
    return null;
  }
  return raw;
}

export function PeopleKhataStatementMysql({ person, generatedAt, statement, accounts, filters }: Props) {
  const side = (filters.side as SideFilter) || "all";
  const from = filters.from || "";
  const to = filters.to || "";
  const isFilteredSide = side !== "all";
  const hasDateFilter = Boolean(statement.filters.from || statement.filters.to);
  const totals = statement.filteredTotals;
  const closing = statement.closing;
  const netPosition = Math.round((closing.supplierPayable - closing.customerReceivable) * 100) / 100;

  const pdfBasename = khataStatementPdfBasename(person.name);

  // Keep document.title exact (no app-name suffix) so Save as PDF suggests Person - DD-MM-YYYY.pdf
  useEffect(() => {
    document.title = pdfBasename;
  }, [pdfBasename]);

  const applyFilters = (patch: Partial<{ side: string; from: string; to: string }>) => {
    const next = {
      side: patch.side ?? side,
      from: patch.from ?? from,
      to: patch.to ?? to,
    };
    router.get(`/people/khata/${person.id}/statement`, next, {
      preserveState: true,
      replace: true,
    });
  };

  return (
    <ListingPage
      className="khata-statement-page"
      title="Khata Statement"
      description={`${person.name} — printable A4 ledger statement.`}
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Khata", href: "/people/khata" },
        { label: person.name },
      ]}
      actions={
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <OutlineButton href={`/people/khata?person=${person.id}`}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to Khata
          </OutlineButton>
          <PrimaryButton type="button" onClick={() => printKhataStatement(person.name)}>
            <Printer className="h-4 w-4" aria-hidden />
            Print A4
          </PrimaryButton>
        </div>
      }
      filters={
        <div className="khata-statement-filters flex flex-wrap items-end gap-3 print:hidden">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Transaction side">
            {SIDE_OPTIONS.map((option) => (
              <OutlineButton
                key={option.id}
                type="button"
                size="sm"
                className={side === option.id ? "is-active" : undefined}
                aria-pressed={side === option.id}
                onClick={() => applyFilters({ side: option.id })}
              >
                {option.label}
              </OutlineButton>
            ))}
          </div>
          <Field label="From date" htmlFor="khata-stmt-from">
            <Input
              id="khata-stmt-from"
              type="date"
              value={from}
              onChange={(event) => applyFilters({ from: event.target.value })}
            />
          </Field>
          <Field label="To date" htmlFor="khata-stmt-to">
            <Input
              id="khata-stmt-to"
              type="date"
              value={to}
              onChange={(event) => applyFilters({ to: event.target.value })}
            />
          </Field>
          {from || to ? (
            <OutlineButton type="button" size="sm" onClick={() => applyFilters({ from: "", to: "" })}>
              Clear dates
            </OutlineButton>
          ) : null}
        </div>
      }
    >
      <div className="khata-statement-print report-print-area">
        <header className="khata-statement-header">
          <div className="khata-statement-branding">
            <img
              className="khata-statement-logo"
              src={brandLogoSrc()}
              alt={BRAND_NAME}
              width={BRAND_LOGO_WIDTH}
              height={BRAND_LOGO_HEIGHT}
              decoding="sync"
              fetchPriority="high"
            />
            <div className="khata-statement-branding-text">
              <p className="khata-statement-brand">{BRAND_NAME}</p>
              <h1 className="khata-statement-title">KHATA STATEMENT</h1>
              <p className="khata-statement-person">{person.name}</p>
              {person.phone ? <p className="khata-statement-contact">{person.phone}</p> : null}
            </div>
          </div>
          <div className="khata-statement-meta">
            <p>{periodLabel(statement.filters.from, statement.filters.to, generatedAt)}</p>
            {isFilteredSide ? <p>Showing: {statement.filters.sideLabel}</p> : null}
            <p className="khata-statement-generated">Generated {generatedAt}</p>
          </div>
        </header>

        <section className="khata-statement-balances" aria-label="Account balances">
          <div className="khata-statement-balance-card">
            <p className="khata-statement-balance-label">Customer Receivable</p>
            <p className="khata-statement-balance-value">{formatPkr(accounts.customer.receivable)}</p>
            <p className="khata-statement-balance-hint">Current outstanding</p>
          </div>
          <div className="khata-statement-balance-card">
            <p className="khata-statement-balance-label">Supplier Payable</p>
            <p className="khata-statement-balance-value">{formatPkr(accounts.supplier.payable)}</p>
            <p className="khata-statement-balance-hint">Current outstanding</p>
          </div>
        </section>

        <section className="khata-statement-period" aria-label="Period summary">
          <div className="khata-statement-period-row">
            <span>
              Period debit <strong>{formatPkr(totals.debit)}</strong>
            </span>
            <span>
              Period credit <strong>{formatPkr(totals.credit)}</strong>
            </span>
            <span>
              Transactions <strong>{totals.count}</strong>
            </span>
          </div>
          {hasDateFilter ? (
            <p className="khata-statement-opening">
              Opening — receivable {formatPkr(statement.opening.customerReceivable)}, payable{" "}
              {formatPkr(statement.opening.supplierPayable)}
            </p>
          ) : null}
          {isFilteredSide ? (
            <p className="khata-statement-note">
              Debit/credit totals are for {statement.filters.sideLabel.toLowerCase()} rows only
              {hasDateFilter ? " in the selected dates" : ""}.
            </p>
          ) : null}
        </section>

        <section className="khata-statement-table-wrap">
          <Table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Voucher</th>
                <th>Transaction</th>
                <th className="text-right">Debit</th>
                <th className="text-right">Credit</th>
              </tr>
            </thead>
            <tbody>
              {statement.transactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-brand-muted">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                statement.transactions.map((row) => {
                  const detail = usefulDetail(row);
                  return (
                    <tr key={row.id}>
                      <td>{formatDisplayDate(row.date)}</td>
                      <td>{row.voucherNumber || "—"}</td>
                      <td>
                        <span className="khata-statement-tx">{row.typeLabel}</span>
                        {detail ? <span className="khata-statement-tx-detail">{detail}</span> : null}
                      </td>
                      <td className="text-right tabular-nums">{moneyCell(row.debit)}</td>
                      <td className="text-right tabular-nums">{moneyCell(row.credit)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="khata-statement-total-row">
                <td colSpan={3} className="khata-statement-total-label">
                  TOTAL — {totals.count} transaction{totals.count === 1 ? "" : "s"}
                  {isFilteredSide ? ` (${statement.filters.sideLabel})` : ""}
                </td>
                <td className="text-right tabular-nums khata-statement-total-amount">
                  {formatPkr(totals.debit)}
                </td>
                <td className="text-right tabular-nums khata-statement-total-amount">
                  {formatPkr(totals.credit)}
                </td>
              </tr>
            </tfoot>
          </Table>
        </section>

        <section className="khata-statement-closing" aria-label="Closing balances">
          <div className="khata-statement-closing-grid">
            <div>
              <span className="khata-statement-closing-label">Closing Customer Receivable</span>
              <strong className="tabular-nums">{formatPkr(closing.customerReceivable)}</strong>
            </div>
            <div>
              <span className="khata-statement-closing-label">Closing Supplier Payable</span>
              <strong className="tabular-nums">{formatPkr(closing.supplierPayable)}</strong>
            </div>
            <div className="khata-statement-net">
              <span className="khata-statement-closing-label">Net position (info only)</span>
              <strong className="tabular-nums">{formatPkr(netPosition)}</strong>
              <span className="khata-statement-note">Supplier payable − customer receivable. Accounts are not merged.</span>
            </div>
          </div>
        </section>

        <footer className="khata-statement-footer print:hidden">
          <p>
            <Link href={`/people/khata?person=${person.id}`} className="text-brand-emerald hover:underline">
              Return to {person.name}&apos;s Khata
            </Link>
          </p>
        </footer>

        <div className="khata-statement-page-footer" aria-hidden>
          <span>
            {BRAND_NAME} — {person.name} — {generatedAt}
          </span>
          <span className="khata-statement-page-number" />
        </div>
      </div>
    </ListingPage>
  );
}
