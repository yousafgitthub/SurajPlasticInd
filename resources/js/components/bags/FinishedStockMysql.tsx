import { Link, router } from "@inertiajs/react";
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
  type Column,
} from "@/components/ui";
import { formatKg } from "@/lib/format";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";
import type {
  BagProductOption,
  FinishedLotRow,
  FinishedMovementRow,
  FinishedProductRow,
  FinishedSummaries,
} from "./bagProductionTypes";

type Props = {
  lots: LaravelPaginator<FinishedLotRow>;
  summaries: FinishedSummaries;
  products: BagProductOption[];
  productRows: FinishedProductRow[];
  movements: LaravelPaginator<FinishedMovementRow>;
  selectedLotMoves: FinishedMovementRow[];
  filters: Record<string, string | undefined>;
};

export function FinishedStockMysql({
  lots,
  summaries,
  products,
  productRows,
  movements,
  selectedLotMoves,
  filters,
}: Props) {
  const tab = filters.tab ?? "lots";
  const selectedLotId = filters.lot_id ?? "";

  const applyFilters = (patch: Record<string, string>) => {
    router.get("/bags/finished", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<FinishedLotRow>[] = [
    {
      id: "product",
      header: "Product",
      cell: (row) => (
        <button
          type="button"
          className="font-semibold text-brand-emerald hover:underline"
          onClick={() => applyFilters({ lot_id: String(row.id), tab: "lots" })}
        >
          {row.productName ?? "—"}
        </button>
      ),
    },
    { id: "availableKg", header: "Available KG", align: "right", cell: (row) => formatKg(row.availableKg) },
    { id: "producedKg", header: "Produced KG", align: "right", cell: (row) => formatKg(row.producedKg) },
    { id: "soldKg", header: "Sold KG", align: "right", cell: (row) => formatKg(row.soldKg) },
    { id: "adjustedKg", header: "Adjusted KG", align: "right", cell: (row) => formatKg(row.adjustedKg) },
    {
      id: "last",
      header: "Last movement",
      cell: (row) => (row.lastMovementAt ? row.lastMovementAt.slice(0, 10) : "—"),
    },
  ];

  const selected = lots.data.find((lot) => String(lot.id) === selectedLotId);

  return (
    <ListingPage
      title="Finished Goods Stock"
      description="Product-wise bag stock. Produced KG rises from posted bag production. Sold KG updates when sales post."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Bag Production", href: "/bags/production" },
        { label: "Finished Stock" },
      ]}
      summaries={
        <>
          <SummaryCard label="Available" value={`${formatKg(summaries.availableKg)} KG`} />
          <SummaryCard label="Produced" value={`${formatKg(summaries.producedKg)} KG`} tone="emerald" />
          <SummaryCard label="Sold" value={`${formatKg(summaries.soldKg)} KG`} tone="blue" />
          <SummaryCard label="Products with stock" value={String(summaries.productsWithStock)} />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder="Search product..."
            aria-label="Search finished stock"
          />
          <FilterSelect
            label="Product"
            value={filters.product_id ?? "all"}
            onChange={(event) => applyFilters({ product_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All products</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </FilterSelect>
        </FilterBar>
      }
      footer={
        tab === "lots" ? (
          <Pagination
            page={lots.current_page}
            pageSize={lots.per_page}
            total={lots.total}
            onPageChange={(page) =>
              router.get("/bags/finished", { ...filters, page: String(page) }, { preserveState: true })
            }
          />
        ) : tab === "moves" ? (
          <Pagination
            page={movements.current_page}
            pageSize={movements.per_page}
            total={movements.total}
            onPageChange={(page) =>
              router.get("/bags/finished", { ...filters, moves_page: String(page) }, { preserveState: true })
            }
          />
        ) : null
      }
    >
      <Tabs
        value={tab}
        onChange={(next) => applyFilters({ tab: next })}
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
            rows={lots.data}
            rowKey={(row) => String(row.id)}
            emptyTitle="No finished stock"
            emptyDescription="Post a bag production batch to create finished goods."
          />
          {selected ? (
            <DetailPanel
              title={selected.productName ?? "Finished lot"}
              description={`Available ${formatKg(selected.availableKg)} KG · Produced ${formatKg(selected.producedKg)} KG · Sold ${formatKg(selected.soldKg)} KG`}
            >
              <p className="mb-2 text-sm text-brand-muted">Movement history</p>
              {selectedLotMoves.length ? (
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
                    {selectedLotMoves.map((move) => (
                      <tr key={move.id}>
                        <td>{move.occurredAt ? move.occurredAt.slice(0, 10) : "—"}</td>
                        <td>{move.type}</td>
                        <td>
                          {move.note}{" "}
                          {move.referenceType === "bag_production" && move.referenceId ? (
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
          {productRows.length === 0 ? (
            <p className="text-sm text-brand-muted">No bag products configured.</p>
          ) : (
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
          )}
        </div>
      ) : null}

      {tab === "moves" ? (
        <div className="mt-4">
          {movements.data.length === 0 ? (
            <p className="text-sm text-brand-muted">No finished goods movements yet.</p>
          ) : (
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
                {movements.data.map((move) => (
                  <tr key={move.id}>
                    <td>{move.occurredAt ? move.occurredAt.slice(0, 10) : "—"}</td>
                    <td>{move.productName ?? "—"}</td>
                    <td>{move.type}</td>
                    <td>
                      {move.note}{" "}
                      {move.referenceType === "bag_production" && move.referenceId ? (
                        <Link href={`/bags/production/${move.referenceId}`} className="text-brand-emerald hover:underline">
                          batch
                        </Link>
                      ) : null}
                    </td>
                    <td className="text-right">{formatKg(move.qtyKg)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      ) : null}
    </ListingPage>
  );
}
