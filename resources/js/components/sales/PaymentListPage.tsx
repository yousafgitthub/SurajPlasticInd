"use client";

import { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { Plus } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  DataTable,
  FilterBar,
  FilterSelect,
  Pagination,
  PrimaryButton,
  SearchInput,
  StatusBadge,
  SummaryCard,
  sortRows,
  type Column,
  type SortDir,
} from "@/components/ui";
import type { PaymentDocument } from "@/sales/types";
import { formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function PaymentListPage() {
  const { state, personById, ready, persistenceNote } = useFactoryStore();
  const [query, setQuery] = useState("");
  const [direction, setDirection] = useState("all");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.paymentDocuments.filter((doc) => {
      if (direction !== "all" && doc.direction !== direction) return false;
      if (!needle) return true;
      const person = personById(doc.personId);
      return (
        doc.number.toLowerCase().includes(needle) ||
        doc.reference.toLowerCase().includes(needle) ||
        (person?.name.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [state.paymentDocuments, direction, query, personById]);

  const columns: Column<PaymentDocument>[] = [
    {
      id: "number",
      header: "Payment",
      sortable: true,
      sortValue: (row) => row.number,
      cell: (row) => (
        <Link href={`/sales/payments/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", sortable: true, sortValue: (row) => row.date, cell: (row) => row.date },
    {
      id: "person",
      header: "Person",
      sortable: true,
      sortValue: (row) => personById(row.personId)?.name ?? "",
      cell: (row) => (
        <Link href={`/people/khata?person=${row.personId}`} className="hover:underline">
          {personById(row.personId)?.name ?? "—"}
        </Link>
      ),
    },
    {
      id: "direction",
      header: "Direction",
      cell: (row) => (row.direction === "in" ? "Receipt (in)" : "Payment (out)"),
    },
    { id: "method", header: "Method", cell: (row) => row.method },
    {
      id: "amount",
      header: "Amount",
      align: "right",
      sortable: true,
      sortValue: (row) => row.amount,
      cell: (row) => formatRs(row.amount),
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
      title="Payments"
      description="One payment document posts one Khata row and optional allocations to open invoices or supplier bills."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Sales & Purchases" },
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
          <SummaryCard label="Documents" value={String(state.paymentDocuments.length)} hint={persistenceNote} />
          <SummaryCard
            label="Receipts in"
            value={formatRs(
              state.paymentDocuments
                .filter((doc) => doc.status === "posted" && doc.direction === "in")
                .reduce((sum, doc) => sum + doc.amount, 0),
            )}
            tone="emerald"
          />
          <SummaryCard
            label="Payments out"
            value={formatRs(
              state.paymentDocuments
                .filter((doc) => doc.status === "posted" && doc.direction === "out")
                .reduce((sum, doc) => sum + doc.amount, 0),
            )}
            tone="danger"
          />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Search payment or person..." aria-label="Search payments" />
          <FilterSelect label="Direction" value={direction} onChange={(e) => { setDirection(e.target.value); setPage(1); }}>
            <option value="all">All</option>
            <option value="in">Receipts in</option>
            <option value="out">Payments out</option>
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
        emptyTitle="No payments yet"
        emptyDescription="Record customer receipts or supplier payments with allocations."
        emptyAction={<PrimaryButton href="/sales/payments/new" size="sm">New payment</PrimaryButton>}
      />
    </ListingPage>
  );
}
