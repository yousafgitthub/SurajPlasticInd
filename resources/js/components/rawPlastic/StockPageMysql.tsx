import { router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, FilterSelect, LowStockAlert, PrimaryButton, SummaryCard, Pagination, type Column } from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import { t } from "@/lib/labels";
import type { LaravelPaginator } from "./receivingServerTypes";

type LotRow = {
  id: number;
  personName?: string;
  categoryName?: string;
  color: string;
  sortedState: string;
  availableKg: number;
  avgRate: number;
  sourceReceiptId: string;
};

type Props = {
  lots: LaravelPaginator<LotRow>;
  totals: { sortedKg: number; unsortedKg: number };
  filterSorted: string;
};

export function StockPageMysql({ lots, totals, filterSorted }: Props) {
  const columns: Column<LotRow>[] = [
    { id: "material", header: t("material"), cell: (row) => `${row.categoryName ?? "—"} · ${row.color}` },
    { id: "state", header: t("state"), cell: (row) => (row.sortedState === "sorted" ? t("sorted") : row.sortedState === "unsorted" ? t("unsorted") : row.sortedState) },
    { id: "person", header: t("supplier"), cell: (row) => row.personName ?? "—" },
    { id: "receipt", header: t("receiptNo"), cell: (row) => row.sourceReceiptId },
    { id: "kg", header: t("availableKgShort"), align: "right", cell: (row) => formatKg(row.availableKg) },
    { id: "rate", header: t("avgRate"), align: "right", cell: (row) => formatRs(row.avgRate) },
  ];

  return (
    <ListingPage
      title={t("rawPlasticStock")}
      description={t("rawPlasticStockHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("rawMaterial") },
        { label: t("stock") },
      ]}
      exportPayload={{
        fileName: "raw-plastic-stock",
        title: t("rawPlasticStock"),
        headers: [t("material"), t("color"), t("state"), t("supplier"), t("receipt"), t("availableKgShort"), t("avgRate")],
        rows: lots.data.map((row) => [
          row.categoryName ?? "—",
          row.color,
          row.sortedState,
          row.personName ?? "—",
          row.sourceReceiptId,
          row.availableKg,
          row.avgRate,
        ]),
      }}
      summaries={
        <>
          <SummaryCard label={t("sortedKg")} value={`${formatKg(totals.sortedKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("unsortedKg")} value={`${formatKg(totals.unsortedKg)} ${t("kg")}`} tone="warning" />
        </>
      }
      filters={
        <FilterSelect
          label={t("sortedState")}
          value={filterSorted}
          onChange={(e) => router.get("/raw-material/stock", { sorted: e.target.value }, { preserveState: true })}
        >
          <option value="all">{t("all")}</option>
          <option value="sorted">{t("sortedOnly")}</option>
          <option value="unsorted">{t("unsortedOnly")}</option>
        </FilterSelect>
      }
      footer={
        <Pagination
          page={lots.current_page}
          pageSize={lots.per_page}
          total={lots.total}
          onPageChange={(page) => router.get("/raw-material/stock", { sorted: filterSorted, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <LowStockAlert
        items={
          totals.sortedKg + totals.unsortedKg <= 0
            ? [{ label: t("rawWastePlastic"), kg: totals.sortedKg + totals.unsortedKg, href: "/raw-material/receiving/new" }]
            : []
        }
      />
      <p className="mb-3 text-xs font-medium text-[#0f766e]">{t("stockLots")}</p>
      <DataTable
        columns={columns}
        rows={lots.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noStockOnHand")}
        emptyDescription={t("noStockOnHandHelp")}
        emptyAction={
          <PrimaryButton href="/raw-material/receiving/new" size="sm">
            {t("newReceipt")}
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}