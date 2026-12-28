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
import { formatDisplayDate, formatKg, formatPkr } from "@/lib/format";
import { t } from "@/lib/labels";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type PurchaseRow = {
  id: number;
  number: string;
  purchase_date: string;
  person_id: number;
  total_kg: number;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  status: string;
  person?: { id: number; name: string } | null;
};

type Props = {
  purchases: LaravelPaginator<PurchaseRow>;
  summaries: { postedCount: number; postedKg: number; postedAmount: number; outstanding: number };
  filters: Record<string, string | undefined>;
  people: { id: number; name: string }[];
};

export function PurchaseListMysql({ purchases, summaries, filters, people }: Props) {
  const applyFilters = (patch: Record<string, string>) => {
    router.get("/dana/purchases", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<PurchaseRow>[] = [
    {
      id: "number",
      header: t("purchase"),
      cell: (row) => (
        <Link href={`/dana/purchases/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.purchase_date) },
    { id: "person", header: t("supplier"), cell: (row) => row.person?.name ?? "—" },
    { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.total_kg) },
    { id: "amount", header: t("value"), align: "right", cell: (row) => formatPkr(row.total_amount) },
    { id: "outstanding", header: t("stillToPay"), align: "right", cell: (row) => formatPkr(row.outstanding_amount) },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];

  return (
    <ListingPage
      title={t("danaPurchases")}
      description={t("danaPurchasesHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("danaOperations") },
        { label: t("danaPurchases") },
      ]}
      exportPayload={{
        fileName: "dana-purchases",
        title: t("danaPurchases"),
        headers: [t("purchase"), t("date"), t("supplier"), t("kg"), t("value"), t("stillToPay"), t("status")],
        rows: purchases.data.map((row) => [
          row.number,
          row.purchase_date,
          row.person?.name ?? "—",
          row.total_kg,
          row.total_amount,
          row.outstanding_amount,
          statusLabel(row.status),
        ]),
      }}
      actions={
        <PrimaryButton href="/dana/purchases/new">
          <Plus className="h-4 w-4" aria-hidden />
          {t("newPurchase")}
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label={t("confirmedPurchases")} value={String(summaries.postedCount)} />
          <SummaryCard label={t("confirmedKg")} value={`${formatKg(summaries.postedKg)} ${t("kg")}`} />
          <SummaryCard label={t("confirmedValue")} value={formatPkr(summaries.postedAmount)} />
          <SummaryCard label={t("stillToPay")} value={formatPkr(summaries.outstanding)} tone="danger" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/dana/purchases")}>
              {t("resetFilters")}
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder={t("searchPurchaseOrSupplier")}
            aria-label={t("searchDanaPurchases")}
          />
          <FilterSelect
            label={t("supplier")}
            value={filters.person_id ?? "all"}
            onChange={(event) => applyFilters({ person_id: event.target.value === "all" ? "" : event.target.value })}
          >
            <option value="all">{t("allSuppliers")}</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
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
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
        </FilterBar>
      }
      footer={
        <Pagination
          page={purchases.current_page}
          pageSize={purchases.per_page}
          total={purchases.total}
          onPageChange={(page) =>
            router.get("/dana/purchases", { ...filters, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        columns={columns}
        rows={purchases.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noDanaPurchases")}
        emptyDescription={t("noDanaPurchasesHelp")}
        emptyAction={
          <PrimaryButton href="/dana/purchases/new" size="sm">
            {t("newPurchase")}
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}
