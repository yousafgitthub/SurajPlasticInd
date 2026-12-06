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
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatRs } from "@/lib/format";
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
      header: "Payroll",
      cell: (row) => (
        <Link href={`/people/payroll/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.date },
    {
      id: "person",
      header: "Worker",
      cell: (row) =>
        row.person ? (
          <Link href={`/people/khata?person=${row.person.id}`} className="hover:underline">
            {row.person.name}
          </Link>
        ) : (
          "—"
        ),
    },
    { id: "amount", header: "Amount", align: "right", cell: (row) => formatRs(row.amount) },
    { id: "paid", header: "Paid", align: "right", cell: (row) => formatRs(row.paid_amount) },
    { id: "remaining", header: "Remaining", align: "right", cell: (row) => formatRs(row.outstanding_amount) },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title="Payroll"
      description="Pay a worker or operator. Posted payroll is one khata payable and one payment — it is not entered again as a sales payment."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "People & Finance" }, { label: "Payroll" }]}
      actions={<PrimaryButton href="/people/payroll/new">New payroll</PrimaryButton>}
      summaries={
        <>
          <SummaryCard label="Posted runs" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted amount" value={formatRs(summaries.postedAmount)} />
          <SummaryCard label="Remaining" value={formatRs(summaries.outstanding)} />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            onSubmit={(value) => applyFilters({ q: value })}
            placeholder="Search worker or number"
          />
          <FilterSelect
            label="Worker"
            value={filters.person_id ?? ""}
            onChange={(event) => applyFilters({ person_id: event.target.value })}
          >
            <option value="">All workers</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Status"
            value={filters.status ?? ""}
            onChange={(event) => applyFilters({ status: event.target.value })}
          >
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="cancelled">Cancelled</option>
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
      <DataTable columns={columns} rows={payrolls.data} rowKey={(row) => String(row.id)} emptyTitle="No payroll yet" />
      <p className="mt-3 text-sm text-brand-muted">
        Workers are the same people used in Dana production.{" "}
        <OutlineButton href="/people/operators" size="sm">
          Worker list
        </OutlineButton>
      </p>
    </ListingPage>
  );
}
