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
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatKg } from "@/lib/format";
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
      header: "Batch",
      cell: (row) => (
        <Link href={`/dana/production/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.batch_date },
    { id: "hall", header: "Hall", cell: (row) => row.hall?.name ?? "—" },
    { id: "machine", header: "Machine", cell: (row) => row.machine?.name ?? "—" },
    { id: "operator", header: "Operator", cell: (row) => row.operator || "—" },
    { id: "input", header: "Input KG", align: "right", cell: (row) => formatKg(row.total_input_kg) },
    { id: "good", header: "Good Dana KG", align: "right", cell: (row) => formatKg(row.total_good_output_kg) },
    { id: "waste", header: "Scrap KG", align: "right", cell: (row) => formatKg(row.total_waste_kg) },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title="Dana Production"
      description="Posted batches consume raw plastic and create manufactured Dana stock. Unaccounted KG is recorded on the batch and is not treated as waste."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Dana Operations" },
        { label: "Dana Production" },
      ]}
      actions={
        <PrimaryButton href="/dana/production/new">
          <Plus className="h-4 w-4" aria-hidden />
          New batch
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted batches" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted input" value={`${formatKg(summaries.postedInputKg)} KG`} />
          <SummaryCard label="Posted good Dana" value={`${formatKg(summaries.postedGoodKg)} KG`} tone="emerald" />
          <SummaryCard label="Posted unaccounted" value={`${formatKg(summaries.postedUnaccountedKg)} KG`} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/dana/production")}>
              Reset filters
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder="Search batch, operator, hall..."
            aria-label="Search Dana production"
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
          <FilterSelect
            label="Hall"
            value={filters.hall_id ?? "all"}
            onChange={(event) => applyFilters({ hall_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All halls</option>
            {halls.map((hall) => (
              <option key={hall.id} value={hall.id}>
                {hall.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Machine"
            value={filters.machine_id ?? "all"}
            onChange={(event) => applyFilters({ machine_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All machines</option>
            {machines.map((machine) => (
              <option key={machine.id} value={machine.id}>
                {machine.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Output type"
            value={filters.category_id ?? "all"}
            onChange={(event) => applyFilters({ category_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All Dana types</option>
            {categories
              .filter((entry) => entry.createsDanaStock)
              .map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
          </FilterSelect>
          <FilterSelect
            label="Status"
            value={filters.status ?? "all"}
            onChange={(event) => applyFilters({ status: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="posted">Posted</option>
            <option value="cancelled">Cancelled</option>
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
        emptyTitle="No Dana production yet"
        emptyDescription="Create a draft batch from available raw plastic, then post it to update Dana stock."
        emptyAction={
          <PrimaryButton href="/dana/production/new" size="sm">
            New batch
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
