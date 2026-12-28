import type { FormEvent } from "react";
import { useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton, Textarea } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { ServerCategory } from "@/components/rawPlastic/receivingServerTypes";
import { t } from "@/lib/labels";
import { simpleFieldError } from "@/lib/simpleFieldError";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (categoryId: number, categories?: ServerCategory[]) => void;
};

export function QuickAddCategoryModal({ open, onClose, onCreated }: Props) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isUnsortedBucket, setIsUnsortedBucket] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState(false);

  const reset = () => {
    setName("");
    setDescription("");
    setIsUnsortedBucket(false);
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (processing) return;
    setProcessing(true);
    setErrors({});
    router.post(
      "/mis/quick-master/material-categories",
      {
        name,
        description: description || null,
        is_unsorted_bucket: isUnsortedBucket,
      },
      {
        preserveState: true,
        preserveScroll: true,
        only: ["categories", "colors", "flash"],
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdCategoryId;
          if (id) {
            const nextCategories = (page.props as { categories?: ServerCategory[] }).categories;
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

  return (
    <Modal
      open={open}
      title={t("addCategory")}
      description={t("quickCategoryHelp")}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            {t("cancel")}
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-category-form" processing={processing}>
            {t("saveCategory")}
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-category-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {simpleFieldError(errors.form) ?? errors.form}
          </p>
        ) : null}
        <Field label={t("categoryName")} htmlFor="quick-cat-name" error={errors.name} required>
          <Input id="quick-cat-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </Field>
        <Field label={t("description")} htmlFor="quick-cat-desc" error={errors.description}>
          <Textarea id="quick-cat-desc" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isUnsortedBucket}
            onChange={(event) => setIsUnsortedBucket(event.target.checked)}
          />
          {t("mixedUnsortedBucket")}
        </label>
      </form>
    </Modal>
  );
}