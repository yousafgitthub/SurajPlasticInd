import { router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, FilterSelect, LowStockAlert, Pagination, SummaryCard, type Column } from "@/components/ui";
import { formatKg, formatPkr } from "@/lib/format";
import { t } from "@/lib/labels";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type LotRow = {
  id: number;
  categoryName?: string;
  color: string;
  source: string | null;
  personName?: string;
  availableKg: number;
  avgRate: number;
};

type Props = {
  lots: LaravelPaginator<LotRow>;
  totals: { manufacturedKg: number; purchasedKg: number };
  filterSource: string;
};

export function InventoryPageMysql({ lots, totals, filterSource }: Props) {
  const columns: Column<LotRow>[] = [
    { id: "type", header: t("danaType"), cell: (row) => `${row.categoryName ?? "—"} · ${row.color}` },
    {
      id: "source",
      header: t("source"),
      cell: (row) =>
        row.source === "manufactured" ? t("manufactured") : row.source === "purchased" ? t("purchased") : (row.source ?? "—"),
    },
    { id: "person", header: t("supplier"), cell: (row) => row.personName ?? "—" },
    { id: "kg", header: t("availableKgShort"), align: "right", cell: (row) => formatKg(row.availableKg) },
    { id: "rate", header: t("avgRate"), align: "right", cell: (row) => formatPkr(row.avgRate) },
  ];

  return (
    <ListingPage
      title={t("danaInventory")}
      description={t("danaInventoryHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("danaOperations") },
        { label: t("inventory") },
      ]}
      exportPayload={{
        fileName: "dana-inventory",
        title: t("danaInventory"),
        headers: [t("danaType"), t("color"), t("source"), t("supplier"), t("availableKgShort"), t("avgRate")],
        rows: lots.data.map((row) => [
          row.categoryName ?? "—",
          row.color,
          row.source === "manufactured" ? t("manufactured") : row.source === "purchased" ? t("purchased") : (row.source ?? "—"),
          row.personName ?? "—",
          row.availableKg,
          row.avgRate,
        ]),
      }}
      summaries={
        <>
          <SummaryCard label={t("manufactured")} value={`${formatKg(totals.manufacturedKg)} ${t("kg")}`} />
          <SummaryCard label={t("purchased")} value={`${formatKg(totals.purchasedKg)} ${t("kg")}`} />
          <SummaryCard label={t("totalOnHand")} value={`${formatKg(totals.manufacturedKg + totals.purchasedKg)} ${t("kg")}`} tone="emerald" />
        </>
      }
      filters={
        <FilterSelect
          label={t("source")}
          value={filterSource}
          onChange={(event) => router.get("/dana/inventory", { source: event.target.value }, { preserveState: true })}
        >
          <option value="all">{t("allSources")}</option>
          <option value="manufactured">{t("manufactured")}</option>
          <option value="purchased">{t("purchased")}</option>
        </FilterSelect>
      }
      footer={
        <Pagination
          page={lots.current_page}
          pageSize={lots.per_page}
          total={lots.total}
          onPageChange={(page) =>
            router.get("/dana/inventory", { source: filterSource, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <LowStockAlert
        items={
          totals.manufacturedKg + totals.purchasedKg <= 0
            ? [{ label: t("danaInventory"), kg: totals.manufacturedKg + totals.purchasedKg, href: "/dana/production" }]
            : []
        }
      />
      <DataTable
        columns={columns}
        rows={lots.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noDanaStock")}
        emptyDescription={t("noDanaStockHelp")}
      />
    </ListingPage>
  );
}
