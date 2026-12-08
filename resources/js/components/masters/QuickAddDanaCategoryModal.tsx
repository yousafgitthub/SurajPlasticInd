import type { FormEvent } from "react";
import { useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { DanaCategoryOption } from "@/components/dana/danaProductionTypes";

type Purpose = "good" | "scrap";

type Props = {
  open: boolean;
  purpose: Purpose;
  onClose: () => void;
  onCreated: (categoryId: number, categories?: DanaCategoryOption[]) => void;
  inertiaOnly?: string[];
};

export function QuickAddDanaCategoryModal({ open, purpose, onClose, onCreated, inertiaOnly = ["categories", "flash"] }: Props) {
  const [name, setName] = useState("");
  const [defaultColor, setDefaultColor] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState(false);

  const reset = () => {
    setName("");
    setDefaultColor("");
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (processing) return;
    setProcessing(true);
    setErrors({});
    router.post(
      "/mis/quick-master/dana-categories",
      {
        name,
        purpose,
        default_color: purpose === "good" ? defaultColor : null,
      },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdDanaCategoryId;
          if (id) {
            const nextCategories = (page.props as { categories?: DanaCategoryOption[] }).categories;
            onCreated(id, nextCategories);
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

  const title = purpose === "scrap" ? "Add scrap type" : "Add data type";
  const description =
    purpose === "scrap"
      ? "Creates an active scrap / waste category for Dana production batches."
      : "Creates an active good Dana output type (Washing Dana stock).";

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
          <PrimaryButton type="submit" form="quick-add-dana-category-form" processing={processing}>
            Save
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-dana-category-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {errors.form}
          </p>
        ) : null}
        <Field
          label={purpose === "scrap" ? "Scrap / waste type name" : "Data type name"}
          htmlFor="quick-dana-cat-name"
          error={errors.name}
          required
        >
          <Input id="quick-dana-cat-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </Field>
        {purpose === "good" ? (
          <Field label="Default color label" htmlFor="quick-dana-default-color" error={errors.default_color} required hint="Applied when this type is chosen; you can change color per line.">
            <Input
              id="quick-dana-default-color"
              value={defaultColor}
              onChange={(event) => setDefaultColor(event.target.value)}
              required
            />
          </Field>
        ) : null}
      </form>
    </Modal>
  );
}