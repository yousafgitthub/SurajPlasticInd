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
  label = "Supplier / person",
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
            <option value="">Select person</option>
            {options.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
                {person.phone ? ` · ${person.phone}` : ""}
              </option>
            ))}
          </Select>
          <OutlineButton type="button" onClick={() => setOpen(true)} title="Add person without creating a duplicate">
            <Plus className="h-4 w-4" aria-hidden />
            New
          </OutlineButton>
        </div>
      </Field>

      <Modal
        open={open}
        title="Add person"
        description="One person record can hold multiple roles. Matching name or phone is blocked."
        onClose={() => setOpen(false)}
        footer={
          <>
            <OutlineButton type="button" onClick={() => setOpen(false)}>
              Cancel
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
                    setFormError(result.errors[0] ?? "Could not save.");
                    return false;
                  }
                  onChange(result.person.id);
                  setOpen(false);
                  setName("");
                  setPhone("");
                  setFormError("");
                  toast.push({ tone: "success", title: "Person added", description: result.person.name });
                })
              }
            >
              Save person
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
          <Field label="Name" htmlFor="new-person-name" required>
            <Input id="new-person-name" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="new-person-phone" hint="Used to prevent duplicate people.">
            <Input id="new-person-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
