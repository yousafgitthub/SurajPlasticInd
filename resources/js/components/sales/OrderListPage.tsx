"use client";

import { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { Plus } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  DataTable,
  DateRangeFilter,
  FilterBar,
  FilterSelect,
  Pagination,
  PrimaryButton,
  SearchInput,
  StatusBadge,
  SummaryCard,
  sortRows,
  type Column,
  type DateRange,
  type SortDir,
} from "@/components/ui";
import type { CustomerOrder } from "@/sales/types";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function OrderListPage() {
  const { state, personById, ready, persistenceNote } = useFactoryStore();
  const [query, setQuery] = useState("");
  const [personId, setPersonId] = useState("all");
  const [status, setStatus] = useState("all");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const customers = state.people.filter((person) => person.roles.includes("customer"));

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.customerOrders.filter((order) => {
      if (personId !== "all" && order.personId !== personId) return false;
      if (status !== "all" && order.status !== status) return false;
      if (range.from && order.date < range.from) return false;
      if (range.to && order.date > range.to) return false;
      if (!needle) return true;
      const person = personById(order.personId);
      return order.number.toLowerCase().includes(needle) || (person?.name.toLowerCase().includes(needle) ?? false);
    });
  }, [state.customerOrders, personId, status, range, query, personById]);

  const columns: Column<CustomerOrder>[] = [
    {
      id: "number",
      header: "Order",
      sortable: true,
      sortValue: (row) => row.number,
      cell: (row) => (
        <Link href={`/sales/orders/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", sortable: true, sortValue: (row) => row.date, cell: (row) => row.date },
    {
      id: "customer",
      header: "Customer",
      sortable: true,
      sortValue: (row) => personById(row.personId)?.name ?? "",
      cell: (row) => {
        const person = personById(row.personId);
        return person ? (
          <Link href={`/people/khata?person=${person.id}`} className="hover:underline">
            {person.name}
          </Link>
        ) : (
          "—"
        );
      },
    },
    {
      id: "kg",
      header: "KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalKg,
      cell: (row) => formatKg(row.totalKg),
    },
    {
      id: "total",
      header: "Value",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalAmount,
      cell: (row) => formatRs(row.totalAmount),
    },
    {
      id: "fulfilment",
      header: "Fulfilment",
      cell: (row) => <StatusBadge status={row.fulfilmentStatus} />,
    },
    {
      id: "payment",
      header: "Payment",
      cell: (row) => <StatusBadge status={row.paymentStatus} />,
    },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
  ];

  const sorted = useMemo(() => {
    const column = columns.find((entry) => entry.id === sortBy);
    return sortRows(filtered, column, sortDir);
  }, [filtered, sortBy, sortDir, columns]);

  const pageSize = 12;
  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);

  return (
    <ListingPage
      title="Customer Orders"
      description="Orders record demand. They do not reduce finished stock — sales invoices do that."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Sales & Purchases" },
        { label: "Customer Orders" },
      ]}
      actions={
        <PrimaryButton href="/sales/orders/new">
          <Plus className="h-4 w-4" aria-hidden />
          New order
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Orders" value={String(state.customerOrders.length)} hint={persistenceNote} />
          <SummaryCard
            label="Open fulfilment"
            value={String(state.customerOrders.filter((order) => order.fulfilmentStatus === "open").length)}
            tone="warning"
          />
          <SummaryCard
            label="Posted value"
            value={formatRs(
              state.customerOrders
                .filter((order) => order.status === "posted")
                .reduce((sum, order) => sum + order.totalAmount, 0),
            )}
            tone="emerald"
          />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Search order or customer..." aria-label="Search orders" />
          <DateRangeFilter value={range} onChange={(value) => { setRange(value); setPage(1); }} />
          <FilterSelect label="Customer" value={personId} onChange={(event) => { setPersonId(event.target.value); setPage(1); }}>
            <option value="all">All customers</option>
            {customers.map((person) => (
              <option key={person.id} value={person.id}>{person.name}</option>
            ))}
          </FilterSelect>
          <FilterSelect label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="cancelled">Cancelled</option>
          </FilterSelect>
        </FilterBar>
      }
      footer={<Pagination page={page} pageSize={pageSize} total={sorted.length} onPageChange={setPage} disabled={!ready} />}
    >
      <DataTable
        columns={columns}
        rows={pageRows}
        rowKey={(row) => row.id}
        loading={!ready}
        sortBy={sortBy}
        sortDir={sortDir}
        onSortChange={(nextSort, nextDir) => { setSortBy(nextSort); setSortDir(nextDir); }}
        emptyTitle="No customer orders"
        emptyDescription="Create an order for a customer. Invoice later to ship stock."
        emptyAction={<PrimaryButton href="/sales/orders/new" size="sm">New order</PrimaryButton>}
      />
    </ListingPage>
  );
}
