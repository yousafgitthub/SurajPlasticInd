import type { FormEvent } from "react";
import { useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { BagProductOption } from "@/components/bags/bagProductionTypes";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (productId: number, products?: BagProductOption[]) => void;
  inertiaOnly?: string[];
};

export function QuickAddProductModal({
  open,
  onClose,
  onCreated,
  inertiaOnly = ["products", "flash"],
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
      "/mis/quick-master/products",
      { name },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdProductId;
          if (id) {
            const nextProducts = (page.props as { products?: BagProductOption[] }).products;
            onCreated(id, nextProducts);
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
      title="Add bag product"
      description="Creates an active product for bag production, orders, and invoices."
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            Cancel
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-product-form" processing={processing}>
            Save product
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-product-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {errors.form}
          </p>
        ) : null}
        <Field label="Product name" htmlFor="quick-product-name" error={errors.name} required>
          <Input
            id="quick-product-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
      </form>
    </Modal>
  );
}
