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
import { bagProductName } from "@/bags/utils";
import type { BagProductionBatch } from "@/bags/types";
import { formatKg } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function BagProductionListPage() {
  const { state, ready, persistenceNote } = useFactoryStore();
  const [query, setQuery] = useState("");
  const [productId, setProductId] = useState("all");
  const [hallId, setHallId] = useState("all");
  const [machineId, setMachineId] = useState("all");
  const [status, setStatus] = useState("all");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.bagBatches.filter((batch) => {
      if (productId !== "all" && batch.productId !== productId) return false;
      if (hallId !== "all" && batch.hallId !== hallId) return false;
      if (machineId !== "all" && batch.machineId !== machineId) return false;
      if (status !== "all" && batch.status !== status) return false;
      if (range.from && batch.date < range.from) return false;
      if (range.to && batch.date > range.to) return false;
      if (!needle) return true;
      const product = bagProductName(state.bagProducts, batch.productId);
      const hall = state.halls.find((entry) => entry.id === batch.hallId)?.name ?? "";
      const machine = state.machines.find((entry) => entry.id === batch.machineId)?.name ?? "";
      return (
        batch.number.toLowerCase().includes(needle) ||
        batch.operator.toLowerCase().includes(needle) ||
        product.toLowerCase().includes(needle) ||
        hall.toLowerCase().includes(needle) ||
        machine.toLowerCase().includes(needle)
      );
    });
  }, [state.bagBatches, state.bagProducts, state.halls, state.machines, productId, hallId, machineId, status, range, query]);

  const columns: Column<BagProductionBatch>[] = [
    {
      id: "number",
      header: "Batch",
      sortable: true,
      sortValue: (row) => row.number,
      cell: (row) => (
        <Link href={`/bags/production/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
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
      id: "product",
      header: "Product",
      sortable: true,
      sortValue: (row) => bagProductName(state.bagProducts, row.productId),
      cell: (row) => bagProductName(state.bagProducts, row.productId),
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
      id: "dana",
      header: "Dana KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalDanaKg,
      cell: (row) => formatKg(row.totalDanaKg),
    },
    {
      id: "finished",
      header: "Finished KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.finishedKg,
      cell: (row) => formatKg(row.finishedKg),
    },
    {
      id: "waste",
      header: "Waste KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.wasteKg,
      cell: (row) => formatKg(row.wasteKg),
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
  const posted = state.bagBatches.filter((batch) => batch.status === "posted");

  return (
    <ListingPage
      title="Bag Production"
      description="Consume Dana by lot to produce configurable bag products. Waste and unaccounted KG stay distinct from finished stock."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Bag Production" },
        { label: "Bag Production" },
      ]}
      actions={
        <PrimaryButton href="/bags/production/new">
          <Plus className="h-4 w-4" aria-hidden />
          New batch
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Batches" value={String(state.bagBatches.length)} hint={persistenceNote} />
          <SummaryCard
            label="Posted Dana used"
            value={`${formatKg(posted.reduce((sum, batch) => sum + batch.totalDanaKg, 0))} KG`}
            tone="blue"
          />
          <SummaryCard
            label="Posted finished"
            value={`${formatKg(posted.reduce((sum, batch) => sum + batch.finishedKg, 0))} KG`}
            tone="emerald"
          />
          <SummaryCard
            label="Posted waste"
            value={`${formatKg(posted.reduce((sum, batch) => sum + batch.wasteKg, 0))} KG`}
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
            placeholder="Search batch, product, operator..."
            aria-label="Search bag production"
          />
          <DateRangeFilter
            value={range}
            onChange={(value) => {
              setRange(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Product"
            value={productId}
            onChange={(event) => {
              setProductId(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All products</option>
            {state.bagProducts.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </FilterSelect>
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
        emptyTitle="No bag production yet"
        emptyDescription="Post a batch after Dana stock is available."
        emptyAction={
          <PrimaryButton href="/bags/production/new" size="sm">
            New batch
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
