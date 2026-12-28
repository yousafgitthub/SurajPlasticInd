"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useFactoryStore } from "@/store/FactoryStore";
import { useSubmitLock } from "@/lib/useSubmitLock";
import {
  Field,
  Input,
  Modal,
  OutlineButton,
  PrimaryButton,
  Select,
  useToast,
} from "@/components/ui";
import { t } from "@/lib/labels";

type PersonPickerProps = {
  value: string;
  onChange: (personId: string) => void;
  label?: string;
  error?: string;
  roleFilter?: "raw_supplier" | "dana_supplier" | "customer" | "worker";
};

export function PersonPicker({
  value,
  onChange,
  label = t("supplierPerson"),
  error,
  roleFilter = "raw_supplier",
}: PersonPickerProps) {
  const { state, upsertPerson } = useFactoryStore();
  const toast = useToast();
  const { busy, run } = useSubmitLock();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [formError, setFormError] = useState("");

  const options = useMemo(() => {
    return state.people
      .filter((person) => !roleFilter || person.roles.includes(roleFilter))
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.people, roleFilter]);

  return (
    <>
      <Field label={label} htmlFor="person-picker" error={error} required>
        <div className="flex gap-2">
          <Select
            id="person-picker"
            value={value}
            aria-invalid={error ? true : undefined}
            onChange={(event) => onChange(event.target.value)}
          >
            <option value="">{t("selectPerson")}</option>
            {options.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
                {person.phone ? ` · ${person.phone}` : ""}
              </option>
            ))}
          </Select>
          <OutlineButton type="button" onClick={() => setOpen(true)} title={t("addPersonNoDuplicate")}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("new")}
          </OutlineButton>
        </div>
      </Field>

      <Modal
        open={open}
        title={t("addPerson")}
        description={t("quickPersonHelp")}
        onClose={() => setOpen(false)}
        footer={
          <>
            <OutlineButton type="button" onClick={() => setOpen(false)}>
              {t("cancel")}
            </OutlineButton>
            <PrimaryButton
              type="button"
              processing={busy}
              onClick={() =>
                run(() => {
                  const result = upsertPerson({
                    name,
                    phone,
                    roles: [roleFilter],
                  });
                  if (!result.ok) {
                    setFormError(result.errors[0] ?? t("couldNotSave"));
                    return false;
                  }
                  onChange(result.person.id);
                  setOpen(false);
                  setName("");
                  setPhone("");
                  setFormError("");
                  toast.push({ tone: "success", title: t("personAdded"), description: result.person.name });
                })
              }
            >
              {t("savePerson")}
            </PrimaryButton>
          </>
        }
      >
        <div className="space-y-3">
          {formError ? (
            <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
              {formError}
            </p>
          ) : null}
          <Field label={t("name")} htmlFor="new-person-name" required>
            <Input id="new-person-name" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label={t("phone")} htmlFor="new-person-phone" hint={t("duplicatePersonHelp")}>
            <Input id="new-person-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
