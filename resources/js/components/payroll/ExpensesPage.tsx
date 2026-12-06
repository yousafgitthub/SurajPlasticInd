"use client";

import { useMemo, useState } from "react";
import { ListingPage } from "@/components/patterns/ListingPage";
import {
  ConfirmationDialog,
  DataTable,
  DateRangeFilter,
  Field,
  FilterBar,
  FilterSelect,
  FormField,
  FormSection,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  SearchInput,
  Select,
  StatusBadge,
  SummaryCard,
  Textarea,
  useToast,
  type Column,
  type DateRange,
} from "@/components/ui";
import type { ExpenseRecord, OperatorPayMethod } from "@/payroll/types";
import { expenseHallLabel } from "@/payroll/utils";
import { formatRs } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import { useSubmitLock } from "@/lib/useSubmitLock";
import { useFactoryStore } from "@/store/FactoryStore";

export function ExpensesPage() {
  const toast = useToast();
  const { busy, run } = useSubmitLock();
  const { state, saveExpense, cancelExpense, ready, persistenceNote } = useFactoryStore();
  const [date, setDate] = useState(todayIsoDate());
  const [categoryId, setCategoryId] = useState(state.expenseCategories[0]?.id ?? "");
  const [hallId, setHallId] = useState("hall_general");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<OperatorPayMethod>("cash");
  const [description, setDescription] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"unpaid" | "paid">("paid");
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmPost, setConfirmPost] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [hallFilter, setHallFilter] = useState("all");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });

  const hallOptions = [
    ...state.halls.map((hall) => ({ id: hall.id, name: hall.name })),
    { id: "hall_general", name: "General" },
  ];

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.expenses.filter((expense) => {
      if (categoryFilter !== "all" && expense.categoryId !== categoryFilter) return false;
      if (hallFilter !== "all" && expense.hallId !== hallFilter) return false;
      if (range.from && expense.date < range.from) return false;
      if (range.to && expense.date > range.to) return false;
      if (!needle) return true;
      const category = state.expenseCategories.find((entry) => entry.id === expense.categoryId)?.name ?? "";
      return (
        expense.number.toLowerCase().includes(needle) ||
        expense.description.toLowerCase().includes(needle) ||
        category.toLowerCase().includes(needle)
      );
    });
  }, [state.expenses, state.expenseCategories, categoryFilter, hallFilter, range, query]);

  const columns: Column<ExpenseRecord>[] = [
    { id: "number", header: "Ref", cell: (row) => <span className="font-semibold">{row.number}</span> },
    { id: "date", header: "Date", cell: (row) => row.date },
    {
      id: "category",
      header: "Category",
      cell: (row) => state.expenseCategories.find((entry) => entry.id === row.categoryId)?.name ?? "—",
    },
    {
      id: "hall",
      header: "Hall",
      cell: (row) => expenseHallLabel(row.hallId, state.halls),
    },
    { id: "amount", header: "Amount", align: "right", cell: (row) => formatRs(row.amount) },
    { id: "method", header: "Method", cell: (row) => row.paymentMethod },
    { id: "pay", header: "Payment", cell: (row) => <StatusBadge status={row.paymentStatus} /> },
    { id: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    {
      id: "actions",
      header: "",
      cell: (row) =>
        row.status !== "cancelled" ? (
          <OutlineButton
            type="button"
            size="sm"
            onClick={() => {
              const result = cancelExpense(row.id);
              if (!result.ok) toast.push({ tone: "danger", title: "Could not cancel", description: result.errors[0] });
              else toast.push({ tone: "success", title: "Expense cancelled" });
            }}
          >
            Cancel
          </OutlineButton>
        ) : null,
    },
  ];

  const persist = (status: "draft" | "posted") => {
    const result = saveExpense({
      date,
      categoryId,
      hallId,
      amount: Number(amount) || 0,
      paymentMethod,
      description,
      attachmentName,
      paymentStatus,
      status,
    });
    if (!result.ok) {
      setErrors(result.errors);
      toast.push({ tone: "danger", title: "Could not save expense", description: result.errors[0] });
      return false;
    }
    setErrors([]);
    toast.push({
      tone: "success",
      title: status === "posted" ? "Expense posted" : "Draft saved",
      description: `${result.expense.number}. Finance log updated once. ${persistenceNote}`,
    });
    setAmount("");
    setDescription("");
    setAttachmentName("");
  };

  const postedTotal = state.expenses
    .filter((expense) => expense.status === "posted")
    .reduce((sum, expense) => sum + expense.amount, 0);

  return (
    <ListingPage
      title="Expenses"
      description="Hall-wise factory costs. General stays General unless you pick Hall A/B/C. One finance-log posting per expense — no duplicate ledger rows."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "People & Finance" },
        { label: "Expenses" },
      ]}
      summaries={
        <>
          <SummaryCard label="Expenses" value={String(state.expenses.length)} hint={persistenceNote} />
          <SummaryCard label="Posted total" value={formatRs(postedTotal)} tone="danger" />
          <SummaryCard label="Finance log rows" value={String(state.financeLog.length)} tone="blue" />
        </>
      }
      filters={
        <FilterBar>
          <SearchInput value={query} onChange={setQuery} placeholder="Search ref or description..." aria-label="Search expenses" />
          <DateRangeFilter value={range} onChange={setRange} />
          <FilterSelect label="Category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="all">All categories</option>
            {state.expenseCategories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </FilterSelect>
          <FilterSelect label="Hall" value={hallFilter} onChange={(e) => setHallFilter(e.target.value)}>
            <option value="all">All halls</option>
            {hallOptions.map((hall) => (
              <option key={hall.id} value={hall.id}>{hall.name}</option>
            ))}
          </FilterSelect>
        </FilterBar>
      }
    >
      <FormSection title="New expense">
        {errors.length ? (
          <div className="sm:col-span-2 rounded-card border border-[#fecaca] bg-[#fef2f2] p-3 text-sm text-[#991b1b]">
            <ul className="list-disc pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          </div>
        ) : null}
        <FormField id="ex-date" label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        <Field label="Category" htmlFor="ex-cat" required>
          <Select id="ex-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {state.expenseCategories
              .filter((category) => category.active)
              .map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
          </Select>
        </Field>
        <Field label="Hall allocation" htmlFor="ex-hall" required>
          <Select id="ex-hall" value={hallId} onChange={(e) => setHallId(e.target.value)}>
            {hallOptions.map((hall) => (
              <option key={hall.id} value={hall.id}>{hall.name}</option>
            ))}
          </Select>
        </Field>
        <FormField id="ex-amt" label="Amount PKR" type="text" inputMode="decimal" min="0" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label="Payment method" htmlFor="ex-method">
          <Select id="ex-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as OperatorPayMethod)}>
            <option value="cash">Cash</option>
            <option value="bank">Bank</option>
            <option value="jazzcash">JazzCash</option>
            <option value="easypaisa">Easypaisa</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Payment status" htmlFor="ex-pay">
          <Select id="ex-pay" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as "unpaid" | "paid")}>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
          </Select>
        </Field>
        <FormField
          id="ex-attach"
          label="Attachment name"
          value={attachmentName}
          onChange={(e) => setAttachmentName(e.target.value)}
          placeholder="Optional filename / receipt ref"
        />
        <div className="sm:col-span-2">
          <Field label="Description" htmlFor="ex-desc">
            <Textarea id="ex-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2 flex justify-end gap-2">
          <SecondaryButton type="button" processing={busy} onClick={() => run(() => persist("draft"))}>Save draft</SecondaryButton>
          <PrimaryButton type="button" processing={busy} onClick={() => setConfirmPost(true)}>Post expense</PrimaryButton>
        </div>
      </FormSection>

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(row) => row.id}
          loading={!ready}
          emptyTitle="No expenses"
          emptyDescription="Record electricity, gas, repair, kitchen, maintenance, or other costs."
        />
      </div>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this expense?"
        description="Writes one finance-log entry. Hall stays single-allocation (no silent multi-hall split)."
        confirmLabel="Post expense"
        tone="primary"
        busy={busy}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => run(() => persist("posted"))}
      />
    </ListingPage>
  );
}
