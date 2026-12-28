import { useState } from "react";
import { Link, router, useForm } from "@inertiajs/react";
import { Plus, Printer } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { DetailPage } from "@/components/patterns/DetailPage";
import {
  DataTable,
  EmptyState,
  FilterBar,
  FilterSelect,
  FormField,
  Modal,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SearchInput,
  StatusBadge,
  SummaryCard,
  Table,
  Tabs,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatPkr } from "@/lib/format";
import { khataNetClass, khataNetLabel } from "@/lib/khataBalance";
import { t } from "@/lib/labels";
import { khataTypeLabel, translateKhataDescription } from "@/lib/systemMessages";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { todayIsoDate } from "@/rawPlastic/utils";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

const MONEY_EPS = 0.01;

type TxFilter = "all" | "purchases" | "sales" | "payments";
type SideFilter = "all" | "customers" | "suppliers";
type SortFilter = "name" | "balance";

type PersonRow = {
  id: number;
  name: string;
  remaining: number;
  receivableRemaining: number;
  payableRemaining: number;
  total: number;
  lastPaymentDate?: string | null;
};

type TransactionRow = {
  id: number;
  date: string;
  entryType: string;
  referenceType: string;
  referenceId: string;
  voucherNumber: string | null;
  transactionType: string;
  typeLabel: string;
  filterGroup: string;
  account: "customer" | "supplier";
  accountLabel: string;
  description: string;
  amount: number;
  debit: number;
  credit: number;
  runningBalance: number;
  paymentStatus: string | null;
  href: string | null;
};

type AccountSummary = {
  totalSales?: number;
  totalReceived?: number;
  receivable?: number;
  totalPurchases?: number;
  totalPaid?: number;
  payable?: number;
};

type Props = {
  people: LaravelPaginator<PersonRow>;
  ledger: {
    person: { id: number; name: string };
    total: number;
    paid: number;
    remaining: number;
    receivableRemaining: number;
    payableRemaining: number;
    customerAccount: AccountSummary;
    supplierAccount: AccountSummary;
    transactions: TransactionRow[];
    payments: Array<{ date: string; description: string; amount: number; href: string | null }>;
  } | null;
  summaries?: { youWillReceive: number; youWillPay: number };
  filters: { person?: string; q?: string; type?: string; side?: string; sort?: string };
};

const FILTER_OPTIONS: Array<{ id: TxFilter; labelKey: "all" | "purchases" | "sales" | "payments" }> = [
  { id: "all", labelKey: "all" },
  { id: "purchases", labelKey: "purchases" },
  { id: "sales", labelKey: "sales" },
  { id: "payments", labelKey: "payments" },
];

function listQuery(filters: Props["filters"], patch: Record<string, string> = {}) {
  return {
    q: filters.q ?? "",
    side: filters.side ?? "all",
    sort: filters.sort ?? "name",
    type: filters.type ?? "all",
    ...patch,
  };
}

export function PeopleKhataMysql({ people, ledger, summaries, filters }: Props) {
  const busy = useMutationBusy();
  const [showPayment, setShowPayment] = useState(false);
  const activeType = (filters.type as TxFilter) || "all";
  const activeSide = (filters.side as SideFilter) || "all";
  const activeSort = (filters.sort as SortFilter) || "name";

  const applyFilters = (patch: Record<string, string>) => {
    router.get("/people/khata", { ...listQuery(filters), person: filters.person ?? "", ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const openLedger = (id: number) => {
    router.get("/people/khata", { ...listQuery(filters), person: String(id) }, { preserveState: true });
  };

  if (ledger?.person) {
    return (
      <PersonLedger
        ledger={ledger}
        filters={filters}
        activeType={activeType}
        busy={busy}
        showPayment={showPayment}
        onShowPayment={setShowPayment}
        onFilter={(type) => applyFilters({ type, person: String(ledger.person.id) })}
      />
    );
  }

  const columns: Column<PersonRow>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (row) => <span className="font-semibold text-brand-navy">{row.name}</span>,
    },
    {
      id: "receivable",
      header: t("youWillReceive"),
      align: "right",
      cell: (row) => (
        <span className={row.receivableRemaining > MONEY_EPS ? "khata-net-receive" : "khata-amount-muted"}>
          {formatPkr(Math.max(row.receivableRemaining, 0))}
        </span>
      ),
    },
    {
      id: "payable",
      header: t("youWillPay"),
      align: "right",
      cell: (row) => (
        <span className={row.payableRemaining > MONEY_EPS ? "khata-net-pay" : "khata-amount-muted"}>
          {formatPkr(Math.max(row.payableRemaining, 0))}
        </span>
      ),
    },
    {
      id: "net",
      header: t("netBalance"),
      align: "right",
      cell: (row) => (
        <span className={khataNetClass(row.receivableRemaining, row.payableRemaining)}>
          {khataNetLabel(row.receivableRemaining, row.payableRemaining)}
        </span>
      ),
    },
    {
      id: "lastPayment",
      header: t("lastPayment"),
      cell: (row) => row.lastPaymentDate
        ? formatDisplayDate(row.lastPaymentDate)
        : <span className="khata-amount-muted">—</span>,
    },
    {
      id: "print",
      header: t("print"),
      cell: (row) => (
        <OutlineButton
          type="button"
          size="sm"
          title={`${t("printStatement")} ${row.name}`}
          aria-label={`${t("printStatement")} ${row.name}`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            router.get(`/people/khata/${row.id}/statement`);
          }}
        >
          <Printer className="h-4 w-4" aria-hidden />
          {t("print")}
        </OutlineButton>
      ),
    },
  ];

  return (
    <ListingPage
      className="khata-page"
      title={t("khata")}
      description={t("khataHelp")}
      breadcrumbs={[{ label: t("home"), href: "/" }, { label: t("khata") }]}
      exportPayload={{
        fileName: "khata",
        title: t("khata"),
        headers: [t("name"), t("youWillReceive"), t("youWillPay"), t("netBalance"), t("lastPayment")],
        rows: people.data.map((row) => [
          row.name,
          Math.max(row.receivableRemaining, 0),
          Math.max(row.payableRemaining, 0),
          row.receivableRemaining - row.payableRemaining,
          row.lastPaymentDate ?? "",
        ]),
      }}
      summaries={
        <>
          <SummaryCard
            label={t("youWillReceive")}
            tone="emerald"
            value={<span className="khata-net-receive">{formatPkr(summaries?.youWillReceive ?? 0)}</span>}
          />
          <SummaryCard
            label={t("youWillPay")}
            tone="danger"
            value={<span className="khata-net-pay">{formatPkr(summaries?.youWillPay ?? 0)}</span>}
          />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput
            value={filters.q ?? ""}
            onChange={(value) => applyFilters({ q: value, person: "" })}
            onSubmit={(value) => applyFilters({ q: value, person: "" })}
            placeholder={t("searchByName")}
          />
          <FilterSelect
            label={t("sort")}
            value={activeSort}
            onChange={(event) => applyFilters({ sort: event.target.value, person: "" })}
          >
            <option value="name">{t("name")}</option>
            <option value="balance">{t("highestBalance")}</option>
          </FilterSelect>
        </FilterBar>
      }
      footer={
        <Pagination
          page={people.current_page}
          pageSize={people.per_page}
          total={people.total}
          onPageChange={(page) =>
            router.get("/people/khata", { ...listQuery(filters), page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <Tabs
        className="mb-4"
        items={[
          { id: "all", label: t("all") },
          { id: "customers", label: t("customers") },
          { id: "suppliers", label: t("suppliers") },
        ]}
        value={activeSide}
        onChange={(side) => applyFilters({ side, person: "" })}
      />

      <div className="khata-table-desktop">
        <DataTable
          className="khata-table"
          columns={columns}
          rows={people.data}
          rowKey={(row) => String(row.id)}
          emptyTitle={t("noOutstandingBalances")}
          emptyDescription={t("khataEmptyHelp")}
          onRowClick={(row) => openLedger(row.id)}
        />
      </div>

      <div className="khata-card-list">
        {people.data.length === 0 ? (
          <EmptyState
            compact
            title={t("noOutstandingBalances")}
            description={t("khataEmptyHelp")}
          />
        ) : (
          people.data.map((row) => (
            <article key={row.id} className="khata-person-card">
              <button type="button" className="khata-person-card-main" onClick={() => openLedger(row.id)}>
                <span className="khata-person-card-name">{row.name}</span>
                {row.lastPaymentDate ? (
                  <span className="text-xs text-brand-muted">{t("lastPayment")} {formatDisplayDate(row.lastPaymentDate)}</span>
                ) : null}
                <span className={khataNetClass(row.receivableRemaining, row.payableRemaining)}>
                  {khataNetLabel(row.receivableRemaining, row.payableRemaining)}
                </span>
              </button>
              <OutlineButton
                type="button"
                size="sm"
                aria-label={`${t("printStatement")} ${row.name}`}
                onClick={() => router.get(`/people/khata/${row.id}/statement`)}
              >
                <Printer className="h-4 w-4" aria-hidden />
                {t("print")}
              </OutlineButton>
            </article>
          ))
        )}
      </div>
    </ListingPage>
  );
}

function PersonLedger({
  ledger,
  filters,
  activeType,
  busy,
  showPayment,
  onShowPayment,
  onFilter,
}: {
  ledger: NonNullable<Props["ledger"]>;
  filters: Props["filters"];
  activeType: TxFilter;
  busy: boolean;
  showPayment: boolean;
  onShowPayment: (open: boolean) => void;
  onFilter: (type: TxFilter) => void;
}) {
  const receive = Math.max(ledger.receivableRemaining, 0);
  const pay = Math.max(ledger.payableRemaining, 0);
  const customerTx = ledger.transactions.filter((row) => row.account === "customer");
  const supplierTx = ledger.transactions.filter((row) => row.account === "supplier");

  return (
    <DetailPage
      className="khata-page max-w-none"
      title={ledger.person.name}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("khata"), href: "/people/khata" },
        { label: ledger.person.name },
      ]}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <OutlineButton href="/people/khata">{t("backToList")}</OutlineButton>
          <PrimaryButton type="button" onClick={() => onShowPayment(true)}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("addPayment")}
          </PrimaryButton>
          <OutlineButton href={`/people/khata/${ledger.person.id}/statement`}>
            <Printer className="h-4 w-4" aria-hidden />
            {t("printStatement")}
          </OutlineButton>
        </div>
      }
      meta={
        <p className={`khata-ledger-net ${khataNetClass(receive, pay)}`}>
          {khataNetLabel(receive, pay)}
        </p>
      }
    >
      <div className="khata-filter-bar" role="tablist" aria-label={t("transactionFilters")}>
        {FILTER_OPTIONS.map((option) => (
          <OutlineButton
            key={option.id}
            type="button"
            size="sm"
            className={activeType === option.id ? "khata-filter-chip is-active" : "khata-filter-chip"}
            onClick={() => onFilter(option.id)}
          >
            {t(option.labelKey)}
          </OutlineButton>
        ))}
      </div>

      {customerTx.length > 0 ? (
        <TransactionSection title={t("customerAccount")} rows={customerTx} account="customer" />
      ) : null}

      {supplierTx.length > 0 ? (
        <TransactionSection title={t("supplierAccount")} rows={supplierTx} account="supplier" />
      ) : null}

      {customerTx.length === 0 && supplierTx.length === 0 ? (
        <p className="khata-empty-state">{t("noTransactionsMatch")}</p>
      ) : null}

      {showPayment ? (
        <AddPaymentModal
          personId={ledger.person.id}
          personName={ledger.person.name}
          query={filters.q ?? ""}
          type={activeType}
          busy={busy}
          onClose={() => onShowPayment(false)}
        />
      ) : null}
    </DetailPage>
  );
}

function TransactionSection({
  title,
  rows,
  account,
}: {
  title: string;
  rows: TransactionRow[];
  account: "customer" | "supplier";
}) {
  const boughtOrSold = account === "customer" ? t("youSold") : t("youBought");
  const paidOrReceived = account === "customer" ? t("youReceived") : t("youPaid");
  const stillOwe = account === "customer" ? t("theyStillOwe") : t("youStillOwe");

  return (
    <div className="khata-tx-section">
      <h3 className="khata-tx-title">{title}</h3>
      <div className="khata-tx-scroll">
        <Table>
          <thead>
            <tr>
              <th>{t("date")}</th>
              <th>{t("billNo")}</th>
              <th>{t("details")}</th>
              <th className="text-right">{boughtOrSold}</th>
              <th className="text-right">{paidOrReceived}</th>
              <th className="text-right">{stillOwe}</th>
              <th>{t("status")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const increase = account === "customer" ? row.debit : row.credit;
              const decrease = account === "customer" ? row.credit : row.debit;
              return (
                <tr key={row.id}>
                  <td className="whitespace-nowrap">{formatDisplayDate(row.date)}</td>
                  <td>
                    {row.href && row.voucherNumber ? (
                      <Link href={row.href} className="khata-history-link font-semibold">
                        {row.voucherNumber}
                      </Link>
                    ) : (
                      <span className="khata-amount-muted">{row.voucherNumber || "—"}</span>
                    )}
                  </td>
                  <td>
                    <span className="khata-tx-desc">
                      {khataTypeLabel(row.typeLabel)}
                      {row.description ? ` · ${translateKhataDescription(row.description)}` : ""}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">
                    {increase > MONEY_EPS ? formatPkr(increase) : <span className="khata-amount-muted">—</span>}
                  </td>
                  <td className="text-right tabular-nums">
                    {decrease > MONEY_EPS ? formatPkr(decrease) : <span className="khata-amount-muted">—</span>}
                  </td>
                  <td className="text-right tabular-nums">{formatPkr(row.runningBalance)}</td>
                  <td>
                    {row.paymentStatus ? <StatusBadge status={row.paymentStatus} /> : <span className="khata-amount-muted">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </div>
    </div>
  );
}

function AddPaymentModal({
  personId,
  personName,
  query,
  type,
  busy,
  onClose,
}: {
  personId: number;
  personName: string;
  query: string;
  type: string;
  busy: boolean;
  onClose: () => void;
}) {
  const form = useForm({
    payment_date: todayIsoDate(),
    amount: "",
  });
  const formError = (form.errors as Record<string, string | undefined>).form;
  const save = () => {
    form.transform((data) => ({
      payment_date: data.payment_date,
      amount: Number(data.amount) || 0,
    }));
    form.post(
      `/people/khata/${personId}/payments?q=${encodeURIComponent(query)}&type=${encodeURIComponent(type)}`,
      {
        preserveScroll: true,
        onSuccess: () => onClose(),
      },
    );
  };

  return (
    <Modal
      open
      title={t("addPayment")}
      description={`${t("addPayment")} — ${personName}`}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={form.processing || busy}>
            {t("cancel")}
          </OutlineButton>
          <PrimaryButton type="button" processing={form.processing || busy} onClick={save}>
            {t("save")}
          </PrimaryButton>
        </>
      }
    >
      <div className="space-y-3">
        <FormField id="khata-person" label={t("person")} value={personName} disabled />
        <FormField
          id="khata-date"
          label={t("date")}
          type="date"
          required
          value={form.data.payment_date}
          error={form.errors.payment_date}
          onChange={(event) => form.setData("payment_date", event.target.value)}
        />
        <FormField
          id="khata-amount"
          label={t("amount")}
          type="text"
          inputMode="decimal"
          required
          value={form.data.amount}
          error={form.errors.amount}
          onChange={(event) => form.setData("amount", event.target.value)}
        />
        {formError ? <p className="text-sm text-red-700">{formError}</p> : null}
      </div>
    </Modal>
  );
}
