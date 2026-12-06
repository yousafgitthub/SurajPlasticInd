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
import type { OrderPaginator, OrderRow, SalesPersonOption } from "./salesMysqlTypes";

type Props = {
  orders: OrderPaginator;
  summaries: { postedCount: number; postedKg: number; postedAmount: number };
  filters: Record<string, string | undefined>;
  people: SalesPersonOption[];
};

export function OrderListMysql({ orders, summaries, filters, people }: Props) {
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/sales/orders", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<OrderRow>[] = [
    {
      id: "number",
      header: "Order",
      cell: (row) => (
        <Link href={`/sales/orders/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.order_date },
    { id: "person", header: "Customer", cell: (row) => row.person?.name ?? "—" },
    { id: "kg", header: "Ordered", align: "right", cell: (row) => formatKg(row.total_kg) },
    { id: "remaining", header: "Remaining", align: "right", cell: (row) => formatKg(row.remaining_kg ?? 0) },
    { id: "amount", header: "Total", align: "right", cell: (row) => formatPkr(row.total_amount) },
    {
      id: "fulfil",
      header: "Order status",
      cell: (row) => (
        <StatusBadge status={row.fulfilment_status} label={row.fulfilment_label ?? row.fulfilment_status} />
      ),
    },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title="Customer orders"
      description="Orders do not reserve or reduce finished stock. Stock moves only when a linked invoice is posted."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Sales" },
        { label: "Orders" },
      ]}
      actions={
        <PrimaryButton href="/sales/orders/new">
          <Plus className="h-4 w-4" aria-hidden />
          New order
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted orders" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted KG" value={`${formatKg(summaries.postedKg)} KG`} />
          <SummaryCard label="Posted value" value={formatPkr(summaries.postedAmount)} tone="emerald" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/sales/orders")}>
              Reset filters
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder="Search order or customer..."
            aria-label="Search orders"
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
          <FilterSelect
            label="Customer"
            value={filters.person_id ?? "all"}
            onChange={(event) => applyFilters({ person_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All customers</option>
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
        </FilterBar>
      }
      footer={
        <Pagination
          page={orders.current_page}
          pageSize={orders.per_page}
          total={orders.total}
          onPageChange={(page) => router.get("/sales/orders", { ...filters, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <DataTable
        columns={columns}
        rows={orders.data}
        rowKey={(row) => String(row.id)}
        emptyTitle="No customer orders yet"
        emptyDescription="Create an order, then raise an invoice when bags are ready to ship."
        emptyAction={
          <PrimaryButton href="/sales/orders/new" size="sm">
            New order
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
