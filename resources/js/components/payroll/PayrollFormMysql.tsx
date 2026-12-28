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
import { t } from "@/lib/labels";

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
      onError: () => toast.push({ tone: "danger" as const, title: t("couldNotSavePayroll") }),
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
        title={payroll ? `${t("edit")} ${payroll.number}` : t("newPayrollForm")}
        description={t("payrollFormHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("payroll"), href: "/people/payroll" },
          { label: payroll ? payroll.number : t("new") },
        ]}
        errorSummary={formError ? <p>{formError}</p> : null}
        footer={
          locked ? (
            <OutlineButton href={`/people/payroll/${payroll?.id}`}>{t("backToDetail")}</OutlineButton>
          ) : (
            <>
              <OutlineButton href="/people/payroll">{t("cancel")}</OutlineButton>
              <SecondaryButton type="button" processing={form.processing || busy} onClick={() => submit(false)}>
                {t("saveForLater")}
              </SecondaryButton>
              <PrimaryButton type="button" processing={form.processing || busy} onClick={() => setConfirmPost(true)}>
                {t("confirmPayroll")}
              </PrimaryButton>
            </>
          )
        }
      >
        <FormSection title={t("payroll")}>
          <FormField
            id="payroll-date"
            label={t("date")}
            type="date"
            required
            disabled={locked}
            value={form.data.payroll_date}
            onChange={(event) => form.setData("payroll_date", event.target.value)}
            error={form.errors.payroll_date}
          />
          <Field label={t("workerOperatorRequired")} htmlFor="person" required error={form.errors.person_id}>
            <SelectWithAdd addLabel={t("addWorker")} disabled={locked} onAdd={() => setOperatorModal(true)}>
              <Select
                id="person"
                value={form.data.person_id}
                disabled={locked}
                onChange={(event) => form.setData("person_id", event.target.value)}
              >
                <option value="">{t("selectPerson")}</option>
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
            label={t("amount")}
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
            label={t("paidAmount")}
            type="text"
            inputMode="decimal"
            disabled={locked}
            value={form.data.paid_amount}
            error={form.errors.paid_amount}
            onChange={(event) => form.setData("paid_amount", event.target.value)}
          />
          <Field label={t("paymentMethod")} htmlFor="method" error={form.errors.payment_method}>
            <Select
              id="method"
              value={form.data.payment_method}
              disabled={locked}
              onChange={(event) => form.setData("payment_method", event.target.value)}
            >
              <option value="cash">{t("cash")}</option>
              <option value="bank">{t("bank")}</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
              <option value="other">{t("other")}</option>
            </Select>
          </Field>
          <FormField id="remaining" label={t("stillToPay")} readOnly value={formatRs(remaining)} />
        </FormSection>
      </FormPage>
      <ConfirmationDialog
        open={confirmPost}
        title={t("confirmPayrollQuestion")}
        description={t("confirmPayrollHelp")}
        confirmLabel={t("confirmPayroll")}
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
