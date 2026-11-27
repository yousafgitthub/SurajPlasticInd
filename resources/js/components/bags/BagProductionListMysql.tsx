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
      header: "Batch",
      cell: (row) => (
        <Link href={`/bags/production/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.batch_date },
    { id: "product", header: "Product", cell: (row) => row.product?.name ?? "—" },
    { id: "hall", header: "Hall", cell: (row) => row.hall?.name ?? "—" },
    { id: "machine", header: "Machine", cell: (row) => row.machine?.name ?? "—" },
    { id: "operator", header: "Operator", cell: (row) => row.operator || "—" },
    { id: "dana", header: "Dana KG", align: "right", cell: (row) => formatKg(row.total_dana_kg) },
    { id: "finished", header: "Finished KG", align: "right", cell: (row) => formatKg(row.finished_kg) },
    { id: "waste", header: "Waste KG", align: "right", cell: (row) => formatKg(row.waste_kg) },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status as "draft" | "posted" | "cancelled"} /> },
  ];

  return (
    <ListingPage
      title="Bag Production"
      description="Posted batches consume Dana and add finished bag stock. Waste and unaccounted KG stay on the batch and are not treated as waste stock."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Bag Production" },
      ]}
      actions={
        <PrimaryButton href="/bags/production/new">
          <Plus className="h-4 w-4" aria-hidden />
          New batch
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label="Posted batches" value={String(summaries.postedCount)} />
          <SummaryCard label="Posted Dana" value={`${formatKg(summaries.postedDanaKg)} KG`} />
          <SummaryCard label="Posted finished" value={`${formatKg(summaries.postedFinishedKg)} KG`} tone="emerald" />
          <SummaryCard label="Posted unaccounted" value={`${formatKg(summaries.postedUnaccountedKg)} KG`} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/bags/production")}>
              Reset filters
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder="Search batch, operator, product..."
            aria-label="Search bag production"
          />
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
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
            router.get("/bags/production", { ...filters, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={batches.data}
        rowKey={(row) => String(row.id)}
        emptyTitle="No bag production yet"
        emptyDescription="Create a draft batch from available Dana, then post it to update finished stock."
        emptyAction={
          <PrimaryButton href="/bags/production/new" size="sm">
            New batch
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
