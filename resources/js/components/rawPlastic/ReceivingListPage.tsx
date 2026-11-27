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
  OutlineButton,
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
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";
import type { PlasticReceipt } from "@/rawPlastic/types";
import { categoryName } from "@/rawPlastic/utils";

export function ReceivingListPage() {
  const { state, personById, ready, persistenceNote } = useFactoryStore();
  const [query, setQuery] = useState("");
  const [personId, setPersonId] = useState("all");
  const [status, setStatus] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.receipts.filter((receipt) => {
      if (personId !== "all" && receipt.personId !== personId) return false;
      if (status !== "all" && receipt.status !== status) return false;
      if (range.from && receipt.date < range.from) return false;
      if (range.to && receipt.date > range.to) return false;
      if (categoryId !== "all" && !receipt.lines.some((line) => line.categoryId === categoryId)) return false;
      if (!needle) return true;
      const person = personById(receipt.personId);
      return (
        receipt.number.toLowerCase().includes(needle) ||
        (person?.name.toLowerCase().includes(needle) ?? false) ||
        receipt.vehicleRef.toLowerCase().includes(needle)
      );
    });
  }, [state.receipts, personId, status, range, categoryId, query, personById]);

  const columns: Column<PlasticReceipt>[] = [
    {
      id: "number",
      header: "Receipt",
      sortable: true,
      sortValue: (row) => row.number,
      cell: (row) => (
        <Link href={`/raw-material/receiving/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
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
      id: "person",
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
      id: "totalKg",
      header: "KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalKg,
      cell: (row) => formatKg(row.totalKg),
    },
    {
      id: "totalAmount",
      header: "Value",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalAmount,
      cell: (row) => formatRs(row.totalAmount),
    },
    {
      id: "paidAmount",
      header: "Paid",
      align: "right",
      sortable: true,
      sortValue: (row) => row.paidAmount,
      cell: (row) => formatRs(row.paidAmount),
    },
    {
      id: "outstandingAmount",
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

  const pageSize = 10;
  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  const posted = state.receipts.filter((entry) => entry.status === "posted");
  const postedKg = posted.reduce((sum, entry) => sum + entry.totalKg, 0);
  const postedOutstanding = posted.reduce((sum, entry) => sum + entry.outstandingAmount, 0);

  return (
    <ListingPage
      title="Plastic Receiving"
      description="Record supplier receipts separately from sorting. Mixed lots stay unsorted until a sorting batch is posted."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Raw Material" },
        { label: "Plastic Receiving" },
      ]}
      actions={
        <PrimaryButton href="/raw-material/receiving/new">
          <Plus className="h-4 w-4" aria-hidden />
          New receipt
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted receipts" value={String(posted.length)} hint={persistenceNote} />
          <SummaryCard label="Posted KG" value={`${formatKg(postedKg)} KG`} tone="emerald" />
          <SummaryCard label="Outstanding" value={formatRs(postedOutstanding)} tone="danger" />
          <SummaryCard label="Drafts" value={String(state.receipts.filter((entry) => entry.status === "draft").length)} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton
              size="sm"
              onClick={() => {
                setQuery("");
                setPersonId("all");
                setStatus("all");
                setCategoryId("all");
                setRange({ from: "", to: "" });
                setPage(1);
              }}
            >
              Reset filters
            </OutlineButton>
          }
        >
          <SearchInput
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
            placeholder="Search receipt or supplier..."
            aria-label="Search receipts"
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
            {state.people.map((person) => (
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
          <FilterSelect
            label="Material"
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All materials</option>
            {state.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </FilterSelect>
          <DateRangeFilter
            value={range}
            onChange={(value) => {
              setRange(value);
              setPage(1);
            }}
          />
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
        emptyTitle="No plastic receipts"
        emptyDescription="Post a receipt to create unsorted or pre-sorted stock lots. Sorting is a separate transaction."
        emptyAction={
          <PrimaryButton href="/raw-material/receiving/new" size="sm">
            New receipt
          </PrimaryButton>
        }
      />
      {sorted.length > 0 ? (
        <p className="mt-2 text-xs text-brand-muted">
          Material filter matches any line category
          {categoryId !== "all" ? ` (${categoryName(state.categories, categoryId)})` : ""}.
        </p>
      ) : null}
    </ListingPage>
  );
}
