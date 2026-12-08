import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton, Select } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { SalesPersonOption } from "@/components/sales/salesMysqlTypes";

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

const ROLE_LABELS: Record<QuickPersonRole, string> = {
  customer: "Customer",
  raw_supplier: "Waste supplier",
  dana_supplier: "Dana supplier",
};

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
      title={title}
      description={description}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            Cancel
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-person-form" processing={processing}>
            Save person
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-person-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {errors.form}
          </p>
        ) : null}
        <Field label="Name" htmlFor="quick-person-name" error={errors.name} required>
          <Input
            id="quick-person-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
        <Field label="Phone" htmlFor="quick-person-phone" error={errors.phone}>
          <Input id="quick-person-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </Field>
        {showRole ? (
          <Field label="Role" htmlFor="quick-person-role" error={errors.role} required>
            <Select
              id="quick-person-role"
              value={role}
              onChange={(event) => setRole(event.target.value as QuickPersonRole)}
            >
              {(Object.keys(ROLE_LABELS) as QuickPersonRole[]).map((entry) => (
                <option key={entry} value={entry}>
                  {ROLE_LABELS[entry]}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </form>
    </Modal>
  );
}
