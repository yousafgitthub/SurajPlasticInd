import { useMemo } from "react";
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
import { formatDisplayDate, formatKg, formatRs } from "@/lib/format";
import { t } from "@/lib/labels";
import type { LaravelPaginator, ServerCategory, ServerPerson, ServerReceiptRow } from "./receivingServerTypes";

type Props = {
  receipts: LaravelPaginator<ServerReceiptRow>;
  filters: Record<string, string | undefined>;
  people: ServerPerson[];
  categories: ServerCategory[];
};

export function ReceivingListMysql({ receipts, filters, people, categories }: Props) {
  const rows = useMemo(
    () =>
      receipts.data.map((row) => ({
        id: String(row.id),
        number: row.number,
        date: row.receipt_date,
        personId: String(row.person_id),
        personName: row.person?.name ?? "—",
        totalKg: Number(row.total_kg),
        totalAmount: Number(row.total_amount),
        paidAmount: Number(row.paid_amount),
        outstandingAmount: Number(row.outstanding_amount),
        status: row.status as "draft" | "posted" | "cancelled",
      })),
    [receipts.data],
  );

  const applyFilters = (patch: Record<string, string>) => {
    router.get("/raw-material/receiving", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const posted = rows.filter((r) => r.status === "posted");
  const postedKg = posted.reduce((s, r) => s + r.totalKg, 0);
  const postedOutstanding = posted.reduce((s, r) => s + r.outstandingAmount, 0);

  const columns: Column<(typeof rows)[number]>[] = [
    {
      id: "number",
      header: t("receipt"),
      cell: (row) => (
        <Link href={`/raw-material/receiving/${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
    {
      id: "person",
      header: t("supplier"),
      cell: (row) => (
        <Link href={`/people/khata?person=${row.personId}`} className="hover:underline">
          {row.personName}
        </Link>
      ),
    },
    { id: "totalKg", header: t("kg"), align: "right", cell: (row) => formatKg(row.totalKg) },
    { id: "totalAmount", header: t("value"), align: "right", cell: (row) => formatRs(row.totalAmount) },
    { id: "paidAmount", header: t("paid"), align: "right", cell: (row) => formatRs(row.paidAmount) },
    { id: "outstandingAmount", header: t("stillToPay"), align: "right", cell: (row) => formatRs(row.outstandingAmount) },
    { id: "status", header: t("status"), cell: (row) => <StatusBadge status={row.status} /> },
  ];

  return (
    <ListingPage
      title={t("wastePurchase")}
      description={t("wastePurchaseHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("rawMaterial") },
        { label: t("wastePurchase") },
      ]}
      exportPayload={{
        fileName: "waste-purchases",
        title: t("wastePurchase"),
        headers: [t("receipt"), t("date"), t("supplier"), t("kg"), t("value"), t("paid"), t("stillToPay"), t("status")],
        rows: rows.map((row) => [
          row.number,
          row.date,
          row.personName,
          row.totalKg,
          row.totalAmount,
          row.paidAmount,
          row.outstandingAmount,
          statusLabel(row.status),
        ]),
      }}
      actions={
        <PrimaryButton href="/raw-material/receiving/new">
          <Plus className="h-4 w-4" aria-hidden />
          {t("newReceipt")}
        </PrimaryButton>
      }
      summaries={
        <>
          <SummaryCard label={t("confirmedThisPage")} value={String(posted.length)} />
          <SummaryCard label={t("confirmedKg")} value={`${formatKg(postedKg)} ${t("kg")}`} tone="emerald" />
          <SummaryCard label={t("stillToPay")} value={formatRs(postedOutstanding)} tone="danger" />
          <SummaryCard label={t("totalRecords")} value={String(receipts.total)} tone="warning" />
        </>
      }
      filters={
        <FilterBar
          actions={
            <OutlineButton size="sm" onClick={() => router.get("/raw-material/receiving")}>
              {t("resetFilters")}
            </OutlineButton>
          }
        >
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value })}
            placeholder={t("searchReceiptOrSupplier")}
            aria-label={t("searchReceipts")}
          />
          <FilterSelect
            label={t("supplier")}
            value={filters.person_id ?? "all"}
            onChange={(e) => applyFilters({ person_id: e.target.value === "all" ? "" : e.target.value })}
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
            onChange={(e) => applyFilters({ status: e.target.value === "all" ? "" : e.target.value })}
          >
            <option value="all">{t("allStatuses")}</option>
            <option value="draft">{t("draft")}</option>
            <option value="posted">{t("confirmed")}</option>
            <option value="cancelled">{t("cancelled")}</option>
          </FilterSelect>
          <FilterSelect
            label={t("material")}
            value={filters.category_id ?? "all"}
            onChange={(e) => applyFilters({ category_id: e.target.value === "all" ? "" : e.target.value })}
          >
            <option value="all">{t("allMaterials")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </FilterSelect>
          <DateRangeFilter
            value={{ from: filters.from ?? "", to: filters.to ?? "" }}
            onChange={(value) => applyFilters({ from: value.from, to: value.to })}
          />
        </FilterBar>
      }
      footer={
        <Pagination
          page={receipts.current_page}
          pageSize={receipts.per_page}
          total={receipts.total}
          onPageChange={(page) => router.get("/raw-material/receiving", { ...filters, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        emptyTitle={t("noPlasticReceipts")}
        emptyDescription={t("noPlasticReceiptsHelp")}
        emptyAction={
          <PrimaryButton href="/raw-material/receiving/new" size="sm">
            {t("newReceipt")}
          </PrimaryButton>
        }
      />
    </ListingPage>
  );
}