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
import { simpleFieldError } from "@/lib/simpleFieldError";
import { t } from "@/lib/labels";
import { translateSystemMessage } from "@/lib/systemMessages";
import { downloadReportCsv, downloadReportExcel, downloadReportPdf } from "@/lib/reportDownload";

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

function closingStatusLabel(status: string): string {
  if (status === "draft") return t("draft");
  if (status === "not_closed") return t("notClosed");
  if (status === "closed") return t("closed");
  if (status === "reopened") return t("reopened");
  return status;
}

function statusVariant(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "closed") return "success";
  if (status === "reopened") return "warning";
  if (status === "draft") return "info";
  return "neutral";
}

function displayDifferenceLabel(label: string | null): string | undefined {
  if (!label) return undefined;
  if (label === "Balanced" || label === t("balanced")) return t("balanced");
  if (label === "Cash Short" || label === t("cashShort")) return t("cashShort");
  if (label === "Cash Excess" || label === t("cashExcess")) return t("cashExcess");
  return label;
}

function differenceTone(label: string | null): "emerald" | "danger" | "warning" | "default" {
  if (label === "Balanced" || label === t("balanced")) return "emerald";
  if (label === "Cash Short" || label === t("cashShort")) return "danger";
  if (label === "Cash Excess" || label === t("cashExcess")) return "warning";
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
  const liveLabel = liveDifference === null ? null : Math.abs(liveDifference) < 0.01 ? t("balanced") : liveDifference < 0 ? t("cashShort") : t("cashExcess");
  const needsReason = liveDifference !== null && Math.abs(liveDifference) >= 0.01;
  const allowOpeningEdit = !report.frozen && (report.opening.source === "configured" || report.opening.source === "missing");

  const exportPayload = {
    fileName: `daily-closing-${report.account.code}-${report.date}`,
    title: `${t("dailyClosing")} — ${report.account.name}`,
    range: { from: report.date, to: report.date },
    headers: [t("line"), t("amount")],
    rows: [
      [t("openingCash"), formatRs(report.opening.balance)],
      [t("cashReceived"), formatRs(report.received)],
      [t("cashPaid"), formatRs(report.paid)],
      [t("expectedClosing"), formatRs(report.expectedClosing)],
      [t("actualCounted"), formatRs(actualNumber ?? report.actualClosing ?? 0)],
      [t("difference"), formatRs(liveDifference ?? report.difference ?? 0)],
    ],
    totalRow: [t("status"), closingStatusLabel(report.status)],
  };

  return (
    <ListingPage
      title={t("dailyClosing")}
      description={t("dailyClosingHelp")}
      breadcrumbs={[{ label: t("home"), href: "/" }, { label: t("peopleAndFinance") }, { label: t("dailyClosing") }]}
      actions={
        <div className="flex flex-wrap gap-2">
          <OutlineButton href="/people/daily-closing/history">{t("history")}</OutlineButton>
          <OutlineButton type="button" onClick={() => downloadReportExcel(exportPayload)}>
            {t("excel")}
          </OutlineButton>
          <OutlineButton type="button" onClick={() => downloadReportCsv(exportPayload)}>
            {t("csv")}
          </OutlineButton>
          <OutlineButton type="button" onClick={() => downloadReportPdf(exportPayload)}>
            {t("pdf")}
          </OutlineButton>
          <OutlineButton type="button" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden />
            {t("print")}
          </OutlineButton>
        </div>
      }
      filters={
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t("businessDate")} htmlFor="closing-date">
            <Input
              id="closing-date"
              type="date"
              value={report.date}
              onChange={(event) => visit(event.target.value, report.account.id)}
            />
          </Field>
          <FilterSelect label={t("account")} value={String(report.account.id)} onChange={(event) => visit(report.date, Number(event.target.value))}>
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
          <SummaryCard label={t("status")} value={<Badge variant={statusVariant(report.status)}>{closingStatusLabel(report.status)}</Badge>} />
          <SummaryCard label={t("openingCash")} value={formatRs(report.opening.balance)} />
          <SummaryCard label={t("cashReceived")} value={<span className="text-brand-success">{formatRs(report.received)}</span>} tone="emerald" />
          <SummaryCard label={t("cashPaid")} value={<span className="text-brand-danger">{formatRs(report.paid)}</span>} tone="danger" />
          <SummaryCard label={t("expectedClosing")} value={formatRs(report.expectedClosing)} />
          <SummaryCard
            label={t("actualCounted")}
            value={formatRs(actualNumber ?? report.actualClosing ?? 0)}
            hint={report.actualClosing === null && actualNumber === null ? t("notEntered") : undefined}
          />
          <SummaryCard
            label={t("difference")}
            value={<span className={liveLabel === "Cash Short" ? "text-brand-danger" : liveLabel === "Cash Excess" ? "text-brand-warning" : "text-brand-emerald"}>{formatRs(liveDifference ?? report.difference ?? 0)}</span>}
            hint={liveLabel ?? displayDifferenceLabel(report.differenceLabel)}
            tone={differenceTone(liveLabel ?? report.differenceLabel)}
          />
          <SummaryCard label={t("account")} value={report.account.name} hint={report.account.kind === "cash" ? t("cash") : t("bank")} />
        </>
      }
    >
      <div className="report-print-area space-y-4">
        {report.opening.warning ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{translateSystemMessage(report.opening.warning)}</div>
        ) : null}
        {report.frozen ? (
          <p className="text-sm text-brand-muted">
            {t("closedBySnapshot").replace("{name}", report.closedBy ?? "—")} {report.closedAt ?? ""}
          </p>
        ) : null}

        <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
          <h2 className="mb-3 text-sm font-semibold text-brand-text">{t("cashCount")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {allowOpeningEdit ? (
              <Field label={t("openingCash")} htmlFor="opening_balance" hint={t("openingCashHint")} error={form.errors.opening_balance}>
                <NumericInput
                  id="opening_balance"
                  value={form.data.opening_balance}
                  onChange={(event) => form.setData("opening_balance", event.target.value === "" ? 0 : Number(event.target.value))}
                  disabled={report.frozen}
                />
              </Field>
            ) : (
              <p className="text-sm">
                {t("openingFrom")} {report.opening.previousDate ?? t("configuredBalance")}
                <span className="block font-semibold tabular-nums">{formatRs(report.opening.balance)}</span>
              </p>
            )}
            <Field label={t("actualCountedCash")} htmlFor="actual_closing_balance" required error={form.errors.actual_closing_balance}>
              <NumericInput
                id="actual_closing_balance"
                value={form.data.actual_closing_balance}
                onChange={(event) => form.setData("actual_closing_balance", event.target.value)}
                disabled={report.frozen}
              />
            </Field>
            <Field
              label={t("differenceExplanation")}
              htmlFor="difference_reason"
              hint={needsReason ? t("reasonRequiredCashDiff") : t("optional")}
              error={form.errors.difference_reason}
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
          {(form.errors as Record<string, string | undefined>).form ? (
            <p className="mt-3 text-sm text-brand-danger">{simpleFieldError((form.errors as Record<string, string | undefined>).form)}</p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {report.canClose ? (
              <>
                <SecondaryButton type="button" processing={form.processing} onClick={() => form.post("/people/daily-closing")}>
                  {t("saveForLater")}
                </SecondaryButton>
                <PrimaryButton type="button" processing={form.processing} disabled={actualNumber === null} onClick={() => setCloseOpen(true)}>
                  {t("closeDay")}
                </PrimaryButton>
              </>
            ) : null}
            {report.canReopen && isAdmin && report.closingId ? (
              <>
                <Field label={t("reopeningReason")} htmlFor="reopen_reason" required error={form.errors.reason} className="w-full sm:col-span-2">
                  <Textarea id="reopen_reason" rows={2} value={form.data.reason} onChange={(event) => form.setData("reason", event.target.value)} />
                </Field>
                <OutlineButton type="button" onClick={() => setReopenOpen(true)} disabled={!form.data.reason.trim() || form.processing}>
                  {t("reopenDay")}
                </OutlineButton>
              </>
            ) : null}
          </div>
        </section>

        <CashSection
          title={t("cashReceived")}
          totalLabel={t("total")}
          rows={report.cashIn}
          empty={t("noCashReceivedDate")}
          amountClass="text-brand-success"
        />
        <CashSection
          title={t("cashPaid")}
          totalLabel={t("totalPaid")}
          rows={report.cashOut}
          empty={t("noCashPaidDate")}
          amountClass="text-brand-danger"
        />

        <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
          <h2 className="mb-3 text-sm font-semibold text-brand-text">{t("factoryOperations")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <OpBlock title={t("rawMaterial")} items={[
              [t("received"), `${formatKg(report.operations.raw.receivedKg)} ${t("kg")}`],
              [t("purchases"), formatRs(report.operations.raw.purchaseAmount)],
              [t("supplierPayments"), formatRs(report.operations.raw.supplierPayments)],
            ]} />
            <OpBlock title={t("danaProduction")} items={[
              [t("produced"), `${formatKg(report.operations.dana.producedKg)} ${t("kg")}`],
              [t("rawConsumed"), `${formatKg(report.operations.dana.rawConsumedKg)} ${t("kg")}`],
              [t("wasteConsumed"), `${formatKg(report.operations.dana.wasteConsumedKg)} ${t("kg")}`],
            ]} />
            <OpBlock title={t("bagProduction")} items={[
              [t("finishedKg"), `${formatKg(report.operations.bags.producedKg)} ${t("kg")}`],
              [t("shoppingBags"), `${formatKg(report.operations.bags.shoppingKg)} ${t("kg")}`],
              [t("rollBags"), `${formatKg(report.operations.bags.rollKg)} ${t("kg")}`],
              [t("danaConsumed"), `${formatKg(report.operations.bags.danaConsumedKg)} ${t("kg")}`],
              [t("wasteGenerated"), `${formatKg(report.operations.bags.wasteGeneratedKg)} ${t("kg")}`],
            ]} />
            <OpBlock title={t("sales")} items={[
              [t("invoices"), String(report.operations.sales.invoiceCount)],
              [t("invoiced"), `${formatKg(report.operations.sales.invoicedKg)} ${t("kg")}`],
              [t("invoiceAmount"), formatRs(report.operations.sales.invoicedAmount)],
              [t("delivered"), `${formatKg(report.operations.sales.deliveredKg)} ${t("kg")}`],
              [t("pendingOrders"), String(report.operations.sales.pendingOrders)],
            ]} />
            <OpBlock title={t("payrollPaid")} items={[
              [t("dailyWages"), formatRs(report.operations.payroll.dailyPaid)],
              [t("monthlySalary"), formatRs(report.operations.payroll.monthlyPaid)],
              [t("totalPaid"), formatRs(report.operations.payroll.totalPaid)],
            ]} />
          </div>
        </section>

        {report.audits.length > 0 ? (
          <section className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
            <h2 className="mb-3 text-sm font-semibold text-brand-text">{t("auditTrail")}</h2>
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
            <li key={note}>{translateSystemMessage(note)}</li>
          ))}
        </ul>
      </div>

      <ConfirmationDialog
        open={closeOpen}
        title={t("closeThisDay")}
        description={t("closeThisDayHelp")}
        confirmLabel={t("closeDay")}
        tone="primary"
        busy={form.processing}
        onCancel={() => setCloseOpen(false)}
        onConfirm={() => {
          form.post("/people/daily-closing/close", { onFinish: () => setCloseOpen(false) });
        }}
      />
      <ConfirmationDialog
        open={reopenOpen}
        title={t("reopenThisDay")}
        description={t("reopenThisDayHelp")}
        confirmLabel={t("reopen")}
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
        { id: "number", header: t("document"), cell: (row) => <Link href={row.href} className="font-semibold text-brand-emerald hover:underline">{row.number}</Link> },
        { id: "person", header: t("personOrCategory"), cell: (row) => row.person },
        { id: "method", header: t("method"), cell: (row) => row.method },
        { id: "amount", header: t("amount"), align: "right", cell: (row) => formatRs(row.amount) },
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
