import { Link, router } from "@inertiajs/react";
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
  statusLabel,
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatKg } from "@/lib/format";
import { t } from "@/lib/labels";
import type {
  BagBatchPaginator,
  BagBatchRow,
  BagHallOption,
  BagMachineOption,
  BagPostedSummaries,
  BagProductOption,
} from "./bagProductionTypes";

type Props = {
  batches: BagBatchPaginator;
  summaries: BagPostedSummaries;
  filters: Record<string, string | undefined>;
  products: BagProductOption[];
  halls: BagHallOption[];
  machines: BagMachineOption[];
};

export function BagProductionListMysql({ batches, summaries, filters, products, halls, machines }: Props) {
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/bags/production", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<BagBatchRow>[] = [
    {
      id: "number",
      header: t("batch"),
      cell: (row) => (
        <Link href={`/bags/production/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.batch_date) },
    { id: "product", header: t("product"), cell: (row) => row.product?.name ?? "—" },
    { id: "hall", header: t("hall"), cell: (row) => row.hall?.name ?? "—" },
    { id: "machine", header: t("machine"), cell: (row) => row.machine?.name ?? "—" },
    { id: "operator", header: t("operator"), cell: (row) => row.operator || "—" },
    { id: "dana", header: t("danaKg"), align: "right", cell: (row) => formatKg(row.total_dana_kg) },
    { id: "finished", header: t("finishedKg"), align: "right", cell: (row) => formatKg(row.finished_kg) },
    { id: "waste", header: t("wasteKg"), align: "right", cell: (row) => formatKg(row.waste_kg) },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title={t("bagProduction")}
      description={t("bagProductionHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("bagProduction") },
      ]}
      exportPayload={{
        fileName: "bag-production",
        title: t("bagProduction"),
        headers: [t("batch"), t("date"), t("product"), t("hall"), t("machine"), t("operator"), t("danaKg"), t("finishedKg"), t("wasteKg"), t("status")],
        rows: batches.data.map((row) => [
          row.number,
          row.batch_date,
          row.product?.name ?? "—",
          row.hall?.name ?? "—",
          row.machine?.name ?? "—",
          row.operator || "—",
          row.total_dana_kg,
          row.finished_kg,
          row.waste_kg,
          statusLabel(row.status),
        ]),
      }}
      actions={
        <PrimaryButton href="/bags/production/new">
          <Plus className="h-4 w-4" aria-hidden />
          {t("newBatch")}
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label={t("confirmedBatches")} value={String(summaries.postedCount)} />
          <SummaryCard label={t("confirmedDana")} value={`${formatKg(summaries.postedDanaKg)} ${t("kg")}`} />
          <SummaryCard label={t("confirmedFinished")} value={`${formatKg(summaries.postedFinishedKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("differenceInKg")} value={`${formatKg(summaries.postedUnaccountedKg)} ${t("kg")}`} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/bags/production")}>
              {t("resetFilters")}
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder={t("searchBagProduction")}
            aria-label={t("searchBagProductionAria")}
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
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
          <FilterSelect
            label={t("hall")}
            value={filters.hall_id ?? "all"}
            onChange={(event) => applyFilters({ hall_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allHalls")}</option>
            {halls.map((hall) => (
              <option key={hall.id} value={hall.id}>
                {hall.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t("machine")}
            value={filters.machine_id ?? "all"}
            onChange={(event) => applyFilters({ machine_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allMachines")}</option>
            {machines.map((machine) => (
              <option key={machine.id} value={machine.id}>
                {machine.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t("status")}
            value={filters.status ?? "all"}
            onChange={(event) => applyFilters({ status: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allStatuses")}</option>
            <option value="draft">{t("draft")}</option>
            <option value="posted">{t("confirmed")}</option>
            <option value="cancelled">{t("cancelled")}</option>
          </FilterSelect>
        </FilterBar>
      }
      footer={
        <Pagination
          page={batches.current_page}
          pageSize={batches.per_page}
          total={batches.total}
          onPageChange={(page) =>
            router.get("/bags/production", { ...filters, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={batches.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noBagProduction")}
        emptyDescription={t("noBagProductionHelp")}
        emptyAction={
          <PrimaryButton href="/bags/production/new" size="sm">
            {t("newBatch")}
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
