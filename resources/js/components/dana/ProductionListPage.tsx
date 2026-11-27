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
import { formatKg } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";
import type { DanaProductionBatch } from "@/dana/types";

export function ProductionListPage() {
  const { state, ready, persistenceNote } = useFactoryStore();
  const [query, setQuery] = useState("");
  const [hallId, setHallId] = useState("all");
  const [machineId, setMachineId] = useState("all");
  const [status, setStatus] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.danaBatches.filter((batch) => {
      if (hallId !== "all" && batch.hallId !== hallId) return false;
      if (machineId !== "all" && batch.machineId !== machineId) return false;
      if (status !== "all" && batch.status !== status) return false;
      if (range.from && batch.date < range.from) return false;
      if (range.to && batch.date > range.to) return false;
      if (categoryId !== "all" && !batch.outputs.some((line) => line.categoryId === categoryId)) return false;
      if (!needle) return true;
      const hall = state.halls.find((entry) => entry.id === batch.hallId)?.name ?? "";
      const machine = state.machines.find((entry) => entry.id === batch.machineId)?.name ?? "";
      return (
        batch.number.toLowerCase().includes(needle) ||
        batch.operator.toLowerCase().includes(needle) ||
        hall.toLowerCase().includes(needle) ||
        machine.toLowerCase().includes(needle)
      );
    });
  }, [state.danaBatches, state.halls, state.machines, hallId, machineId, status, range, categoryId, query]);

  const columns: Column<DanaProductionBatch>[] = [
    {
      id: "number",
      header: "Batch",
      sortable: true,
      sortValue: (row) => row.number,
      cell: (row) => (
        <Link href={`/dana/production/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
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
      id: "hall",
      header: "Hall",
      sortable: true,
      sortValue: (row) => state.halls.find((entry) => entry.id === row.hallId)?.name ?? "",
      cell: (row) => state.halls.find((entry) => entry.id === row.hallId)?.name ?? "—",
    },
    {
      id: "machine",
      header: "Machine",
      sortable: true,
      sortValue: (row) => state.machines.find((entry) => entry.id === row.machineId)?.name ?? "",
      cell: (row) => state.machines.find((entry) => entry.id === row.machineId)?.name ?? "—",
    },
    {
      id: "operator",
      header: "Operator",
      sortable: true,
      sortValue: (row) => row.operator,
      cell: (row) => row.operator || "—",
    },
    {
      id: "input",
      header: "Input KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalInputKg,
      cell: (row) => formatKg(row.totalInputKg),
    },
    {
      id: "good",
      header: "Good Dana KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalGoodOutputKg,
      cell: (row) => formatKg(row.totalGoodOutputKg),
    },
    {
      id: "waste",
      header: "Scrap KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalWasteKg,
      cell: (row) => formatKg(row.totalWasteKg),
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
  const posted = state.danaBatches.filter((batch) => batch.status === "posted");

  return (
    <ListingPage
      title="Dana Production"
      description="Machine batches consume raw plastic and produce Washing Dana, Self-Waste Dana, and scrap. Unaccounted difference is never auto-classified as waste."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Dana Operations" },
        { label: "Dana Production" },
      ]}
      actions={
        <PrimaryButton href="/dana/production/new">
          <Plus className="h-4 w-4" aria-hidden />
          New batch
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Batches" value={String(state.danaBatches.length)} hint={persistenceNote} />
          <SummaryCard
            label="Posted input"
            value={`${formatKg(posted.reduce((sum, batch) => sum + batch.totalInputKg, 0))} KG`}
            tone="blue"
          />
          <SummaryCard
            label="Posted good Dana"
            value={`${formatKg(posted.reduce((sum, batch) => sum + batch.totalGoodOutputKg, 0))} KG`}
            tone="emerald"
          />
          <SummaryCard
            label="Posted unaccounted"
            value={`${formatKg(posted.reduce((sum, batch) => sum + batch.unaccountedKg, 0))} KG`}
            tone="warning"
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
            placeholder="Search batch, operator, hall..."
            aria-label="Search Dana production"
          />
          <DateRangeFilter
            value={range}
            onChange={(value) => {
              setRange(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Hall"
            value={hallId}
            onChange={(event) => {
              setHallId(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All halls</option>
            {state.halls.map((hall) => (
              <option key={hall.id} value={hall.id}>
                {hall.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Machine"
            value={machineId}
            onChange={(event) => {
              setMachineId(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All machines</option>
            {state.machines.map((machine) => (
              <option key={machine.id} value={machine.id}>
                {machine.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Output type"
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Dana types</option>
            {state.danaCategories
              .filter((entry) => entry.createsDanaStock)
              .map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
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
        emptyTitle="No Dana production yet"
        emptyDescription="Post a batch after raw plastic stock is available."
        emptyAction={
          <PrimaryButton href="/dana/production/new" size="sm">
            New batch
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
