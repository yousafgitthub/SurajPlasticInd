import { Link, router } from "@inertiajs/react";
import { Plus } from "lucide-react";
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
import { formatPkr } from "@/lib/format";
import type { PaymentPaginator, PaymentRow, SalesPersonOption } from "./salesMysqlTypes";

type Props = {
  payments: PaymentPaginator;
  summaries: { postedCount: number; postedIn: number; postedOut: number };
  filters: Record<string, string | undefined>;
  people: SalesPersonOption[];
};

export function PaymentListMysql({ payments, summaries, filters, people }: Props) {
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/sales/payments", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<PaymentRow>[] = [
    {
      id: "number",
      header: "Document",
      cell: (row) => (
        <Link href={`/sales/payments/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.payment_date },
    { id: "person", header: "Person", cell: (row) => row.person?.name ?? "—" },
    { id: "dir", header: "Direction", cell: (row) => (row.direction === "in" ? "Receipt" : "Payment") },
    { id: "amount", header: "Amount", align: "right", cell: (row) => formatPkr(row.amount) },
    { id: "method", header: "Method", cell: (row) => row.method },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title="Payments"
      description="Each posted document creates one khata row. Allocations update outstanding amounts on invoices, plastic receipts, or Dana purchases."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Sales" },
        { label: "Payments" },
      ]}
      actions={
        <PrimaryButton href="/sales/payments/new">
          <Plus className="h-4 w-4" aria-hidden />
          New payment
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted documents" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted receipts" value={formatPkr(summaries.postedIn)} tone="emerald" />
          <SummaryCard label="Posted payments" value={formatPkr(summaries.postedOut)} />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/sales/payments")}>
              Reset filters
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder="Search number, person, reference..."
            aria-label="Search payments"
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
          <FilterSelect
            label="Person"
            value={filters.person_id ?? "all"}
            onChange={(event) => applyFilters({ person_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All people</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Direction"
            value={filters.direction ?? "all"}
            onChange={(event) => applyFilters({ direction: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All</option>
            <option value="in">Receipts in</option>
            <option value="out">Payments out</option>
          </FilterSelect>
          <FilterSelect
            label="Status"
            value={filters.status ?? "all"}
            onChange={(event) => applyFilters({ status: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="cancelled">Cancelled</option>
          </FilterSelect>
        </FilterBar>
      }
      footer={
        <Pagination
          page={payments.current_page}
          pageSize={payments.per_page}
          total={payments.total}
          onPageChange={(page) =>
            router.get("/sales/payments", { ...filters, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={payments.data}
        rowKey={(row) => String(row.id)}
        emptyTitle="No payment documents yet"
        emptyDescription="Record a customer receipt or supplier payment, then post it to update khata."
        emptyAction={
          <PrimaryButton href="/sales/payments/new" size="sm">
            New payment
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
