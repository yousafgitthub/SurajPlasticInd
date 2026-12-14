import type { FormEvent } from "react";
import { useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";

type ExpenseItemOption = { id: number | string; name: string; category_id: number };

type Props = {
  open: boolean;
  categoryId: string;
  categoryName?: string;
  onClose: () => void;
  onCreated: (itemId: number, items?: ExpenseItemOption[]) => void;
  inertiaOnly?: string[];
};

export function QuickAddExpenseItemModal({
  open,
  categoryId,
  categoryName,
  onClose,
  onCreated,
  inertiaOnly = ["expenseItems", "flash"],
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
    if (!categoryId) {
      setErrors({ category_id: "Select an expense category first." });
      return;
    }
    setProcessing(true);
    setErrors({});
    router.post(
      "/mis/quick-master/expense-items",
      { category_id: Number(categoryId), name },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdExpenseItemId;
          if (id) {
            const nextItems = (page.props as { expenseItems?: ExpenseItemOption[] }).expenseItems;
            onCreated(id, nextItems);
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
      title="Add expense item"
      description={
        categoryName
          ? `Creates an active item under “${categoryName}”.`
          : "Creates an active expense item for the selected category."
      }
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            Cancel
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-expense-item-form" processing={processing}>
            Save item
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-expense-item-form" className="space-y-3" onSubmit={submit}>
        {errors.form || errors.category_id ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {errors.form || errors.category_id}
          </p>
        ) : null}
        <Field label="Item name" htmlFor="quick-expense-item-name" error={errors.name} required>
          <Input
            id="quick-expense-item-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            placeholder="e.g. Floor Tiles"
          />
        </Field>
      </form>
    </Modal>
  );
}
