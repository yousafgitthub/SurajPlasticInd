import type { FormEvent } from "react";
import { useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { DanaHallOption } from "@/components/dana/danaProductionTypes";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (hallId: number, halls?: DanaHallOption[]) => void;
  inertiaOnly?: string[];
};

export function QuickAddHallModal({
  open,
  onClose,
  onCreated,
  inertiaOnly = ["halls", "flash"],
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
      "/mis/quick-master/halls",
      { name },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdHallId;
          if (id) {
            const nextHalls = (page.props as { halls?: DanaHallOption[] }).halls;
            onCreated(id, nextHalls);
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
      title="Add production hall"
      description="Creates an active production hall for production, expenses, and bag batches."
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            Cancel
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-hall-form" processing={processing}>
            Save hall
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-hall-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {errors.form}
          </p>
        ) : null}
        <Field label="Production hall name" htmlFor="quick-hall-name" error={errors.name} required>
          <Input
            id="quick-hall-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
      </form>
    </Modal>
  );
}
