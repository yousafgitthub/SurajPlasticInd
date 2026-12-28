import { Link, router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  DataTable,
  DetailPanel,
  FilterBar,
  FilterSelect,
  LowStockAlert,
  Pagination,
  SearchInput,
  SummaryCard,
  Table,
  Tabs,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatKg } from "@/lib/format";
import { t } from "@/lib/labels";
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
      header: t("product"),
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
    { id: "availableKg", header: t("availableKgShort"), align: "right", cell: (row) => formatKg(row.availableKg) },
    { id: "producedKg", header: t("producedKg"), align: "right", cell: (row) => formatKg(row.producedKg) },
    { id: "soldKg", header: t("soldKg"), align: "right", cell: (row) => formatKg(row.soldKg) },
    { id: "adjustedKg", header: t("adjustedKg"), align: "right", cell: (row) => formatKg(row.adjustedKg) },
    {
      id: "last",
      header: t("lastMovement"),
      cell: (row) => (row.lastMovementAt ? formatDisplayDate(row.lastMovementAt) : "—"),
    },
  ];

  const selected = lots.data.find((lot) => String(lot.id) === selectedLotId);

  return (
    <ListingPage
      title={t("finishedStock")}
      description={t("finishedStockHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("bagProduction"), href: "/bags/production" },
        { label: t("finishedStock") },
      ]}
      exportPayload={{
        fileName: "finished-stock",
        title: t("finishedStock"),
        headers:
          tab === "products"
            ? [t("product"), t("availableKgShort"), t("producedKg"), t("soldKg")]
            : tab === "moves"
              ? [t("when"), t("type"), t("product"), t("note"), t("kg")]
              : [t("product"), t("availableKgShort"), t("producedKg"), t("soldKg"), t("adjustedKg"), t("lastMovement")],
        rows:
          tab === "products"
            ? productRows.map((row) => [row.name, row.availableKg, row.producedKg, row.soldKg])
            : tab === "moves"
              ? movements.data.map((row) => [
                  row.occurredAt ?? "—",
                  row.type,
                  row.productName ?? "—",
                  row.note,
                  row.qtyKg,
                ])
              : lots.data.map((row) => [
                  row.productName ?? "—",
                  row.availableKg,
                  row.producedKg,
                  row.soldKg,
                  row.adjustedKg,
                  row.lastMovementAt ?? "—",
                ]),
      }}
      summaries={
        <>
          <SummaryCard label={t("available")} value={`${formatKg(summaries.availableKg)} ${t("kg")}`} />
          <SummaryCard label={t("produced")} value={`${formatKg(summaries.producedKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("sold")} value={`${formatKg(summaries.soldKg)} ${t("kg")}`} tone="blue" />
          <SummaryCard label={t("productsWithStock")} value={String(summaries.productsWithStock)} />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder={t("searchProduct")}
            aria-label={t("searchFinishedStock")}
          />
          <FilterSelect
            label={t("product")}
            value={filters.product_id ?? "all"}
            onChange={(event) => applyFilters({ product_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allProducts")}</option>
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
      <LowStockAlert
        items={productRows
          .filter((row) => row.availableKg <= 0)
          .map((row) => ({ label: row.name, kg: row.availableKg, href: "/bags/production/new" }))}
      />
      <Tabs
        value={tab}
        onChange={(next) => applyFilters({ tab: next })}
        items={[
          { id: "lots", label: t("stockLots") },
          { id: "products", label: t("productWise") },
          { id: "moves", label: t("allMovements") },
        ]}
      />

      {tab === "lots" ? (
        <div className="mt-4 space-y-4">
          <DataTable
            columns={columns}
            rows={lots.data}
            rowKey={(row) => String(row.id)}
            emptyTitle={t("noFinishedStock")}
            emptyDescription={t("noFinishedStockHelp")}
          />
          {selected ? (
            <DetailPanel
              title={selected.productName ?? t("finishedLot")}
              description={`${t("available")} ${formatKg(selected.availableKg)} ${t("kg")} · ${t("produced")} ${formatKg(selected.producedKg)} ${t("kg")} · ${t("sold")} ${formatKg(selected.soldKg)} ${t("kg")}`}
            >
              <p className="mb-2 text-sm text-brand-muted">{t("movementHistory")}</p>
              {selectedLotMoves.length ? (
                <Table>
                  <thead>
                    <tr>
                      <th>{t("when")}</th>
                      <th>{t("type")}</th>
                      <th>{t("note")}</th>
                      <th className="text-right">{t("kg")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedLotMoves.map((move) => (
                      <tr key={move.id}>
                        <td className="whitespace-nowrap">{move.occurredAt ? formatDisplayDate(move.occurredAt) : "—"}</td>
                        <td>{move.type}</td>
                        <td>
                          {move.note}{" "}
                          {move.referenceType === "bag_production" && move.referenceId ? (
                            <Link
                              href={`/bags/production/${move.referenceId}`}
                              className="text-brand-emerald hover:underline"
                            >
                              {t("view")}
                            </Link>
                          ) : null}
                        </td>
                        <td className="text-right">{formatKg(move.qtyKg)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="text-sm text-brand-muted">{t("noMovementsOnLot")}</p>
              )}
            </DetailPanel>
          ) : null}
        </div>
      ) : null}

      {tab === "products" ? (
        <div className="mt-4">
          {productRows.length === 0 ? (
            <p className="text-sm text-brand-muted">{t("noBagProducts")}</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>{t("product")}</th>
                  <th className="text-right">{t("availableKgShort")}</th>
                  <th className="text-right">{t("producedKg")}</th>
                  <th className="text-right">{t("soldKg")}</th>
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
            <p className="text-sm text-brand-muted">{t("noFinishedMovements")}</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>{t("when")}</th>
                  <th>{t("product")}</th>
                  <th>{t("type")}</th>
                  <th>{t("note")}</th>
                  <th className="text-right">{t("kg")}</th>
                </tr>
              </thead>
              <tbody>
                {movements.data.map((move) => (
                  <tr key={move.id}>
                    <td className="whitespace-nowrap">{move.occurredAt ? formatDisplayDate(move.occurredAt) : "—"}</td>
                    <td>{move.productName ?? "—"}</td>
                    <td>{move.type}</td>
                    <td>
                      {move.note}{" "}
                      {move.referenceType === "bag_production" && move.referenceId ? (
                        <Link href={`/bags/production/${move.referenceId}`} className="text-brand-emerald hover:underline">
                          {t("batch")}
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
