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
import { formatKg, formatPkr } from "@/lib/format";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type PurchaseRow = {
  id: number;
  number: string;
  purchase_date: string;
  person_id: number;
  total_kg: number;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  status: string;
  person?: { id: number; name: string } | null;
};

type Props = {
  purchases: LaravelPaginator<PurchaseRow>;
  summaries: { postedCount: number; postedKg: number; postedAmount: number; outstanding: number };
  filters: Record<string, string | undefined>;
  people: { id: number; name: string }[];
};

export function PurchaseListMysql({ purchases, summaries, filters, people }: Props) {
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/dana/purchases", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<PurchaseRow>[] = [
    {
      id: "number",
      header: "Purchase",
      cell: (row) => (
        <Link href={`/dana/purchases/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.purchase_date },
    { id: "person", header: "Supplier", cell: (row) => row.person?.name ?? "—" },
    { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.total_kg) },
    { id: "amount", header: "Value", align: "right", cell: (row) => formatPkr(row.total_amount) },
    { id: "outstanding", header: "Outstanding", align: "right", cell: (row) => formatPkr(row.outstanding_amount) },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
  ];

  return (
    <ListingPage
      title="Dana Purchases"
      description="External Dana purchases create purchased lots, separate from manufactured Dana. Posted documents update stock and supplier khata."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Dana Operations" },
        { label: "Dana Purchases" },
      ]}
      actions={
        <PrimaryButton href="/dana/purchases/new">
          <Plus className="h-4 w-4" aria-hidden />
          New purchase
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted purchases" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted KG" value={`${formatKg(summaries.postedKg)} KG`} />
          <SummaryCard label="Posted value" value={formatPkr(summaries.postedAmount)} />
          <SummaryCard label="Outstanding" value={formatPkr(summaries.outstanding)} tone="danger" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/dana/purchases")}>
              Reset filters
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder="Search purchase or supplier..."
            aria-label="Search Dana purchases"
          />
          <FilterSelect
            label="Supplier"
            value={filters.person_id ?? "all"}
            onChange={(event) => applyFilters({ person_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All suppliers</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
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
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
        </FilterBar>
      }
      footer={
        <Pagination
          page={purchases.current_page}
          pageSize={purchases.per_page}
          total={purchases.total}
          onPageChange={(page) =>
            router.get("/dana/purchases", { ...filters, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={purchases.data}
        rowKey={(row) => String(row.id)}
        emptyTitle="No Dana purchases yet"
        emptyDescription="Record an external Dana purchase to add purchased stock and supplier payable."
        emptyAction={
          <PrimaryButton href="/dana/purchases/new" size="sm">
            New purchase
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
