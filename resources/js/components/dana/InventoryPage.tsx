"use client";

import { useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  DataTable,
  DetailPanel,
  FilterBar,
  FilterSelect,
  Pagination,
  SearchInput,
  SummaryCard,
  Table,
  Tabs,
  sortRows,
  type Column,
  type SortDir,
} from "@/components/ui";
import { aggregateDanaStock, danaCategoryName } from "@/dana/utils";
import type { DanaLot, DanaMovement } from "@/dana/types";
import { formatKg, formatRs } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function InventoryPage() {
  const { state, ready, persistenceNote, personById } = useFactoryStore();
  const [tab, setTab] = useState("lots");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("availableKg");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);

  const openLots = useMemo(() => state.danaLots.filter((lot) => lot.availableKg > 0.0005), [state.danaLots]);
  const totals = aggregateDanaStock(openLots);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return openLots.filter((lot) => {
      if (source !== "all" && lot.source !== source) return false;
      if (categoryId !== "all" && lot.categoryId !== categoryId) return false;
      if (!needle) return true;
      const name = danaCategoryName(state.danaCategories, lot.categoryId);
      const person = lot.personId ? personById(lot.personId)?.name ?? "" : "";
      return (
        name.toLowerCase().includes(needle) ||
        lot.color.toLowerCase().includes(needle) ||
        lot.source.includes(needle) ||
        person.toLowerCase().includes(needle)
      );
    });
  }, [openLots, source, categoryId, query, state.danaCategories, personById]);

  const columns: Column<DanaLot>[] = [
    {
      id: "type",
      header: "Dana type",
      sortable: true,
      sortValue: (row) => danaCategoryName(state.danaCategories, row.categoryId),
      cell: (row) => (
        <button type="button" className="font-semibold text-brand-emerald hover:underline" onClick={() => setSelectedLotId(row.id)}>
          {danaCategoryName(state.danaCategories, row.categoryId)}
        </button>
      ),
    },
    {
      id: "color",
      header: "Color",
      sortable: true,
      sortValue: (row) => row.color,
      cell: (row) => row.color,
    },
    {
      id: "source",
      header: "Source",
      sortable: true,
      sortValue: (row) => row.source,
      cell: (row) => (row.source === "manufactured" ? "Manufactured" : "Purchased"),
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
      id: "rate",
      header: "Avg rate",
      align: "right",
      sortable: true,
      sortValue: (row) => row.avgRate,
      cell: (row) => (row.source === "purchased" ? formatRs(row.avgRate) : "—"),
    },
    {
      id: "last",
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
  const selected = selectedLotId ? state.danaLots.find((lot) => lot.id === selectedLotId) : undefined;
  const selectedMoves = selected
    ? state.danaMovements
        .filter((entry) => entry.lotId === selected.id)
        .slice()
        .sort((a, b) => b.at.localeCompare(a.at))
    : [];

  const byColor = useMemo(() => {
    const map = new Map<string, number>();
    for (const lot of openLots) {
      map.set(lot.color, (map.get(lot.color) ?? 0) + lot.availableKg);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [openLots]);

  const byType = useMemo(() => {
    const map = new Map<string, number>();
    for (const lot of openLots) {
      const key = danaCategoryName(state.danaCategories, lot.categoryId);
      map.set(key, (map.get(key) ?? 0) + lot.availableKg);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [openLots, state.danaCategories]);

  const bySourcePerson = useMemo(() => {
    const map = new Map<string, { label: string; kg: number }>();
    for (const lot of openLots) {
      const label =
        lot.source === "manufactured"
          ? `Manufactured · ${state.halls.find((hall) => hall.id === lot.hallId)?.name ?? "Hall"}`
          : `Purchased · ${personById(lot.personId ?? "")?.name ?? "Supplier"}`;
      const current = map.get(label) ?? { label, kg: 0 };
      current.kg += lot.availableKg;
      map.set(label, current);
    }
    return Array.from(map.values()).sort((a, b) => b.kg - a.kg);
  }, [openLots, state.halls, personById]);

  const whiteKg = openLots
    .filter((lot) => lot.categoryId === "dana_washing_white")
    .reduce((sum, lot) => sum + lot.availableKg, 0);
  const colorfulKg = openLots
    .filter((lot) => lot.categoryId === "dana_washing_colorful")
    .reduce((sum, lot) => sum + lot.availableKg, 0);
  const selfWasteKg = openLots
    .filter((lot) => lot.categoryId === "dana_self_waste")
    .reduce((sum, lot) => sum + lot.availableKg, 0);

  return (
    <ListingPage
      title="Dana Inventory"
      description="Manufactured and purchased Dana stay distinct. Purchase rates are preserved on purchased lots."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Dana Operations" },
        { label: "Dana Inventory" },
      ]}
      summaries={
        <>
          <SummaryCard label="Total Dana" value={`${formatKg(totals.totalKg)} KG`} hint={persistenceNote} />
          <SummaryCard label="Washing White" value={`${formatKg(whiteKg)} KG`} tone="blue" />
          <SummaryCard label="Washing Colorful" value={`${formatKg(colorfulKg)} KG`} tone="emerald" />
          <SummaryCard label="Self-Waste Dana" value={`${formatKg(selfWasteKg)} KG`} tone="warning" />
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
            placeholder="Search type, color, source..."
            aria-label="Search Dana inventory"
          />
          <FilterSelect
            label="Source"
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All sources</option>
            <option value="manufactured">Manufactured</option>
            <option value="purchased">Purchased</option>
          </FilterSelect>
          <FilterSelect
            label="Dana type"
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All types</option>
            {state.danaCategories
              .filter((entry) => entry.createsDanaStock)
              .map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
          </FilterSelect>
        </FilterBar>
      }
      footer={<Pagination page={page} pageSize={pageSize} total={sorted.length} onPageChange={setPage} disabled={!ready} />}
    >
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SummaryCard label="Manufactured stock" value={`${formatKg(totals.manufacturedKg)} KG`} tone="emerald" />
        <SummaryCard label="Purchased stock" value={`${formatKg(totals.purchasedKg)} KG`} tone="blue" />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: "lots", label: "Lots" },
          { id: "color", label: "Color-wise" },
          { id: "type", label: "Type-wise" },
          { id: "source", label: "Source-wise" },
          { id: "moves", label: "All movements" },
        ]}
      />

      {tab === "lots" ? (
        <div className="mt-4 space-y-4">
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
            emptyTitle="No Dana stock"
            emptyDescription="Post Dana production or an external purchase to create lots."
          />
          {selected ? (
            <DetailPanel
              title={`${danaCategoryName(state.danaCategories, selected.categoryId)} · ${selected.color}`}
              description={`${selected.source === "manufactured" ? "Manufactured" : "Purchased"} · ${formatKg(selected.availableKg)} KG`}
              actions={
                selected.sourceBatchId ? (
                  <Link href={`/dana/production/${selected.sourceBatchId}`} className="text-sm text-brand-emerald hover:underline">
                    Source batch
                  </Link>
                ) : selected.sourcePurchaseId ? (
                  <Link href={`/dana/purchases/${selected.sourcePurchaseId}`} className="text-sm text-brand-emerald hover:underline">
                    Source purchase
                  </Link>
                ) : null
              }
            >
              <p className="mb-2 text-sm text-brand-muted">Movement history</p>
              {selectedMoves.length ? (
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
                    {selectedMoves.map((move: DanaMovement) => (
                      <tr key={move.id}>
                        <td>{move.at.slice(0, 10)}</td>
                        <td>{move.type}</td>
                        <td>{move.note}</td>
                        <td className="text-right">{formatKg(move.qtyKg)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="text-sm text-brand-muted">No movements on this lot.</p>
              )}
            </DetailPanel>
          ) : null}
        </div>
      ) : null}

      {tab === "color" ? (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Color</th>
                <th className="text-right">KG</th>
              </tr>
            </thead>
            <tbody>
              {byColor.map(([color, kg]) => (
                <tr key={color}>
                  <td>{color}</td>
                  <td className="text-right">{formatKg(kg)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : null}

      {tab === "type" ? (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Dana type</th>
                <th className="text-right">KG</th>
              </tr>
            </thead>
            <tbody>
              {byType.map(([name, kg]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td className="text-right">{formatKg(kg)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : null}

      {tab === "source" ? (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Source</th>
                <th className="text-right">KG</th>
              </tr>
            </thead>
            <tbody>
              {bySourcePerson.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td className="text-right">{formatKg(row.kg)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : null}

      {tab === "moves" ? (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>When</th>
                <th>Type</th>
                <th>Reference</th>
                <th>Note</th>
                <th className="text-right">KG</th>
              </tr>
            </thead>
            <tbody>
              {state.danaMovements
                .slice()
                .sort((a, b) => b.at.localeCompare(a.at))
                .map((move) => (
                  <tr key={move.id}>
                    <td>{move.at.slice(0, 10)}</td>
                    <td>{move.type}</td>
                    <td>
                      {move.referenceType === "dana_production" ? (
                        <Link href={`/dana/production/${move.referenceId}`} className="text-brand-emerald hover:underline">
                          Production
                        </Link>
                      ) : (
                        <Link href={`/dana/purchases/${move.referenceId}`} className="text-brand-emerald hover:underline">
                          Purchase
                        </Link>
                      )}
                    </td>
                    <td>{move.note}</td>
                    <td className="text-right">{formatKg(move.qtyKg)}</td>
                  </tr>
                ))}
            </tbody>
          </Table>
          {!state.danaMovements.length ? (
            <p className="mt-3 text-sm text-brand-muted">No Dana movements yet.</p>
          ) : null}
        </div>
      ) : null}
    </ListingPage>
  );
}
