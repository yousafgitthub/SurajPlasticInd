import type { FormEvent } from "react";
import { useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import { t } from "@/lib/labels";
import { simpleFieldError } from "@/lib/simpleFieldError";

type ExpenseCategoryOption = { id: number | string; name: string };

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (categoryId: number, categories?: ExpenseCategoryOption[]) => void;
  inertiaOnly?: string[];
};

export function QuickAddExpenseCategoryModal({
  open,
  onClose,
  onCreated,
  inertiaOnly = ["categories", "flash"],
}: Props) {
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState(false);

  const reset = () => {
    setName("");
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (processing) return;
    setProcessing(true);
    setErrors({});
    router.post(
      "/mis/quick-master/expense-categories",
      { name },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdExpenseCategoryId;
          if (id) {
            const nextCategories = (page.props as { categories?: ExpenseCategoryOption[] }).categories;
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
      title={t("addExpenseCategory")}
      description={t("quickExpenseCategoryHelp")}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            {t("cancel")}
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-expense-category-form" processing={processing}>
            {t("saveExpenseCategory")}
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-expense-category-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {simpleFieldError(errors.form) ?? errors.form}
          </p>
        ) : null}
        <Field label={t("categoryName")} htmlFor="quick-expense-cat-name" error={errors.name} required>
          <Input
            id="quick-expense-cat-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
      </form>
    </Modal>
  );
}
