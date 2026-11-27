"use client";

import { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  DataTable,
  DetailPanel,
  FilterBar,
  FilterSelect,
  OutlineButton,
  Pagination,
  SearchInput,
  SummaryCard,
  Table,
  Tabs,
  sortRows,
  type Column,
  type SortDir,
} from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";
import type { StockLot, StockMovement } from "@/rawPlastic/types";
import { aggregateStock, categoryName, movementsForLot } from "@/rawPlastic/utils";

export function StockPage() {
  const { state, personById, receiptById, ready, persistenceNote } = useFactoryStore();
  const [tab, setTab] = useState("lots");
  const [query, setQuery] = useState("");
  const [sortedState, setSortedState] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [personId, setPersonId] = useState("all");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("availableKg");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);

  const openLots = useMemo(() => state.lots.filter((lot) => lot.availableKg > 0.0005), [state.lots]);
  const totals = aggregateStock(openLots);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return openLots.filter((lot) => {
      if (sortedState !== "all" && lot.sortedState !== sortedState) return false;
      if (categoryId !== "all" && lot.categoryId !== categoryId) return false;
      if (personId !== "all" && lot.personId !== personId) return false;
      if (!needle) return true;
      const person = personById(lot.personId);
      const receipt = receiptById(lot.sourceReceiptId);
      const material = categoryName(state.categories, lot.categoryId);
      return (
        material.toLowerCase().includes(needle) ||
        lot.color.toLowerCase().includes(needle) ||
        (person?.name.toLowerCase().includes(needle) ?? false) ||
        (receipt?.number.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [openLots, sortedState, categoryId, personId, query, personById, receiptById, state.categories]);

  const columns: Column<StockLot>[] = [
    {
      id: "material",
      header: "Material",
      sortable: true,
      sortValue: (row) => categoryName(state.categories, row.categoryId),
      cell: (row) => categoryName(state.categories, row.categoryId),
    },
    {
      id: "color",
      header: "Color",
      sortable: true,
      sortValue: (row) => row.color,
      cell: (row) => row.color,
    },
    {
      id: "sortedState",
      header: "State",
      sortable: true,
      sortValue: (row) => row.sortedState,
      cell: (row) => row.sortedState,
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
      id: "source",
      header: "Source receipt",
      cell: (row) => {
        const receipt = receiptById(row.sourceReceiptId);
        return receipt ? (
          <Link href={`/raw-material/receiving/${receipt.id}`} className="text-brand-emerald hover:underline">
            {receipt.number}
          </Link>
        ) : (
          "—"
        );
      },
    },
    {
      id: "availableKg",
      header: "Available KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.availableKg,
      cell: (row) => formatKg(row.availableKg),
    },
    {
      id: "avgRate",
      header: "Avg rate",
      align: "right",
      sortable: true,
      sortValue: (row) => row.avgRate,
      cell: (row) => formatRs(row.avgRate),
    },
    {
      id: "lastMovementAt",
      header: "Last movement",
      sortable: true,
      sortValue: (row) => row.lastMovementAt,
      cell: (row) => row.lastMovementAt.slice(0, 10),
    },
  ];

  const sorted = useMemo(() => {
    const column = columns.find((entry) => entry.id === sortBy);
    return sortRows(filtered, column, sortDir);
  }, [filtered, sortBy, sortDir, columns]);

  const pageSize = 12;
  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  const selected = selectedLotId ? state.lots.find((lot) => lot.id === selectedLotId) : undefined;
  const selectedMoves = selected ? movementsForLot(state.movements, selected.id) : [];

  const materialGroups = useMemo(() => {
    const map = new Map<string, number>();
    for (const lot of openLots) {
      const key = categoryName(state.categories, lot.categoryId);
      map.set(key, (map.get(key) ?? 0) + lot.availableKg);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [openLots, state.categories]);

  const colorGroups = useMemo(() => {
    const map = new Map<string, number>();
    for (const lot of openLots) {
      map.set(lot.color, (map.get(lot.color) ?? 0) + lot.availableKg);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [openLots]);

  const supplierGroups = useMemo(() => {
    const map = new Map<string, { name: string; kg: number; personId: string }>();
    for (const lot of openLots) {
      const person = personById(lot.personId);
      const current = map.get(lot.personId) ?? { name: person?.name ?? "Unknown", kg: 0, personId: lot.personId };
      current.kg += lot.availableKg;
      map.set(lot.personId, current);
    }
    return Array.from(map.values()).sort((a, b) => b.kg - a.kg);
  }, [openLots, personById]);

  return (
    <ListingPage
      title="Raw Plastic Stock"
      description="Sorted and unsorted lots from posted receipts and sorting. Totals come from lot balances, not double-counted lines."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Raw Material" },
        { label: "Raw Plastic Stock" },
      ]}
      summaries={
        <>
          <SummaryCard label="Total available" value={`${formatKg(totals.totalKg)} KG`} hint={persistenceNote} />
          <SummaryCard label="Sorted" value={`${formatKg(totals.sortedKg)} KG`} tone="emerald" />
          <SummaryCard label="Unsorted" value={`${formatKg(totals.unsortedKg)} KG`} tone="warning" />
          <SummaryCard label="Open lots" value={String(openLots.length)} tone="blue" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton
              size="sm"
              onClick={() => {
                setQuery("");
                setSortedState("all");
                setCategoryId("all");
                setPersonId("all");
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
            placeholder="Search material, color, supplier, receipt..."
            aria-label="Search stock"
          />
          <FilterSelect label="State" value={sortedState} onChange={(event) => { setSortedState(event.target.value); setPage(1); }}>
            <option value="all">Sorted + unsorted</option>
            <option value="sorted">Sorted only</option>
            <option value="unsorted">Unsorted only</option>
          </FilterSelect>
          <FilterSelect label="Material" value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPage(1); }}>
            <option value="all">All materials</option>
            {state.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label="Supplier" value={personId} onChange={(event) => { setPersonId(event.target.value); setPage(1); }}>
            <option value="all">All suppliers</option>
            {state.people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FilterSelect>
        </FilterBar>
      }
      footer={<Pagination page={page} pageSize={pageSize} total={sorted.length} onPageChange={setPage} disabled={!ready} />}
    >
      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { id: "lots", label: "Lot list" },
          { id: "material", label: "Material-wise" },
          { id: "color", label: "Color-wise" },
          { id: "supplier", label: "Supplier-wise" },
        ]}
      />

      {tab === "lots" ? (
        <>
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
            onRowClick={(row) => setSelectedLotId(row.id)}
            emptyTitle="No raw plastic stock"
            emptyDescription="Post a plastic receipt to create lots. Unsorted remainder stays visible until sorted."
          />
          {selected ? (
            <DetailPanel
              className="mt-4"
              title="Lot movement history"
              description={`${categoryName(state.categories, selected.categoryId)} / ${selected.color} · ${selected.sortedState}`}
              actions={
                <OutlineButton size="sm" onClick={() => setSelectedLotId(null)}>
                  Close
                </OutlineButton>
              }
            >
              <MovementTable movements={selectedMoves} />
            </DetailPanel>
          ) : null}
        </>
      ) : null}

      {tab === "material" ? <GroupTable rows={materialGroups.map(([label, kg]) => ({ label, kg }))} labelHeader="Material" /> : null}
      {tab === "color" ? <GroupTable rows={colorGroups.map(([label, kg]) => ({ label, kg }))} labelHeader="Color" /> : null}
      {tab === "supplier" ? (
        <Table>
          <thead>
            <tr>
              <th>Supplier</th>
              <th className="text-right">Available KG</th>
            </tr>
          </thead>
          <tbody>
            {supplierGroups.length ? (
              supplierGroups.map((row) => (
                <tr key={row.personId}>
                  <td>
                    <Link href={`/people/khata?person=${row.personId}`} className="text-brand-emerald hover:underline">
                      {row.name}
                    </Link>
                  </td>
                  <td className="text-right">{formatKg(row.kg)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={2}>No stock.</td>
              </tr>
            )}
          </tbody>
        </Table>
      ) : null}
    </ListingPage>
  );
}

function GroupTable({ rows, labelHeader }: { rows: Array<{ label: string; kg: number }>; labelHeader: string }) {
  return (
    <Table>
      <thead>
        <tr>
          <th>{labelHeader}</th>
          <th className="text-right">Available KG</th>
        </tr>
      </thead>
      <tbody>
        {rows.length ? (
          rows.map((row) => (
            <tr key={row.label}>
              <td>{row.label}</td>
              <td className="text-right">{formatKg(row.kg)}</td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={2}>No stock.</td>
          </tr>
        )}
      </tbody>
    </Table>
  );
}

function MovementTable({ movements }: { movements: StockMovement[] }) {
  if (!movements.length) return <p className="text-sm text-brand-muted">No movements on this lot.</p>;
  return (
    <Table>
      <thead>
        <tr>
          <th>When</th>
          <th>Type</th>
          <th>Note</th>
          <th className="text-right">KG</th>
        </tr>
      </thead>
      <tbody>
        {movements.map((move) => (
          <tr key={move.id}>
            <td>{move.at.slice(0, 19).replace("T", " ")}</td>
            <td>{move.type}</td>
            <td>{move.note}</td>
            <td className="text-right">{formatKg(move.qtyKg)}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
