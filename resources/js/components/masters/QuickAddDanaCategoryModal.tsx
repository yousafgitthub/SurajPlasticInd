import type { FormEvent } from "react";
import { useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { DanaCategoryOption } from "@/components/dana/danaProductionTypes";
import { t } from "@/lib/labels";
import { simpleFieldError } from "@/lib/simpleFieldError";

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

  const title = purpose === "scrap" ? t("addScrapType") : t("addDataType");
  const description =
    purpose === "scrap"
      ? t("quickScrapCategoryHelp")
      : t("quickDanaCategoryHelp");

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
            {t("cancel")}
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-dana-category-form" processing={processing}>
            {t("save")}
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-dana-category-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {simpleFieldError(errors.form) ?? errors.form}
          </p>
        ) : null}
        <Field
          label={purpose === "scrap" ? t("scrapType") : t("dataType")}
          htmlFor="quick-dana-cat-name"
          error={errors.name}
          required
        >
          <Input id="quick-dana-cat-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </Field>
        {purpose === "good" ? (
          <Field label={t("defaultColorLabel")} htmlFor="quick-dana-default-color" error={errors.default_color} required hint={t("appliedWhenTypeChosen")}>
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