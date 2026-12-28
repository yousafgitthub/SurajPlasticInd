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
  DanaBatchPaginator,
  DanaBatchRow,
  DanaCategoryOption,
  DanaHallOption,
  DanaMachineOption,
  DanaPostedSummaries,
} from "./danaProductionTypes";

type Props = {
  batches: DanaBatchPaginator;
  summaries: DanaPostedSummaries;
  filters: Record<string, string | undefined>;
  halls: DanaHallOption[];
  machines: DanaMachineOption[];
  categories: DanaCategoryOption[];
};

export function ProductionListMysql({ batches, summaries, filters, halls, machines, categories }: Props) {
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/dana/production", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<DanaBatchRow>[] = [
    {
      id: "number",
      header: t("batch"),
      cell: (row) => (
        <Link href={`/dana/production/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.batch_date) },
    { id: "hall", header: t("hall"), cell: (row) => row.hall?.name ?? "—" },
    { id: "machine", header: t("machine"), cell: (row) => row.machine?.name ?? "—" },
    { id: "operator", header: t("operator"), cell: (row) => row.operator || "—" },
    { id: "input", header: t("inputKg"), align: "right", cell: (row) => formatKg(row.total_input_kg) },
    { id: "good", header: t("goodDanaKg"), align: "right", cell: (row) => formatKg(row.total_good_output_kg) },
    { id: "waste", header: t("scrapKg"), align: "right", cell: (row) => formatKg(row.total_waste_kg) },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title={t("danaProduction")}
      description={t("danaProductionHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("danaOperations") },
        { label: t("danaProduction") },
      ]}
      exportPayload={{
        fileName: "dana-production",
        title: t("danaProduction"),
        headers: [t("batch"), t("date"), t("hall"), t("machine"), t("operator"), t("inputKg"), t("goodDanaKg"), t("scrapKg"), t("status")],
        rows: batches.data.map((row) => [
          row.number,
          row.batch_date,
          row.hall?.name ?? "—",
          row.machine?.name ?? "—",
          row.operator || "—",
          row.total_input_kg,
          row.total_good_output_kg,
          row.total_waste_kg,
          statusLabel(row.status),
        ]),
      }}
      actions={
        <PrimaryButton href="/dana/production/new">
          <Plus className="h-4 w-4" aria-hidden />
          {t("newBatch")}
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label={t("confirmedBatches")} value={String(summaries.postedCount)} />
          <SummaryCard label={t("confirmedInput")} value={`${formatKg(summaries.postedInputKg)} ${t("kg")}`} />
          <SummaryCard label={t("confirmedGoodDana")} value={`${formatKg(summaries.postedGoodKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("differenceInKg")} value={`${formatKg(summaries.postedUnaccountedKg)} ${t("kg")}`} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/dana/production")}>
              {t("resetFilters")}
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder={t("searchDanaProduction")}
            aria-label={t("searchDanaProduction")}
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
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
            label={t("outputType")}
            value={filters.category_id ?? "all"}
            onChange={(event) => applyFilters({ category_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allDanaTypes")}</option>
            {categories
              .filter((entry) => entry.createsDanaStock)
              .map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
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
            router.get("/dana/production", { ...filters, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={batches.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noDanaProduction")}
        emptyDescription={t("noDanaProductionHelp")}
        emptyAction={
          <PrimaryButton href="/dana/production/new" size="sm">
            {t("newBatch")}
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
