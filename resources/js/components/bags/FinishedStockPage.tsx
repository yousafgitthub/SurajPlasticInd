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
import { aggregateFinishedStock, bagProductName } from "@/bags/utils";
import type { FinishedLot, FinishedMovement } from "@/bags/types";
import { formatKg } from "@/lib/format";
import { useFactoryStore } from "@/store/FactoryStore";

export function FinishedStockPage() {
  const { state, ready, persistenceNote } = useFactoryStore();
  const [tab, setTab] = useState("lots");
  const [query, setQuery] = useState("");
  const [productId, setProductId] = useState("all");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("availableKg");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);

  const lots = state.finishedLots;
  const totals = aggregateFinishedStock(lots);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return lots.filter((lot) => {
      if (productId !== "all" && lot.productId !== productId) return false;
      if (!needle) return true;
      return bagProductName(state.bagProducts, lot.productId).toLowerCase().includes(needle);
    });
  }, [lots, productId, query, state.bagProducts]);

  const columns: Column<FinishedLot>[] = [
    {
      id: "product",
      header: "Product",
      sortable: true,
      sortValue: (row) => bagProductName(state.bagProducts, row.productId),
      cell: (row) => (
        <button
          type="button"
          className="font-semibold text-brand-emerald hover:underline"
          onClick={() => setSelectedLotId(row.id)}
        >
          {bagProductName(state.bagProducts, row.productId)}
        </button>
      ),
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
      id: "producedKg",
      header: "Produced KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.producedKg,
      cell: (row) => formatKg(row.producedKg),
    },
    {
      id: "soldKg",
      header: "Sold KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.soldKg,
      cell: (row) => formatKg(row.soldKg),
    },
    {
      id: "adjustedKg",
      header: "Adjusted KG",
      align: "right",
      sortable: true,
      sortValue: (row) => row.adjustedKg,
      cell: (row) => formatKg(row.adjustedKg),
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
  const selected = selectedLotId ? lots.find((lot) => lot.id === selectedLotId) : undefined;
  const selectedMoves = selected
    ? state.finishedMovements
        .filter((entry) => entry.lotId === selected.id)
        .slice()
        .sort((a, b) => b.at.localeCompare(a.at))
    : [];

  const productRows = useMemo(() => {
    return state.bagProducts
      .filter((product) => product.active)
      .map((product) => {
        const lot = lots.find((entry) => entry.productId === product.id);
        return {
          id: product.id,
          name: product.name,
          availableKg: lot?.availableKg ?? 0,
          producedKg: lot?.producedKg ?? 0,
          soldKg: lot?.soldKg ?? 0,
        };
      });
  }, [state.bagProducts, lots]);

  return (
    <ListingPage
      title="Finished Goods Stock"
      description="Product-wise bag stock. Produced KG rises from bag production; sold KG will update when sales post (Phase 8)."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Bag Production" },
        { label: "Finished Stock" },
      ]}
      summaries={
        <>
          <SummaryCard label="Available" value={`${formatKg(totals.availableKg)} KG`} hint={persistenceNote} />
          <SummaryCard label="Produced" value={`${formatKg(totals.producedKg)} KG`} tone="emerald" />
          <SummaryCard label="Sold" value={`${formatKg(totals.soldKg)} KG`} tone="blue" />
          <SummaryCard label="Products with stock" value={String(lots.filter((lot) => lot.availableKg > 0).length)} />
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
            placeholder="Search product..."
            aria-label="Search finished stock"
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
        </FilterBar>
      }
      footer={<Pagination page={page} pageSize={pageSize} total={sorted.length} onPageChange={setPage} disabled={!ready} />}
    >
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: "lots", label: "Stock lots" },
          { id: "products", label: "Product-wise" },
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
            emptyTitle="No finished stock"
            emptyDescription="Post a bag production batch to create finished goods."
          />
          {selected ? (
            <DetailPanel
              title={bagProductName(state.bagProducts, selected.productId)}
              description={`Available ${formatKg(selected.availableKg)} KG · Produced ${formatKg(selected.producedKg)} KG · Sold ${formatKg(selected.soldKg)} KG`}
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
                    {selectedMoves.map((move: FinishedMovement) => (
                      <tr key={move.id}>
                        <td>{move.at.slice(0, 10)}</td>
                        <td>{move.type}</td>
                        <td>
                          {move.note}{" "}
                          {move.referenceType === "bag_production" ? (
                            <Link
                              href={`/bags/production/${move.referenceId}`}
                              className="text-brand-emerald hover:underline"
                            >
                              view
                            </Link>
                          ) : null}
                        </td>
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

      {tab === "products" ? (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>Product</th>
                <th className="text-right">Available KG</th>
                <th className="text-right">Produced KG</th>
                <th className="text-right">Sold KG</th>
              </tr>
            </thead>
            <tbody>
              {productRows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td className="text-right">{formatKg(row.availableKg)}</td>
                  <td className="text-right">{formatKg(row.producedKg)}</td>
                  <td className="text-right">{formatKg(row.soldKg)}</td>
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
                <th>Product</th>
                <th>Type</th>
                <th>Note</th>
                <th className="text-right">KG</th>
              </tr>
            </thead>
            <tbody>
              {state.finishedMovements
                .slice()
                .sort((a, b) => b.at.localeCompare(a.at))
                .map((move) => {
                  const lot = state.finishedLots.find((entry) => entry.id === move.lotId);
                  return (
                    <tr key={move.id}>
                      <td>{move.at.slice(0, 10)}</td>
                      <td>{lot ? bagProductName(state.bagProducts, lot.productId) : "—"}</td>
                      <td>{move.type}</td>
                      <td>
                        {move.note}{" "}
                        {move.referenceType === "bag_production" ? (
                          <Link
                            href={`/bags/production/${move.referenceId}`}
                            className="text-brand-emerald hover:underline"
                          >
                            batch
                          </Link>
                        ) : null}
                      </td>
                      <td className="text-right">{formatKg(move.qtyKg)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </Table>
          {!state.finishedMovements.length ? (
            <p className="mt-3 text-sm text-brand-muted">No finished goods movements yet.</p>
          ) : null}
        </div>
      ) : null}
    </ListingPage>
  );
}
