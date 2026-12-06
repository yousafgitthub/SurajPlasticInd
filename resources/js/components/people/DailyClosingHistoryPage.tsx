import { router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, DateRangeFilter, FilterSelect, OutlineButton, type Column } from "@/components/ui";
import { formatRs } from "@/lib/format";
import { downloadReportCsv, downloadReportPdf } from "@/lib/reportDownload";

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
    title: "Daily Closing History",
    headers: ["Date", "Account", "Opening", "Received", "Paid", "Expected", "Actual", "Difference", "Status"],
    rows: history.rows.map((row) => [
      row.date,
      row.accountName,
      formatRs(row.opening),
      formatRs(row.received),
      formatRs(row.paid),
      formatRs(row.expected),
      formatRs(row.actual),
      formatRs(row.difference),
      row.status,
    ]),
  };

  const columns: Column<Row>[] = [
    {
      id: "date",
      header: "Date",
      cell: (row) => (
        <a className="font-semibold text-brand-emerald hover:underline" href={`/people/daily-closing?date=${row.date}&cash_account_id=${row.accountId}`}>
          {row.date}
        </a>
      ),
    },
    { id: "account", header: "Account", cell: (row) => row.accountName },
    { id: "opening", header: "Opening", align: "right", cell: (row) => formatRs(row.opening) },
    { id: "received", header: "Received", align: "right", cell: (row) => formatRs(row.received) },
    { id: "paid", header: "Paid", align: "right", cell: (row) => formatRs(row.paid) },
    { id: "expected", header: "Expected", align: "right", cell: (row) => formatRs(row.expected) },
    { id: "actual", header: "Actual", align: "right", cell: (row) => formatRs(row.actual) },
    {
      id: "diff",
      header: "Difference",
      align: "right",
      cell: (row) => (
        <span className={row.difference < 0 ? "text-brand-danger" : row.difference > 0 ? "text-brand-warning" : "text-brand-emerald"}>
          {formatRs(row.difference)}
        </span>
      ),
    },
    { id: "status", header: "Status", cell: (row) => (row.generation > 1 ? `Closed (rev ${row.generation})` : "Closed") },
  ];

  return (
    <ListingPage
      title="Daily Closing History"
      description="Saved closing snapshots. Earlier generations stay after a day is reopened and closed again."
      breadcrumbs={[{ label: "Daily Closing", href: "/people/daily-closing" }, { label: "History" }]}
      actions={
        <div className="flex flex-wrap gap-2">
          <OutlineButton href="/people/daily-closing">Today</OutlineButton>
          <OutlineButton type="button" onClick={() => downloadReportCsv(exportPayload)}>
            CSV
          </OutlineButton>
          <OutlineButton type="button" onClick={() => downloadReportPdf(exportPayload)}>
            PDF
          </OutlineButton>
          <OutlineButton type="button" onClick={() => window.print()}>
            Print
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
            label="Account"
            value={history.filters.cash_account_id ? String(history.filters.cash_account_id) : ""}
            onChange={(event) => visit({ cash_account_id: event.target.value })}
          >
            <option value="">All accounts</option>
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
        <DataTable columns={columns} rows={history.rows} rowKey={(row) => String(row.id)} emptyTitle="No closed days in this range" />
      </div>
    </ListingPage>
  );
}
