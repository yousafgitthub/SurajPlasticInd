import { useState } from "react";
import { Link, router, useForm } from "@inertiajs/react";
import { AlertCircle, Banknote, Plus, Printer, ShoppingCart, TrendingUp } from "lucide-react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  Badge,
  DataTable,
  DetailPanel,
  FormField,
  Modal,
  OutlineButton,
  Pagination,
  PrimaryButton,
  SearchInput,
  SummaryCard,
  Table,
  type BadgeVariant,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatPkr } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { todayIsoDate } from "@/rawPlastic/utils";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";

const MONEY_EPS = 0.01;

type KhataStatus = "empty" | "unpaid" | "partial" | "paid";
type TxFilter = "all" | "purchases" | "sales" | "payments";

function khataStatus(total: number, remaining: number, paid = Math.max(total - remaining, 0)): KhataStatus {
  if (total <= MONEY_EPS && Math.abs(remaining) <= MONEY_EPS) {
    return "empty";
  }
  if (remaining <= MONEY_EPS) {
    return "paid";
  }
  if (paid > MONEY_EPS) {
    return "partial";
  }
  return "unpaid";
}

function KhataStatusBadge({ status }: { status: KhataStatus }) {
  if (status === "empty") {
    return null;
  }
  if (status === "paid") {
    return <Badge variant="success">Paid</Badge>;
  }
  if (status === "partial") {
    return <Badge variant="warning">Partial</Badge>;
  }
  return <Badge variant="danger">Unpaid</Badge>;
}

function remainingClass(status: KhataStatus) {
  if (status === "paid") {
    return "khata-amount-settled";
  }
  if (status === "empty") {
    return "khata-amount-muted";
  }
  return "khata-amount-remaining";
}

function typeBadgeVariant(transactionType: string): BadgeVariant {
  switch (transactionType) {
    case "sale":
    case "bag_sale":
    case "dana_sale":
      return "info";
    case "customer_payment":
      return "success";
    case "dana_purchase":
    case "waste_purchase":
    case "purchase":
      return "warning";
    case "supplier_payment":
    case "payroll_payment":
      return "success";
    case "payroll":
      return "neutral";
    default:
      return "neutral";
  }
}

function paymentStatusLabel(status: string | null): string | null {
  if (!status) {
    return null;
  }
  if (status === "paid") {
    return "Paid";
  }
  if (status === "partial") {
    return "Partial";
  }
  if (status === "unpaid") {
    return "Unpaid";
  }
  return status;
}

type PersonRow = {
  id: number;
  name: string;
  remaining: number;
  receivableRemaining: number;
  payableRemaining: number;
  total: number;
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
  filters: { person?: string; q?: string; type?: string };
};

const FILTER_OPTIONS: Array<{ id: TxFilter; label: string }> = [
  { id: "all", label: "All Transactions" },
  { id: "purchases", label: "Purchases" },
  { id: "sales", label: "Sales" },
  { id: "payments", label: "Payments" },
];

export function PeopleKhataMysql({ people, ledger, filters }: Props) {
  const busy = useMutationBusy();
  const [showPayment, setShowPayment] = useState(false);
  const activeType = (filters.type as TxFilter) || "all";

  const applyFilters = (patch: Record<string, string>) => {
    router.get("/people/khata", { ...filters, ...patch, page: "1" }, { preserveState: true, replace: true });
  };

  const columns: Column<PersonRow>[] = [
    {
      id: "name",
      header: "Name",
      cell: (row) => {
        const status = khataStatus(row.total, row.remaining);
        return (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="font-semibold text-brand-navy">{row.name}</span>
            <KhataStatusBadge status={status} />
          </span>
        );
      },
    },
    {
      id: "receivable",
      header: "Customer receivable",
      align: "right",
      cell: (row) => (
        <span className={row.receivableRemaining > MONEY_EPS ? remainingClass("unpaid") : "khata-amount-muted"}>
          {formatPkr(Math.max(row.receivableRemaining, 0))}
        </span>
      ),
    },
    {
      id: "payable",
      header: "Supplier payable",
      align: "right",
      cell: (row) => (
        <span className={row.payableRemaining > MONEY_EPS ? remainingClass("unpaid") : "khata-amount-muted"}>
          {formatPkr(Math.max(row.payableRemaining, 0))}
        </span>
      ),
    },
    {
      id: "total",
      header: "Open total",
      align: "right",
      cell: (row) => <span className="khata-amount-total">{formatPkr(row.remaining)}</span>,
    },
    {
      id: "actions",
      header: "Actions",
      cell: (row) => (
        <OutlineButton
          type="button"
          size="sm"
          title={`Print statement for ${row.name}`}
          aria-label={`Print statement for ${row.name}`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            router.get(`/people/khata/${row.id}/statement`);
          }}
        >
          <Printer className="h-4 w-4" aria-hidden />
          <span className="sr-only">Print statement</span>
          <span className="hidden sm:inline">Print</span>
        </OutlineButton>
      ),
    },
  ];

  const customer = ledger?.customerAccount ?? { totalSales: 0, totalReceived: 0, receivable: 0 };
  const supplier = ledger?.supplierAccount ?? { totalPurchases: 0, totalPaid: 0, payable: 0 };
  const customerTx = (ledger?.transactions ?? []).filter((row) => row.account === "customer");
  const supplierTx = (ledger?.transactions ?? []).filter((row) => row.account === "supplier");
  const showCustomer =
    activeType === "all" || activeType === "sales" || activeType === "payments" || customerTx.length > 0;
  const showSupplier =
    activeType === "all" || activeType === "purchases" || activeType === "payments" || supplierTx.length > 0;

  return (
    <ListingPage
      className="khata-page"
      title="Khata"
      description="Customer and supplier accounts stay separate. Open people show receivable and payable without netting."
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "Khata" }]}
      filters={
        <SearchInput
          value={filters.q ?? ""}
          onChange={(value) => applyFilters({ q: value, person: filters.person ?? "", type: activeType })}
          onSubmit={(value) => applyFilters({ q: value, person: filters.person ?? "", type: activeType })}
          placeholder="Search by name"
        />
      }
      footer={
        <Pagination
          page={people.current_page}
          pageSize={people.per_page}
          total={people.total}
          onPageChange={(page) =>
            router.get("/people/khata", { ...filters, type: activeType, page: String(page) }, { preserveState: true })
          }
        />
      }
    >
      <DataTable
        className="khata-table"
        columns={columns}
        rows={people.data}
        rowKey={(row) => String(row.id)}
        emptyTitle="No outstanding balances"
        rowClassName={(row) => (filters.person === String(row.id) ? "is-selected" : undefined)}
        onRowClick={(row) =>
          router.get(
            "/people/khata",
            { q: filters.q ?? "", person: String(row.id), type: activeType },
            { preserveState: true },
          )
        }
      />

      {ledger?.person ? (
        <DetailPanel
          title={ledger.person.name}
          className="mt-6"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <PrimaryButton type="button" onClick={() => setShowPayment(true)}>
                <Plus className="h-4 w-4" aria-hidden />
                Add Payment
              </PrimaryButton>
            </div>
          }
        >
          <div className="khata-account-stack">
            <section className="khata-account-panel khata-account-customer">
              <header className="khata-account-heading">
                <h3>Customer account</h3>
                <p>Sales raise receivable. Money received lowers it.</p>
              </header>
              <div className="khata-account-cards">
                <SummaryCard
                  className="khata-metric-card"
                  label="Total sales"
                  accent="slate"
                  icon={ShoppingCart}
                  value={<span className="khata-amount-total">{formatPkr(customer.totalSales ?? 0)}</span>}
                />
                <SummaryCard
                  className="khata-metric-card"
                  label="Total received"
                  accent="teal"
                  icon={Banknote}
                  value={<span className="khata-amount-paid">{formatPkr(customer.totalReceived ?? 0)}</span>}
                />
                <SummaryCard
                  className="khata-metric-card"
                  label="Customer receivable"
                  accent="green"
                  icon={TrendingUp}
                  value={
                    <span className={remainingClass((customer.receivable ?? 0) > MONEY_EPS ? "unpaid" : "paid")}>
                      {formatPkr(Math.max(customer.receivable ?? 0, 0))}
                    </span>
                  }
                />
              </div>
            </section>

            <section className="khata-account-panel khata-account-supplier">
              <header className="khata-account-heading">
                <h3>Supplier account</h3>
                <p>Purchases raise payable. Money paid lowers it.</p>
              </header>
              <div className="khata-account-cards">
                <SummaryCard
                  className="khata-metric-card"
                  label="Total purchases"
                  accent="slate"
                  icon={ShoppingCart}
                  value={<span className="khata-amount-total">{formatPkr(supplier.totalPurchases ?? 0)}</span>}
                />
                <SummaryCard
                  className="khata-metric-card"
                  label="Total paid"
                  accent="teal"
                  icon={Banknote}
                  value={<span className="khata-amount-paid">{formatPkr(supplier.totalPaid ?? 0)}</span>}
                />
                <SummaryCard
                  className="khata-metric-card"
                  label="Supplier payable"
                  accent="orange"
                  icon={AlertCircle}
                  value={
                    <span className={remainingClass((supplier.payable ?? 0) > MONEY_EPS ? "unpaid" : "paid")}>
                      {formatPkr(Math.max(supplier.payable ?? 0, 0))}
                    </span>
                  }
                />
              </div>
            </section>
          </div>

          <div className="khata-filter-bar" role="tablist" aria-label="Transaction filters">
            {FILTER_OPTIONS.map((option) => (
              <OutlineButton
                key={option.id}
                type="button"
                size="sm"
                className={activeType === option.id ? "khata-filter-chip is-active" : "khata-filter-chip"}
                onClick={() => applyFilters({ type: option.id, person: String(ledger.person.id) })}
              >
                {option.label}
              </OutlineButton>
            ))}
          </div>

          {showCustomer ? (
            <TransactionSection
              title="Customer transactions"
              emptyLabel={
                (customer.totalSales ?? 0) <= MONEY_EPS && (customer.totalReceived ?? 0) <= MONEY_EPS
                  ? "No customer sales or receipts for this person."
                  : "No customer transactions match this filter."
              }
              rows={customerTx}
              balanceCaption="Customer receivable"
            />
          ) : null}

          {showSupplier ? (
            <TransactionSection
              title="Supplier transactions"
              emptyLabel={
                (supplier.totalPurchases ?? 0) <= MONEY_EPS && (supplier.totalPaid ?? 0) <= MONEY_EPS
                  ? "No supplier purchases or payments for this person."
                  : "No supplier transactions match this filter."
              }
              rows={supplierTx}
              balanceCaption="Supplier payable"
            />
          ) : null}
        </DetailPanel>
      ) : (
        <p className="mt-4 text-sm text-brand-muted">Select a person to see customer and supplier ledgers.</p>
      )}

      {ledger?.person && showPayment ? (
        <AddPaymentModal
          personId={ledger.person.id}
          personName={ledger.person.name}
          query={filters.q ?? ""}
          type={activeType}
          busy={busy}
          onClose={() => setShowPayment(false)}
        />
      ) : null}
    </ListingPage>
  );
}

function TransactionSection({
  title,
  emptyLabel,
  rows,
  balanceCaption,
}: {
  title: string;
  emptyLabel: string;
  rows: TransactionRow[];
  balanceCaption: string;
}) {
  return (
    <div className="khata-tx-section">
      <h3 className="khata-tx-title">{title}</h3>
      {rows.length === 0 ? (
        <p className="khata-empty-state">{emptyLabel}</p>
      ) : (
        <div className="khata-tx-scroll">
          <Table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Voucher</th>
                <th>Type</th>
                <th>Description</th>
                <th className="text-right">Debit</th>
                <th className="text-right">Credit</th>
                <th className="text-right">{balanceCaption}</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const statusLabel = paymentStatusLabel(row.paymentStatus);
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
                      <Badge variant={typeBadgeVariant(row.transactionType)}>{row.typeLabel}</Badge>
                    </td>
                    <td>
                      <span className="khata-tx-desc">{row.description}</span>
                    </td>
                    <td className="text-right tabular-nums">
                      {row.debit > MONEY_EPS ? (
                        <span className={row.account === "customer" ? "khata-amount-remaining" : "khata-amount-paid"}>
                          {formatPkr(row.debit)}
                        </span>
                      ) : (
                        <span className="khata-amount-muted">—</span>
                      )}
                    </td>
                    <td className="text-right tabular-nums">
                      {row.credit > MONEY_EPS ? (
                        <span className={row.account === "customer" ? "khata-amount-paid" : "khata-amount-remaining"}>
                          {formatPkr(row.credit)}
                        </span>
                      ) : (
                        <span className="khata-amount-muted">—</span>
                      )}
                    </td>
                    <td className="text-right tabular-nums">
                      <span
                        className={
                          Math.abs(row.runningBalance) <= MONEY_EPS
                            ? "khata-amount-settled"
                            : row.runningBalance > 0
                              ? "khata-amount-remaining"
                              : "khata-amount-paid"
                        }
                      >
                        {formatPkr(row.runningBalance)}
                      </span>
                    </td>
                    <td>
                      {statusLabel ? (
                        <Badge
                          variant={
                            statusLabel === "Paid" ? "success" : statusLabel === "Partial" ? "warning" : "danger"
                          }
                        >
                          {statusLabel}
                        </Badge>
                      ) : (
                        <span className="khata-amount-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}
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
      title="Add payment"
      description={`Record a payment for ${personName}. Direction follows open receivable or payable.`}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <OutlineButton type="button" onClick={onClose}>
            Cancel
          </OutlineButton>
          <PrimaryButton type="button" processing={form.processing || busy} onClick={save}>
            Save payment
          </PrimaryButton>
        </>
      }
    >
      <div className="space-y-3">
        <FormField id="khata-person" label="Person" value={personName} disabled />
        <FormField
          id="khata-date"
          label="Date"
          type="date"
          required
          value={form.data.payment_date}
          error={form.errors.payment_date}
          onChange={(event) => form.setData("payment_date", event.target.value)}
        />
        <FormField
          id="khata-amount"
          label="Amount"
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
