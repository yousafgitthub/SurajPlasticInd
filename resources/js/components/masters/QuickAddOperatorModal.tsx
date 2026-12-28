import type { FormEvent } from "react";
import { useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { DanaOperatorOption } from "@/components/dana/danaProductionTypes";
import { t } from "@/lib/labels";
import { simpleFieldError } from "@/lib/simpleFieldError";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (operatorId: number, operators?: DanaOperatorOption[]) => void;
  inertiaOnly?: string[];
};

export function QuickAddOperatorModal({
  open,
  onClose,
  onCreated,
  inertiaOnly = ["operators", "flash"],
}: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState(false);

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
      "/mis/quick-master/operators",
      { name, phone },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdOperatorId;
          if (id) {
            const nextOperators = (page.props as { operators?: DanaOperatorOption[] }).operators;
            onCreated(id, nextOperators);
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
      title={t("addOperator")}
      description={t("quickOperatorHelp")}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            {t("cancel")}
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-operator-form" processing={processing}>
            {t("saveOperator")}
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-operator-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {simpleFieldError(errors.form) ?? errors.form}
          </p>
        ) : null}
        <Field label={t("operator")} htmlFor="quick-operator-name" error={errors.name} required>
          <Input id="quick-operator-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </Field>
        <Field label={t("phone")} htmlFor="quick-operator-phone" error={errors.phone}>
          <Input id="quick-operator-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
