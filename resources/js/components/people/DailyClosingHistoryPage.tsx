import { router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, DateRangeFilter, FilterSelect, OutlineButton, type Column } from "@/components/ui";
import { formatDisplayDate, formatRs } from "@/lib/format";
import { t } from "@/lib/labels";
import { downloadReportCsv, downloadReportExcel, downloadReportPdf } from "@/lib/reportDownload";

type Row = {
  id: number;
  date: string;
  accountName: string;
  accountId: number;
  generation: number;
  opening: number;
  received: number;
  paid: number;
  expected: number;
  actual: number;
  difference: number;
  status: string;
  closedBy: string | null;
};

type History = {
  rows: Row[];
  accounts: { id: number; name: string; kind: string; code: string }[];
  filters: { from: string | null; to: string | null; cash_account_id: number | null };
};

export function DailyClosingHistoryPage({ history }: { history: History }) {
  const visit = (patch: Record<string, string>) => {
    router.get("/people/daily-closing/history", { ...history.filters, ...patch }, { preserveState: true, replace: true });
  };

  const exportPayload = {
    fileName: "daily-closing-history",
    title: t("dailyClosingHistory"),
    headers: [t("date"), t("account"), t("opening"), t("received"), t("paid"), t("expectedClosing"), t("actualCounted"), t("difference"), t("status")],
    rows: history.rows.map((row) => [
      row.date,
      row.accountName,
      formatRs(row.opening),
      formatRs(row.received),
      formatRs(row.paid),
      formatRs(row.expected),
      formatRs(row.actual),
      formatRs(row.difference),
      row.status === "closed" ? t("closed") : row.status,
    ]),
  };

  const columns: Column<Row>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (row) => (
        <a className="font-semibold text-brand-emerald hover:underline" href={`/people/daily-closing?date=${row.date}&cash_account_id=${row.accountId}`}>
          {formatDisplayDate(row.date)}
        </a>
      ),
    },
    { id: "account", header: t("account"), cell: (row) => row.accountName },
    { id: "opening", header: t("opening"), align: "right", cell: (row) => formatRs(row.opening) },
    { id: "received", header: t("received"), align: "right", cell: (row) => formatRs(row.received) },
    { id: "paid", header: t("paid"), align: "right", cell: (row) => formatRs(row.paid) },
    { id: "expected", header: t("expectedClosing"), align: "right", cell: (row) => formatRs(row.expected) },
    { id: "actual", header: t("actualCounted"), align: "right", cell: (row) => formatRs(row.actual) },
    {
      id: "diff",
      header: t("difference"),
      align: "right",
      cell: (row) => (
        <span className={row.difference < 0 ? "text-brand-danger" : row.difference > 0 ? "text-brand-warning" : "text-brand-emerald"}>
          {formatRs(row.difference)}
        </span>
      ),
    },
    { id: "status", header: t("status"), cell: (row) => (row.generation > 1 ? t("closedRevision").replace("{n}", String(row.generation)) : t("closed")) },
  ];

  return (
    <ListingPage
      title={t("dailyClosingHistory")}
      description={t("dailyClosingHistoryHelp")}
      breadcrumbs={[{ label: t("home"), href: "/" }, { label: t("dailyClosing"), href: "/people/daily-closing" }, { label: t("history") }]}
      actions={
        <div className="flex flex-wrap gap-2">
          <OutlineButton href="/people/daily-closing">{t("today")}</OutlineButton>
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
            {t("print")}
          </OutlineButton>
        </div>
      }
      filters={
        <div className="flex flex-wrap items-end gap-3">
          <DateRangeFilter
            value={{ from: history.filters.from ?? "", to: history.filters.to ?? "" }}
            onChange={(range) => visit({ from: range.from, to: range.to, cash_account_id: history.filters.cash_account_id ? String(history.filters.cash_account_id) : "" })}
          />
          <FilterSelect
            label={t("account")}
            value={history.filters.cash_account_id ? String(history.filters.cash_account_id) : ""}
            onChange={(event) => visit({ cash_account_id: event.target.value })}
          >
            <option value="">{t("allAccounts")}</option>
            {history.accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </FilterSelect>
        </div>
      }
    >
      <div className="report-print-area">
        <DataTable
          columns={columns}
          rows={history.rows}
          rowKey={(row) => String(row.id)}
          emptyTitle={t("noClosedDays")}
          emptyDescription={t("closeDayThenHistory")}
        />
      </div>
    </ListingPage>
  );
}
