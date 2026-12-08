import { useMemo, useState } from "react";
import { router, useForm } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { FormPage } from "@/components/patterns/FormPage";
import {
  ConfirmationDialog,
  Field,
  FormField,
  FormSection,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  Select,
  SelectWithAdd,
  useToast,
} from "@/components/ui";
import { QuickAddPersonModal } from "@/components/masters/QuickAddPersonModal";
import { formatPkr } from "@/lib/format";
import { todayIsoDate } from "@/rawPlastic/utils";
import type { OpenTarget, PaymentDetail, SalesPersonOption } from "./salesMysqlTypes";

type Alloc = { key: string; target_type: string; target_id: string; amount: number | string };

type Props = {
  payment: PaymentDetail | null;
  people: SalesPersonOption[];
  openTargets: OpenTarget[];
  prefill: { personId?: number | null; invoiceId?: string | null; direction?: string } | null;
};

function newKey() {
  return `alloc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function PaymentFormMysql({ payment, people, openTargets, prefill }: Props) {
  const toast = useToast();
  const locked = payment?.status === "posted" || payment?.status === "cancelled";
  const [confirmPost, setConfirmPost] = useState(false);
  const [personModalOpen, setPersonModalOpen] = useState(false);
  const defaultType = (prefill?.direction ?? payment?.direction ?? "in") === "in" ? "sales_invoice" : "plastic_receipt";
  const [allocations, setAllocations] = useState<Alloc[]>(
    payment?.allocations.length
      ? payment.allocations.map((line) => ({
          key: String(line.id),
          target_type: line.targetType,
          target_id: String(line.targetId),
          amount: line.amount,
        }))
      : prefill?.invoiceId
        ? [{ key: newKey(), target_type: "sales_invoice", target_id: String(prefill.invoiceId), amount: "" }]
        : [],
  );

  const form = useForm({
    payment_date: payment?.date ?? todayIsoDate(),
    person_id: payment?.personId ? String(payment.personId) : prefill?.personId ? String(prefill.personId) : "",
    direction: payment?.direction ?? prefill?.direction ?? "in",
    amount: payment?.amount != null ? String(payment.amount) : "",
    method: payment?.method ?? "cash",
    reference: payment?.reference ?? "",
    post: false,
  });

  const allocated = useMemo(
    () => allocations.reduce((sum, line) => sum + (Number(line.amount) || 0), 0),
    [allocations],
  );
  const unallocated = Math.max((Number(form.data.amount) || 0) - allocated, 0);
  const formError = (form.errors as Record<string, string | undefined>).form;

  const reloadTargets = (personId: string, direction: string) => {
    router.get(
      payment ? `/sales/payments/${payment.id}/edit` : "/sales/payments/new",
      { person: personId, direction, invoice: prefill?.invoiceId ?? "" },
      { preserveState: false },
    );
  };

  const submit = (post: boolean) => {
    if (unallocated > 0.01) {
      toast.push({
        tone: "danger",
        title: `Allocate the remaining ${formatPkr(unallocated)} to open documents.`,
      });
      return;
    }
    form.transform((data) => ({
      ...data,
      amount: Number(data.amount) || 0,
      post,
      allocations: allocations
        .filter((line) => line.target_id && Number(line.amount) > 0)
        .map((line) => ({
          target_type: line.target_type,
          target_id: String(line.target_id),
          amount: Number(line.amount) || 0,
        })),
    }));
    const options = { onError: () => toast.push({ tone: "danger" as const, title: "Could not save payment" }) };
    if (payment) {
      form.put(`/sales/payments/${payment.id}`, options);
    } else {
      form.post("/sales/payments", options);
    }
  };

  return (
    <>
      <FormPage
        title={payment ? `Edit ${payment.number}` : "New payment"}
        description="Allocate the full amount to open invoices or purchases. Unallocated payments are not allowed."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Payments", href: "/sales/payments" },
          { label: payment ? payment.number : "New" },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/sales/payments/${payment?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/sales/payments">Cancel</OutlineButton>
              <SecondaryButton type="button" processing={form.processing} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" processing={form.processing} onClick={() => setConfirmPost(true)}>
                Post
              </PrimaryButton>
            </>
          )
        }
      >
        <FormSection title="Header">
          <FormField
            id="pay-date"
            label="Date"
            type="date"
            required
            disabled={locked}
            value={form.data.payment_date}
            onChange={(event) => form.setData("payment_date", event.target.value)}
          />
          <Field label="Person" htmlFor="person" required>
            <SelectWithAdd addLabel="Add person" disabled={locked} onAdd={() => setPersonModalOpen(true)}>
              <Select
                id="person"
                value={form.data.person_id}
                disabled={locked}
                onChange={(event) => {
                  form.setData("person_id", event.target.value);
                  reloadTargets(event.target.value, form.data.direction);
                }}
              >
                <option value="">Select person</option>
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </Select>
            </SelectWithAdd>
          </Field>
          <Field label="Direction" htmlFor="direction" required>
            <Select
              id="direction"
              value={form.data.direction}
              disabled={locked}
              onChange={(event) => {
                form.setData("direction", event.target.value);
                reloadTargets(form.data.person_id, event.target.value);
              }}
            >
              <option value="in">Receipt in</option>
              <option value="out">Payment out</option>
            </Select>
          </Field>
          <FormField
            id="amount"
            label="Amount"
            type="text" inputMode="decimal"
            min="0"
            step="0.01"
            required
            disabled={locked}
            value={form.data.amount || ""}
            onChange={(event) => form.setData("amount", event.target.value)}
          />
          <Field label="Method" htmlFor="method" required>
            <Select
              id="method"
              value={form.data.method}
              disabled={locked}
              onChange={(event) => form.setData("method", event.target.value)}
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <FormField
            id="reference"
            label="Reference"
            disabled={locked}
            value={form.data.reference}
            onChange={(event) => form.setData("reference", event.target.value)}
          />
        </FormSection>

        <FormSection
          title="Allocations"
          description="Required. Allocate the full payment amount to open documents."
          actions={
            locked ? null : (
              <OutlineButton
                type="button"
                size="sm"
                onClick={() =>
                  setAllocations((current) => [
                    ...current,
                    { key: newKey(), target_type: defaultType, target_id: "", amount: "" },
                  ])
                }
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add allocation
              </OutlineButton>
            )
          }
        >
          <div className="sm:col-span-2 space-y-3">
            {allocations.length === 0 ? (
              <p className="text-sm text-red-700">Add allocations that cover the full payment amount.</p>
            ) : null}
            {allocations.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-lg border border-brand-border p-3 md:grid-cols-12">
                <div className="md:col-span-7">
                  <Field label={`Document ${index + 1}`} htmlFor={`t-${line.key}`} required>
                    <Select
                      id={`t-${line.key}`}
                      value={line.target_id}
                      disabled={locked}
                      onChange={(event) => {
                        const target = openTargets.find((entry) => String(entry.id) === event.target.value);
                        setAllocations((current) =>
                          current.map((entry) =>
                            entry.key === line.key
                              ? {
                                  ...entry,
                                  target_id: event.target.value,
                                  target_type: target?.targetType ?? entry.target_type,
                                  amount: entry.amount || (target?.outstanding != null ? String(target.outstanding) : ""),
                                }
                              : entry,
                          ),
                        );
                      }}
                    >
                      <option value="">Select document</option>
                      {openTargets.map((target) => (
                        <option key={`${target.targetType}-${target.id}`} value={target.id}>
                          {target.label} · {formatPkr(target.outstanding)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-4">
                  <FormField
                    id={`a-${line.key}`}
                    label="Amount"
                    type="text" inputMode="decimal"
                    min="0"
                    step="0.01"
                    disabled={locked}
                    value={line.amount || ""}
                    onChange={(event) =>
                      setAllocations((current) =>
                        current.map((entry) =>
                          entry.key === line.key ? { ...entry, amount: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex items-end md:col-span-1">
                  <OutlineButton
                    type="button"
                    className="w-full"
                    disabled={locked}
                    onClick={() => setAllocations((current) => current.filter((entry) => entry.key !== line.key))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </OutlineButton>
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <div className="grid gap-3 rounded-lg border border-brand-border bg-white p-4 sm:grid-cols-3">
          <p className="text-sm">
            Amount <span className="block font-semibold tabular-nums">{formatPkr(Number(form.data.amount) || 0)}</span>
          </p>
          <p className="text-sm">
            Allocated <span className="block font-semibold tabular-nums">{formatPkr(allocated)}</span>
          </p>
          <p className="text-sm">
            Unallocated{" "}
            <span className={`block font-semibold tabular-nums ${unallocated > 0.01 ? "text-red-700" : ""}`}>
              {formatPkr(unallocated)}
            </span>
          </p>
          {unallocated > 0.01 ? (
            <p className="sm:col-span-3 text-sm text-red-700">
              Allocate the remaining {formatPkr(unallocated)} before saving or posting.
            </p>
          ) : null}
        </div>
      </FormPage>

      <ConfirmationDialog
        open={confirmPost}
        title="Post this payment?"
        description={`This will write one khata ${form.data.direction === "in" ? "receipt" : "payment"} of ${formatPkr(Number(form.data.amount) || 0)}.`}
        confirmLabel="Post"
        tone="primary"
        busy={form.processing}
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => submit(true)}
      />

      <QuickAddPersonModal
        open={personModalOpen}
        endpoint="/sales/payments/person"
        title="Add person"
        description="Creates a customer or supplier for this payment. An existing person with the same name is reused."
        showRole
        defaultRole={form.data.direction === "out" ? "raw_supplier" : "customer"}
        inertiaOnly={["people", "openTargets", "flash"]}
        onClose={() => setPersonModalOpen(false)}
        onCreated={(id) => {
          setPersonModalOpen(false);
          form.setData("person_id", String(id));
          router.get(
            payment ? `/sales/payments/${payment.id}/edit` : "/sales/payments/new",
            { person: String(id), direction: form.data.direction, invoice: prefill?.invoiceId ?? "" },
            { preserveState: true, preserveScroll: true, only: ["people", "openTargets", "flash"] },
          );
          toast.push({ tone: "success", title: "Person added" });
        }}
      />
    </>
  );
}
