import { Link, router } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DataTable, Pagination, PrimaryButton, SearchInput, type Column } from "@/components/ui";
import { formatRs } from "@/lib/format";
import { t } from "@/lib/labels";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

type WorkerRow = {
  id: number;
  name: string;
  phone: string;
  balance: number;
};

type Props = {
  people: LaravelPaginator<WorkerRow>;
  filters: { q?: string };
};

export function OperatorsMysql({ people, filters }: Props) {
  const columns: Column<WorkerRow>[] = [
    {
      id: "name",
      header: t("workerOperator"),
      cell: (row) => (
        <Link href={`/people/khata?person=${row.id}`} className="font-semibold text-brand-emerald hover:underline">
          {row.name}
        </Link>
      ),
    },
    { id: "phone", header: t("phone"), cell: (row) => row.phone || "—" },
    { id: "balance", header: t("khataRemaining"), align: "right", cell: (row) => formatRs(row.balance) },
    {
      id: "pay",
      header: "",
      cell: (row) => (
        <Link href={`/people/payroll/new?person=${row.id}`} className="text-sm text-brand-emerald hover:underline">
          {t("pay")}
        </Link>
      ),
    },
  ];

  return (
    <ListingPage
      title={t("workers")}
      description={t("workersHelp")}
      breadcrumbs={[{ label: t("home"), href: "/" }, { label: t("peopleAndFinance") }, { label: t("workers") }]}
      exportPayload={{
        fileName: "workers",
        title: t("workers"),
        headers: [t("worker"), t("phone"), t("khataRemaining")],
        rows: people.data.map((row) => [row.name, row.phone || "—", row.balance]),
      }}
      actions={<PrimaryButton href="/people/payroll/new">{t("newPayroll")}</PrimaryButton>}
      filters={
        <SearchInput
          value={filters.q ?? ""}
          onChange={(value) => router.get("/people/operators", { q: value }, { preserveState: true, replace: true })}
          onSubmit={(value) => router.get("/people/operators", { q: value }, { preserveState: true, replace: true })}
          placeholder={t("searchNameOrPhone")}
        />
      }
      footer={
        <Pagination
          page={people.current_page}
          pageSize={people.per_page}
          total={people.total}
          onPageChange={(page) => router.get("/people/operators", { ...filters, page: String(page) }, { preserveState: true })}
        />
      }
    >
      <DataTable
        columns={columns}
        rows={people.data}
        rowKey={(row) => String(row.id)}
        emptyTitle={t("noWorkers")}
        emptyDescription={t("noWorkersHelp")}
      />
      <p className="mt-3 text-sm text-brand-muted">
        {t("workersAddHelp")}
      </p>
    </ListingPage>
  );
}
