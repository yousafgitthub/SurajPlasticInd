import { Link, router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  DataTable,
  DateRangeFilter,
  FilterBar,
  FilterSelect,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SearchInput,
  StatusBadge,
  statusLabel,
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatRs } from "@/lib/format";
import { t } from "@/lib/labels";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type PayrollRow = {
  id: number;
  number: string;
  date: string;
  person_id: number;
  person: { id: number; name: string } | null;
  amount: number;
  paid_amount: number;
  outstanding_amount: number;
  status: string;
};

type PersonOption = { id: number; name: string; phone?: string };

type Props = {
  payrolls: LaravelPaginator<PayrollRow>;
  summaries: { postedCount: number; postedAmount: number; outstanding: number };
  filters: Record<string, string | undefined>;
  people: PersonOption[];
};

export function PayrollListMysql({ payrolls, summaries, filters, people }: Props) {
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/people/payroll", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<PayrollRow>[] = [
    {
      id: "number",
      header: t("payroll"),
      cell: (row) => (
        <Link href={`/people/payroll/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
    {
      id: "person",
      header: t("worker"),
      cell: (row) =>
        row.person ? (
          <Link href={`/people/khata?person=${row.person.id}`} className="hover:underline">
            {row.person.name}
          </Link>
        ) : (
          "—"
        ),
    },
    { id: "amount", header: t("amount"), align: "right", cell: (row) => formatRs(row.amount) },
    { id: "paid", header: t("paid"), align: "right", cell: (row) => formatRs(row.paid_amount) },
    { id: "remaining", header: t("stillToPay"), align: "right", cell: (row) => formatRs(row.outstanding_amount) },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title={t("payroll")}
      description={t("payrollHelp")}
      breadcrumbs={[{ label: t("home"), href: "/" }, { label: t("peopleAndFinance") }, { label: t("payroll") }]}
      exportPayload={{
        fileName: "payroll",
        title: t("payroll"),
        headers: [t("payroll"), t("date"), t("worker"), t("amount"), t("paid"), t("stillToPay"), t("status")],
        rows: payrolls.data.map((row) => [
          row.number,
          row.date,
          row.person?.name ?? "—",
          row.amount,
          row.paid_amount,
          row.outstanding_amount,
          statusLabel(row.status),
        ]),
      }}
      actions={<PrimaryButton href="/people/payroll/new">{t("newPayroll")}</PrimaryButton>}
      summaries={
        <>
          <SummaryCard label={t("confirmedRuns")} value={String(summaries.postedCount)} />
          <SummaryCard label={t("confirmedAmount")} value={formatRs(summaries.postedAmount)} />
          <SummaryCard label={t("stillToPay")} value={formatRs(summaries.outstanding)} />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            onSubmit={(value) => applyFilters({ q: value })}
            placeholder={t("searchWorkerOrNumber")}
          />
          <FilterSelect
            label={t("worker")}
            value={filters.person_id ?? ""}
            onChange={(event) => applyFilters({ person_id: event.target.value })}
          >
            <option value="">{t("allWorkers")}</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t("status")}
            value={filters.status ?? ""}
            onChange={(event) => applyFilters({ status: event.target.value })}
          >
            <option value="">{t("all")}</option>
            <option value="draft">{t("draft")}</option>
            <option value="posted">{t("confirmed")}</option>
            <option value="cancelled">{t("cancelled")}</option>
          </FilterSelect>
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(range) => applyFilters({ from: range.from, to: range.to })}
          />
        </FilterBar>
      }
      footer={
        <Pagination
          page={payrolls.current_page}
          pageSize={payrolls.per_page}
          total={payrolls.total}
          onPageChange={(page) => router.get("/people/payroll", { ...filters, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <DataTable
        columns={columns}
        rows={payrolls.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noPayroll")}
        emptyDescription={t("noPayrollHelp")}
        emptyAction={
          <PrimaryButton href="/people/payroll/new" size="sm">
            {t("newPayroll")}
          </PrimaryButton>
        }
      />
      <p className="mt-3 text-sm text-brand-muted">
        {t("workersSameAsDana")}{" "}
        <OutlineButton href="/people/operators" size="sm">
          {t("workerList")}
        </OutlineButton>
      </p>
    </ListingPage>
  );
}
