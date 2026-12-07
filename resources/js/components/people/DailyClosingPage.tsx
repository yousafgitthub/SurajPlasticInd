import { Link, router, useForm, usePage } from "@inertiajs/react";
import { Printer } from "lucide-react";
import { useState } from "react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  Badge,
  ConfirmationDialog,
  DataTable,
  Field,
  FilterSelect,
  Input,
  NumericInput,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  SummaryCard,
  Textarea,
} from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import { downloadReportCsv, downloadReportPdf } from "@/lib/reportDownload";

type CashLine = {
  type: string;
  date: string;
  number: string;
  person: string;
  amount: number;
  method: string;
  href: string;
};

type Report = {
  date: string;
  account: { id: number; name: string; kind: string; code: string };
  status: string;
  generation: number | null;
  closingId: number | null;
  opening: { balance: number; source: string; previousDate: string | null; warning: string | null };
  received: number;
  paid: number;
  expectedClosing: number;
  actualClosing: number | null;
  difference: number | null;
  differenceLabel: string | null;
  differenceReason: string | null;
  closedBy: string | null;
  closedAt: string | null;
  cashIn: CashLine[];
  cashOut: CashLine[];
  operations: {
    raw: { receivedKg: number; purchaseAmount: number; supplierPayments: number };
    dana: { producedKg: number; rawConsumedKg: number; wasteConsumedKg: number };
    bags: { producedKg: number; shoppingKg: number; rollKg: number; danaConsumedKg: number; wasteGeneratedKg: number };
    sales: { invoiceCount: number; invoicedKg: number; invoicedAmount: number; deliveredKg: number; pendingOrders: number };
    payroll: { dailyPaid: number; monthlyPaid: number; totalPaid: number };
  };
  missingNotes: string[];
  canClose: boolean;
  canReopen: boolean;
  frozen: boolean;
  accounts: { id: number; name: string; kind: string; code: string }[];
  audits: { id: number; action: string; reason: string | null; performedBy: string | null; performedAt: string | null }[];
};

const statusLabel: Record<string, string> = {
  not_closed: "Not Closed",
  draft: "Draft",
  closed: "Closed",
  reopened: "Reopened",
};

function statusVariant(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "closed") return "success";
  if (status === "reopened") return "warning";
  if (status === "draft") return "info";
  return "neutral";
}

function differenceTone(label: string | null): "emerald" | "danger" | "warning" | "default" {
  if (label === "Balanced") return "emerald";
  if (label === "Cash Short") return "danger";
  if (label === "Cash Excess") return "warning";
  return "default";
}

export function DailyClosingPage({ report }: { report: Report }) {
  const user = (usePage().props as { auth?: { user?: { role?: string } } }).auth?.user;
  const isAdmin = user?.role === "admin";
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);

  const form = useForm({
    business_date: report.date,
    cash_account_id: report.account.id,
    opening_balance: report.opening.balance,
    actual_closing_balance: report.actualClosing ?? "",
    difference_reason: report.differenceReason ?? "",
    reason: "",
  });

  const visit = (date: string, accountId: number) => {
    router.get("/people/daily-closing", { date, cash_account_id: String(accountId) }, { preserveState: false });
  };

  const actualNumber = form.data.actual_closing_balance === "" ? null : Number(form.data.actual_closing_balance);
  const liveDifference = actualNumber === null || Number.isNaN(actualNumber) ? null : actualNumber - report.expectedClosing;
  const liveLabel = liveDifference === null ? null : Math.abs(liveDifference) < 0.01 ? "Balanced" : liveDifference < 0 ? "Cash Short" : "Cash Excess";
  const needsReason = liveDifference !== null && Math.abs(liveDifference) >= 0.01;
  const allowOpeningEdit = !report.frozen && (report.opening.source === "configured" || report.opening.source === "missing");

  const exportPayload = {
    fileName: `daily-closing-${report.account.code}-${report.date}`,
    title: `Daily Closing — ${report.account.name}`,
    range: { from: report.date, to: report.date },
    headers: ["Line", "Amount (PKR)"],
    rows: [
      ["Opening cash", formatRs(report.opening.balance)],
      ["Cash received", formatRs(report.received)],
      ["Cash paid", formatRs(report.paid)],
      ["Expected closing", formatRs(report.expectedClosing)],
      ["Actual counted", formatRs(actualNumber ?? report.actualClosing ?? 0)],
      ["Difference", formatRs(liveDifference ?? report.difference ?? 0)],
    ],
    totalRow: ["Status", statusLabel[report.status] ?? report.status],
  };

  return (
    <ListingPage
      title="Daily Closing"
      description="Count factory cash, review the day's work, and keep a permanent closing record from posted MySQL transactions."
      breadcrumbs={[{ label: "People & Finance" }, { label: "Daily Closing" }]}
      actions={
        <div className="flex flex-wrap gap-2">
          <OutlineButton href="/people/daily-closing/history">History</OutlineButton>
          <OutlineButton type="button" onClick={() => downloadReportCsv(exportPayload)}>
            CSV
          </OutlineButton>
          <OutlineButton type="button" onClick={() => downloadReportPdf(exportPayload)}>
            PDF
          </OutlineButton>
          <OutlineButton type="button" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden />
            Print
          </OutlineButton>
        </div>
      }
      filters={
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Business date" htmlFor="closing-date">
            <Input
              id="closing-date"
              type="date"
              value={report.date}
              onChange={(event) => visit(event.target.value, report.account.id)}
            />
          </Field>
          <FilterSelect label="Account" value={String(report.account.id)} onChange={(event) => visit(report.date, Number(event.target.value))}>
            {report.accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </FilterSelect>
        </div>
      }
      summaries={
        <>
          <SummaryCard label="Status" value={<Badge variant={statusVariant(report.status)}>{statusLabel[report.status] ?? report.status}</Badge>} />
          <SummaryCard label="Opening cash" value={formatRs(report.opening.balance)} />
          <SummaryCard label="Cash received" value={<span className="text-brand-blue">{formatRs(report.received)}</span>} tone="blue" />
          <SummaryCard label="Cash paid" value={<span className="text-brand-danger">{formatRs(report.paid)}</span>} tone="danger" />
          <SummaryCard label="Expected closing" value={formatRs(report.expectedClosing)} />
          <SummaryCard
            label="Actual counted"
            value={formatRs(actualNumber ?? report.actualClosing ?? 0)}
            hint={report.actualClosing === null && actualNumber === null ? "Not entered" : undefined}
          />
          <SummaryCard
            label="Difference"
            value={<span className={liveLabel === "Cash Short" ? "text-brand-danger" : liveLabel === "Cash Excess" ? "text-brand-warning" : "text-brand-emerald"}>{formatRs(liveDifference ?? report.difference ?? 0)}</span>}
            hint={liveLabel ?? report.differenceLabel ?? undefined}
            tone={differenceTone(liveLabel ?? report.differenceLabel)}
          />
          <SummaryCard label="Account" value={report.account.name} hint={report.account.kind === "cash" ? "Physical cash" : "Bank / digital"} />
        </>
      }
    >
      <div className="report-print-area space-y-4">
        {report.opening.warning ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{report.opening.warning}</div>
        ) : null}
        {report.frozen ? (
          <p className="text-sm text-brand-muted">
            Closed by {report.closedBy ?? "—"} at {report.closedAt ?? "—"}. Figures below are the saved snapshot.
          </p>
        ) : null}

        <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
          <h2 className="mb-3 text-sm font-semibold text-brand-text">Cash count</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {allowOpeningEdit ? (
              <Field label="Opening cash" htmlFor="opening_balance" hint="Used only when there is no previous closing.">
                <NumericInput
                  id="opening_balance"
                  value={form.data.opening_balance}
                  onChange={(event) => form.setData("opening_balance", event.target.value === "" ? 0 : Number(event.target.value))}
                  disabled={report.frozen}
                />
              </Field>
            ) : (
              <p className="text-sm">
                Opening from {report.opening.previousDate ?? "configured balance"}
                <span className="block font-semibold tabular-nums">{formatRs(report.opening.balance)}</span>
              </p>
            )}
            <Field label="Actual counted cash" htmlFor="actual_closing_balance" required>
              <NumericInput
                id="actual_closing_balance"
                value={form.data.actual_closing_balance}
                onChange={(event) => form.setData("actual_closing_balance", event.target.value)}
                disabled={report.frozen}
              />
            </Field>
            <Field
              label="Difference explanation"
              htmlFor="difference_reason"
              hint={needsReason ? "Required when cash is short or excess." : "Optional when balanced."}
              className="sm:col-span-2"
            >
              <Textarea
                id="difference_reason"
                rows={2}
                value={form.data.difference_reason}
                onChange={(event) => form.setData("difference_reason", event.target.value)}
                disabled={report.frozen}
              />
            </Field>
          </div>
          {form.errors.form ? <p className="mt-3 text-sm text-brand-danger">{form.errors.form}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {report.canClose ? (
              <>
                <SecondaryButton type="button" disabled={form.processing} onClick={() => form.post("/people/daily-closing")}>
                  Save draft
                </SecondaryButton>
                <PrimaryButton type="button" disabled={form.processing || actualNumber === null} onClick={() => setCloseOpen(true)}>
                  Close day
                </PrimaryButton>
              </>
            ) : null}
            {report.canReopen && isAdmin && report.closingId ? (
              <>
                <Field label="Reopening reason" htmlFor="reopen_reason" required className="w-full sm:col-span-2">
                  <Textarea id="reopen_reason" rows={2} value={form.data.reason} onChange={(event) => form.setData("reason", event.target.value)} />
                </Field>
                <OutlineButton type="button" onClick={() => setReopenOpen(true)} disabled={!form.data.reason.trim()}>
                  Reopen day
                </OutlineButton>
              </>
            ) : null}
          </div>
        </section>

        <CashSection
          title="Cash received"
          totalLabel="Total received"
          rows={report.cashIn}
          empty="No cash received on this date"
          amountClass="text-brand-blue"
        />
        <CashSection
          title="Cash paid"
          totalLabel="Total paid"
          rows={report.cashOut}
          empty="No cash paid on this date"
          amountClass="text-brand-danger"
        />

        <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
          <h2 className="mb-3 text-sm font-semibold text-brand-text">Factory operations</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <OpBlock title="Raw material" items={[
              ["Received", `${formatKg(report.operations.raw.receivedKg)} KG`],
              ["Purchases", formatRs(report.operations.raw.purchaseAmount)],
              ["Supplier payments", formatRs(report.operations.raw.supplierPayments)],
            ]} />
            <OpBlock title="Dana production" items={[
              ["Produced", `${formatKg(report.operations.dana.producedKg)} KG`],
              ["Raw consumed", `${formatKg(report.operations.dana.rawConsumedKg)} KG`],
              ["Waste consumed", `${formatKg(report.operations.dana.wasteConsumedKg)} KG`],
            ]} />
            <OpBlock title="Bag production" items={[
              ["Finished", `${formatKg(report.operations.bags.producedKg)} KG`],
              ["Shopping bags", `${formatKg(report.operations.bags.shoppingKg)} KG`],
              ["Roll bags", `${formatKg(report.operations.bags.rollKg)} KG`],
              ["Dana consumed", `${formatKg(report.operations.bags.danaConsumedKg)} KG`],
              ["Waste generated", `${formatKg(report.operations.bags.wasteGeneratedKg)} KG`],
            ]} />
            <OpBlock title="Sales" items={[
              ["Invoices", String(report.operations.sales.invoiceCount)],
              ["Invoiced", `${formatKg(report.operations.sales.invoicedKg)} KG`],
              ["Invoice amount", formatRs(report.operations.sales.invoicedAmount)],
              ["Delivered", `${formatKg(report.operations.sales.deliveredKg)} KG`],
              ["Pending orders", String(report.operations.sales.pendingOrders)],
            ]} />
            <OpBlock title="Payroll paid" items={[
              ["Daily wages", formatRs(report.operations.payroll.dailyPaid)],
              ["Monthly salary", formatRs(report.operations.payroll.monthlyPaid)],
              ["Total paid", formatRs(report.operations.payroll.totalPaid)],
            ]} />
          </div>
        </section>

        {report.audits.length > 0 ? (
          <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
            <h2 className="mb-3 text-sm font-semibold text-brand-text">Audit trail</h2>
            <ul className="space-y-1 text-sm">
              {report.audits.map((audit) => (
                <li key={audit.id}>
                  <span className="font-medium capitalize">{audit.action.replace("_", " ")}</span>
                  {audit.performedBy ? ` · ${audit.performedBy}` : ""} {audit.performedAt ? ` · ${audit.performedAt}` : ""}
                  {audit.reason ? ` — ${audit.reason}` : ""}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <ul className="list-disc space-y-1 pl-5 text-sm text-brand-muted">
          {report.missingNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>

      <ConfirmationDialog
        open={closeOpen}
        title="Close this business day?"
        description="The cash snapshot will be saved and money documents for this date cannot be changed until an administrator reopens the day."
        confirmLabel="Close day"
        tone="primary"
        busy={form.processing}
        onCancel={() => setCloseOpen(false)}
        onConfirm={() => {
          form.post("/people/daily-closing/close", { onFinish: () => setCloseOpen(false) });
        }}
      />
      <ConfirmationDialog
        open={reopenOpen}
        title="Reopen this closed day?"
        description="The existing closing stays in history. Enter a reason, then close again after any corrections."
        confirmLabel="Reopen"
        tone="danger"
        busy={form.processing}
        onCancel={() => setReopenOpen(false)}
        onConfirm={() => {
          if (!report.closingId) return;
          form.post(`/people/daily-closing/${report.closingId}/reopen`, { onFinish: () => setReopenOpen(false) });
        }}
      />
    </ListingPage>
  );
}

function sumCashRows(rows: CashLine[]) {
  return rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
}

function CashSection({
  title,
  totalLabel,
  rows,
  empty,
  amountClass,
}: {
  title: string;
  totalLabel: string;
  rows: CashLine[];
  empty: string;
  amountClass: string;
}) {
  return (
    <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
      <header className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-semibold text-brand-text">{title}</h2>
        <div className="self-end text-right sm:self-auto">
          <p className="text-xs font-medium text-brand-muted">{totalLabel}</p>
          <p className={`text-lg font-semibold tabular-nums ${amountClass}`}>{formatRs(sumCashRows(rows))}</p>
        </div>
      </header>
      <CashTable rows={rows} empty={empty} />
    </section>
  );
}

function CashTable({ rows, empty }: { rows: CashLine[]; empty: string }) {
  return (
    <DataTable
      columns={[
        { id: "number", header: "Document", cell: (row) => <Link href={row.href} className="font-semibold text-brand-emerald hover:underline">{row.number}</Link> },
        { id: "person", header: "Person / category", cell: (row) => row.person },
        { id: "method", header: "Method", cell: (row) => row.method },
        { id: "amount", header: "Amount", align: "right", cell: (row) => formatRs(row.amount) },
      ]}
      rows={rows}
      rowKey={(row) => `${row.type}-${row.number}`}
      emptyTitle={empty}
    />
  );
}

function OpBlock({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-muted">{title}</p>
      <dl className="space-y-1 text-sm">
        {items.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-brand-muted">{label}</dt>
            <dd className="tabular-nums font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
