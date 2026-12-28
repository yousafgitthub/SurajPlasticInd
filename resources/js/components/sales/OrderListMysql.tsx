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
  statusLabel,
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatKg, formatPkr } from "@/lib/format";
import { t } from "@/lib/labels";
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
      header: t("order"),
      cell: (row) => (
        <Link href={`/sales/orders/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.order_date) },
    { id: "person", header: t("customer"), cell: (row) => row.person?.name ?? "—" },
    { id: "kg", header: t("ordered"), align: "right", cell: (row) => formatKg(row.total_kg) },
    { id: "remaining", header: t("remainingKg"), align: "right", cell: (row) => formatKg(row.remaining_kg ?? 0) },
    { id: "amount", header: t("total"), align: "right", cell: (row) => formatPkr(row.total_amount) },
    {
      id: "fulfil",
      header: t("orderStatus"),
      cell: (row) => (
        <StatusBadge status={row.fulfilment_status} label={row.fulfilment_label ?? row.fulfilment_status} />
      ),
    },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title={t("customerOrders")}
      description={t("customerOrdersHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("sales") },
        { label: t("orders") },
      ]}
      exportPayload={{
        fileName: "customer-orders",
        title: t("customerOrders"),
        headers: [t("order"), t("date"), t("customer"), t("orderedKg"), t("remainingKg"), t("total"), t("orderStatus"), t("status")],
        rows: orders.data.map((row) => [
          row.number,
          row.order_date,
          row.person?.name ?? "—",
          row.total_kg,
          row.remaining_kg ?? 0,
          row.total_amount,
          statusLabel(row.fulfilment_status, row.fulfilment_label ?? row.fulfilment_status),
          statusLabel(row.status),
        ]),
      }}
      actions={
        <PrimaryButton href="/sales/orders/new">
          <Plus className="h-4 w-4" aria-hidden />
          {t("newOrder")}
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label={t("confirmedOrders")} value={String(summaries.postedCount)} />
          <SummaryCard label={t("confirmedKg")} value={`${formatKg(summaries.postedKg)} ${t("kg")}`} />
          <SummaryCard label={t("confirmedValue")} value={formatPkr(summaries.postedAmount)} tone="emerald" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/sales/orders")}>
              {t("resetFilters")}
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder={t("searchOrderOrCustomer")}
            aria-label={t("searchOrders")}
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
          <FilterSelect
            label={t("customer")}
            value={filters.person_id ?? "all"}
            onChange={(event) => applyFilters({ person_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allCustomers")}</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t("status")}
            value={filters.status ?? "all"}
            onChange={(event) => applyFilters({ status: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allStatuses")}</option>
            <option value="draft">{t("draft")}</option>
            <option value="posted">{t("confirmed")}</option>
            <option value="cancelled">{t("cancelled")}</option>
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
        emptyTitle={t("noCustomerOrders")}
        emptyDescription={t("noCustomerOrdersHelp")}
        emptyAction={
          <PrimaryButton href="/sales/orders/new" size="sm">
            {t("newOrder")}
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
