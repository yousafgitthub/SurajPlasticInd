import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton, Select } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { SalesPersonOption } from "@/components/sales/salesMysqlTypes";
import { t } from "@/lib/labels";
import { simpleFieldError } from "@/lib/simpleFieldError";

export type QuickPersonRole = "customer" | "raw_supplier" | "dana_supplier";

type Props = {
  open: boolean;
  endpoint: string;
  title?: string;
  description?: string;
  defaultRole?: QuickPersonRole;
  showRole?: boolean;
  onClose: () => void;
  onCreated: (personId: number, people?: SalesPersonOption[]) => void;
  inertiaOnly?: string[];
};

function roleLabel(role: QuickPersonRole): string {
  if (role === "customer") return t("customer");
  if (role === "raw_supplier") return t("plasticSupplier");
  return t("danaSupplier");
}

function localizedPersonTitle(title: string): string {
  if (title === "Add person") return t("addPerson");
  if (title === "Add payee") return t("addPayee");
  return title;
}

function localizedPersonDescription(description: string): string {
  if (description === "Creates a person for this form. Existing names are reused instead of duplicated.") {
    return t("quickPersonHelp");
  }
  if (description === "Creates a customer or supplier for this payment. An existing person with the same name is reused.") {
    return t("paymentPersonHelp");
  }
  if (description === "Creates a person you can attach to this expense. This does not create a Khata balance.") {
    return t("expensePayeeHelp");
  }
  return description;
}

export function QuickAddPersonModal({
  open,
  endpoint,
  title = "Add person",
  description = "Creates a person for this form. Existing names are reused instead of duplicated.",
  defaultRole = "customer",
  showRole = false,
  onClose,
  onCreated,
  inertiaOnly = ["people", "flash"],
}: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<QuickPersonRole>(defaultRole);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (open) {
      setRole(defaultRole);
    }
  }, [open, defaultRole]);

  const reset = () => {
    setName("");
    setPhone("");
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (processing) return;
    setProcessing(true);
    setErrors({});
    router.post(
      endpoint,
      { name, phone, role },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdPersonId;
          if (id) {
            const nextPeople = (page.props as { people?: SalesPersonOption[] }).people;
            onCreated(id, nextPeople);
          }
          reset();
          onClose();
          setProcessing(false);
        },
        onError: (pageErrors) => {
          setErrors(pageErrors as Record<string, string>);
          setProcessing(false);
        },
        onFinish: () => setProcessing(false),
      },
    );
  };

  return (
    <Modal
      open={open}
      title={localizedPersonTitle(title)}
      description={localizedPersonDescription(description)}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            {t("cancel")}
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-person-form" processing={processing}>
            {t("savePerson")}
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-person-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {simpleFieldError(errors.form) ?? errors.form}
          </p>
        ) : null}
        <Field label={t("name")} htmlFor="quick-person-name" error={errors.name} required>
          <Input
            id="quick-person-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
        <Field label={t("phone")} htmlFor="quick-person-phone" error={errors.phone}>
          <Input id="quick-person-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </Field>
        {showRole ? (
          <Field label={t("role")} htmlFor="quick-person-role" error={errors.role} required>
            <Select
              id="quick-person-role"
              value={role}
              onChange={(event) => setRole(event.target.value as QuickPersonRole)}
            >
              {(["customer", "raw_supplier", "dana_supplier"] as QuickPersonRole[]).map((entry) => (
                <option key={entry} value={entry}>
                  {roleLabel(entry)}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </form>
    </Modal>
  );
}
