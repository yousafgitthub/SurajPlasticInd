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
import type { DanaPurchase } from "@/dana/types";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function PurchaseListPage() {
  const { state, personById, ready, persistenceNote } = useFactoryStore();
  const [query, setQuery] = useState("");
  const [personId, setPersonId] = useState("all");
  const [status, setStatus] = useState("all");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const suppliers = state.people.filter((person) => person.roles.includes("dana_supplier"));

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.danaPurchases.filter((purchase) => {
      if (personId !== "all" && purchase.personId !== personId) return false;
      if (status !== "all" && purchase.status !== status) return false;
      if (range.from && purchase.date < range.from) return false;
      if (range.to && purchase.date > range.to) return false;
      if (!needle) return true;
      const person = personById(purchase.personId);
      return (
        purchase.number.toLowerCase().includes(needle) ||
        (person?.name.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [state.danaPurchases, personId, status, range, query, personById]);

  const columns: Column<DanaPurchase>[] = [
    {
      id: "number",
      header: "Purchase",
      sortable: true,
      sortValue: (row) => row.number,
      cell: (row) => (
        <Link href={`/dana/purchases/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    {
      id: "date",
      header: "Date",
      sortable: true,
      sortValue: (row) => row.date,
      cell: (row) => row.date,
    },
    {
      id: "supplier",
      header: "Supplier",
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
      id: "qty",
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
      id: "paid",
      header: "Paid",
      align: "right",
      sortable: true,
      sortValue: (row) => row.paidAmount,
      cell: (row) => formatRs(row.paidAmount),
    },
    {
      id: "outstanding",
      header: "Outstanding",
      align: "right",
      sortable: true,
      sortValue: (row) => row.outstandingAmount,
      cell: (row) => formatRs(row.outstandingAmount),
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const sorted = useMemo(() => {
    const column = columns.find((entry) => entry.id === sortBy);
    return sortRows(filtered, column, sortDir);
  }, [filtered, sortBy, sortDir, columns]);

  const pageSize = 12;
  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  const posted = state.danaPurchases.filter((purchase) => purchase.status === "posted");

  return (
    <ListingPage
      title="Dana Purchases"
      description="External Dana stays marked purchased, with historical rates. Ledger entries post once with the purchase."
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
          <SummaryCard label="Purchases" value={String(state.danaPurchases.length)} hint={persistenceNote} />
          <SummaryCard
            label="Posted KG"
            value={`${formatKg(posted.reduce((sum, row) => sum + row.totalKg, 0))} KG`}
            tone="blue"
          />
          <SummaryCard
            label="Posted value"
            value={formatRs(posted.reduce((sum, row) => sum + row.totalAmount, 0))}
            tone="emerald"
          />
          <SummaryCard
            label="Outstanding"
            value={formatRs(posted.reduce((sum, row) => sum + row.outstandingAmount, 0))}
            tone="danger"
          />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
            placeholder="Search purchase or supplier..."
            aria-label="Search Dana purchases"
          />
          <DateRangeFilter
            value={range}
            onChange={(value) => {
              setRange(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Supplier"
            value={personId}
            onChange={(event) => {
              setPersonId(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All suppliers</option>
            {suppliers.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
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
        onSortChange={(nextSort, nextDir) => {
          setSortBy(nextSort);
          setSortDir(nextDir);
        }}
        emptyTitle="No Dana purchases"
        emptyDescription="Record external Dana bought from suppliers. Manufactured Dana is created in production."
        emptyAction={
          <PrimaryButton href="/dana/purchases/new" size="sm">
            New purchase
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
