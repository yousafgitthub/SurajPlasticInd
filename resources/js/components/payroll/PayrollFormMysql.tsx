import { useMemo, useState } from "react";
import { useForm, usePage } from "@inertiajs/react";
import { FormPage } from "@/components/patterns/FormPage";
import { QuickAddOperatorModal } from "@/components/masters/QuickAddOperatorModal";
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
import { formatRs } from "@/lib/format";
import { parseNumericInput } from "@/lib/numericInput";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { todayIsoDate } from "@/rawPlastic/utils";

type PayrollDetail = {
  id: number;
  number: string;
  date: string;
  personId: number;
  amount: number;
  paidAmount: number;
  paymentMethod: string;
  status: string;
};

type PersonOption = { id: number; name: string; phone?: string };

type Props = {
  payroll: PayrollDetail | null;
  people: PersonOption[];
  prefillPersonId?: number | null;
};

export function PayrollFormMysql({ payroll, people, prefillPersonId }: Props) {
  const toast = useToast();
  const busy = useMutationBusy();
  const locked = payroll?.status === "posted" || payroll?.status === "cancelled";
  const [confirmPost, setConfirmPost] = useState(false);
  const [operatorModal, setOperatorModal] = useState(false);
  const page = usePage<{ people?: PersonOption[] }>();
  const workerList = page.props.people?.length ? page.props.people : people;

  const form = useForm({
    payroll_date: payroll?.date ?? todayIsoDate(),
    person_id: payroll?.personId ? String(payroll.personId) : prefillPersonId ? String(prefillPersonId) : "",
    amount: payroll?.amount != null && payroll.amount !== 0 ? String(payroll.amount) : "",
    paid_amount: payroll?.paidAmount != null && payroll.paidAmount !== 0 ? String(payroll.paidAmount) : "",
    payment_method: payroll?.paymentMethod ?? "cash",
    post: false,
  });

  const remaining = useMemo(() => {
    const amount = parseNumericInput(form.data.amount) || 0;
    const paid = parseNumericInput(form.data.paid_amount) || 0;
    return Math.max(amount - paid, 0);
  }, [form.data.amount, form.data.paid_amount]);

  const formError = (form.errors as Record<string, string | undefined>).form;

  const submit = (post: boolean) => {
    form.transform((data) => ({
      ...data,
      amount: Number(data.amount) || 0,
      paid_amount: Number(data.paid_amount) || 0,
      post,
    }));
    const options = {
      onError: () => toast.push({ tone: "danger" as const, title: "Could not save payroll" }),
    };
    if (payroll) {
      form.put(`/people/payroll/${payroll.id}`, options);
    } else {
      form.post("/people/payroll", options);
    }
  };

  return (
    <>
      <QuickAddOperatorModal
        open={operatorModal}
        inertiaOnly={["people", "flash"]}
        onClose={() => setOperatorModal(false)}
        onCreated={(id) => {
          setOperatorModal(false);
          form.setData("person_id", String(id));
        }}
      />
      <FormPage
        title={payroll ? `Edit ${payroll.number}` : "New payroll"}
        description="Amount is what this person is owed. Paid is optional. Remaining goes to their khata."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Payroll", href: "/people/payroll" },
          { label: payroll ? payroll.number : "New" },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/people/payroll/${payroll?.id}`}>Back to detail</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/people/payroll">Cancel</OutlineButton>
              <SecondaryButton type="button" processing={form.processing || busy} onClick={() => submit(false)}>
                Save draft
              </SecondaryButton>
              <PrimaryButton type="button" processing={form.processing || busy} onClick={() => setConfirmPost(true)}>
                Post payroll
              </PrimaryButton>
            </>
          )
        }
      >
        <FormSection title="Payroll">
          <FormField
            id="payroll-date"
            label="Date"
            type="date"
            required
            disabled={locked}
            value={form.data.payroll_date}
            onChange={(event) => form.setData("payroll_date", event.target.value)}
          />
          <Field label="Worker / operator" htmlFor="person" required>
            <SelectWithAdd addLabel="Add worker" disabled={locked} onAdd={() => setOperatorModal(true)}>
              <Select
                id="person"
                value={form.data.person_id}
                disabled={locked}
                onChange={(event) => form.setData("person_id", event.target.value)}
              >
                <option value="">Select person</option>
                {workerList.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                    {person.phone ? ` · ${person.phone}` : ""}
                  </option>
                ))}
              </Select>
            </SelectWithAdd>
          </Field>
          <FormField
            id="amount"
            label="Amount"
            type="text"
            inputMode="decimal"
            required
            disabled={locked}
            value={form.data.amount}
            error={form.errors.amount}
            onChange={(event) => form.setData("amount", event.target.value)}
          />
          <FormField
            id="paid"
            label="Paid amount"
            type="text"
            inputMode="decimal"
            disabled={locked}
            value={form.data.paid_amount}
            error={form.errors.paid_amount}
            onChange={(event) => form.setData("paid_amount", event.target.value)}
          />
          <Field label="Payment method" htmlFor="method">
            <Select
              id="method"
              value={form.data.payment_method}
              disabled={locked}
              onChange={(event) => form.setData("payment_method", event.target.value)}
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <FormField id="remaining" label="Remaining" readOnly value={formatRs(remaining)} />
        </FormSection>
      </FormPage>
      <ConfirmationDialog
        open={confirmPost}
        title="Post this payroll?"
        description="Posting writes the amount and any payment to this person's khata. It will not create a second payment document."
        confirmLabel="Post payroll"
        tone="primary"
        onCancel={() => setConfirmPost(false)}
        onConfirm={() => {
          setConfirmPost(false);
          submit(true);
        }}
      />
    </>
  );
}
