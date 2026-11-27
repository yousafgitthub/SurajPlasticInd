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
import type { SalesInvoice } from "@/sales/types";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function InvoiceListPage() {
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
    return state.salesInvoices.filter((invoice) => {
      if (personId !== "all" && invoice.personId !== personId) return false;
      if (status !== "all" && invoice.status !== status) return false;
      if (range.from && invoice.date < range.from) return false;
      if (range.to && invoice.date > range.to) return false;
      if (!needle) return true;
      const person = personById(invoice.personId);
      return invoice.number.toLowerCase().includes(needle) || (person?.name.toLowerCase().includes(needle) ?? false);
    });
  }, [state.salesInvoices, personId, status, range, query, personById]);

  const columns: Column<SalesInvoice>[] = [
    {
      id: "number",
      header: "Invoice",
      sortable: true,
      sortValue: (row) => row.number,
      cell: (row) => (
        <Link href={`/sales/invoices/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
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
      cell: (row) => personById(row.personId)?.name ?? "—",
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
      header: "Total",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalAmount,
      cell: (row) => formatRs(row.totalAmount),
    },
    {
      id: "received",
      header: "Received",
      align: "right",
      sortable: true,
      sortValue: (row) => row.receivedAmount,
      cell: (row) => formatRs(row.receivedAmount),
    },
    {
      id: "outstanding",
      header: "Outstanding",
      align: "right",
      sortable: true,
      sortValue: (row) => row.outstandingAmount,
      cell: (row) => formatRs(row.outstandingAmount),
    },
    { id: "pay", header: "Payment", cell: (row) => <StatusBadge status={row.paymentStatus} /> },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
  ];

  const sorted = useMemo(() => {
    const column = columns.find((entry) => entry.id === sortBy);
    return sortRows(filtered, column, sortDir);
  }, [filtered, sortBy, sortDir, columns]);

  const pageSize = 12;
  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  const posted = state.salesInvoices.filter((invoice) => invoice.status === "posted");

  return (
    <ListingPage
      title="Sales Invoices"
      description="Posting an invoice reduces finished bag stock and creates one receivable (plus optional receipt) in Khata — no duplicates."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Sales & Purchases" },
        { label: "Sales Invoices" },
      ]}
      actions={
        <PrimaryButton href="/sales/invoices/new">
          <Plus className="h-4 w-4" aria-hidden />
          New invoice
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Invoices" value={String(state.salesInvoices.length)} hint={persistenceNote} />
          <SummaryCard label="Posted sales" value={formatRs(posted.reduce((s, i) => s + i.totalAmount, 0))} tone="emerald" />
          <SummaryCard label="Outstanding" value={formatRs(posted.reduce((s, i) => s + i.outstandingAmount, 0))} tone="danger" />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Search invoice or customer..." aria-label="Search invoices" />
          <DateRangeFilter value={range} onChange={(v) => { setRange(v); setPage(1); }} />
          <FilterSelect label="Customer" value={personId} onChange={(e) => { setPersonId(e.target.value); setPage(1); }}>
            <option value="all">All customers</option>
            {customers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </FilterSelect>
          <FilterSelect label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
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
        onSortChange={(a, b) => { setSortBy(a); setSortDir(b); }}
        emptyTitle="No sales invoices"
        emptyDescription="Example: Abha 100 KG × Rs 500 = Rs 50,000."
        emptyAction={<PrimaryButton href="/sales/invoices/new" size="sm">New invoice</PrimaryButton>}
      />
    </ListingPage>
  );
}
