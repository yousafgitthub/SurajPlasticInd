import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton, Select } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { BagHallOption, BagMachineOption } from "@/components/bags/bagProductionTypes";
import { t } from "@/lib/labels";
import { simpleFieldError } from "@/lib/simpleFieldError";

type Props = {
  open: boolean;
  halls: BagHallOption[];
  hallId?: string;
  onClose: () => void;
  onCreated: (machineId: number, hallId: number, machines?: BagMachineOption[]) => void;
  inertiaOnly?: string[];
};

export function QuickAddMachineModal({
  open,
  halls,
  hallId = "",
  onClose,
  onCreated,
  inertiaOnly = ["machines", "flash"],
}: Props) {
  const [name, setName] = useState("");
  const [selectedHallId, setSelectedHallId] = useState(hallId);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedHallId(hallId || (halls[0] ? String(halls[0].id) : ""));
    }
  }, [open, hallId, halls]);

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
      "/mis/quick-master/machines",
      { name, hall_id: selectedHallId },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdMachineId;
          if (id) {
            const nextMachines = (page.props as { machines?: BagMachineOption[] }).machines;
            onCreated(id, Number(selectedHallId), nextMachines);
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
      title={t("addMachine")}
      description={t("quickMachineHelp")}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            {t("cancel")}
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-machine-form" processing={processing}>
            {t("saveMachine")}
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-machine-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {simpleFieldError(errors.form) ?? errors.form}
          </p>
        ) : null}
        <Field label={t("productionHall")} htmlFor="quick-machine-hall" error={errors.hall_id} required>
          <Select
            id="quick-machine-hall"
            value={selectedHallId}
            onChange={(event) => setSelectedHallId(event.target.value)}
            required
          >
            {halls.length === 0 ? <option value="">{t("noHalls")}</option> : null}
            {halls.map((hall) => (
              <option key={hall.id} value={String(hall.id)}>
                {hall.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("machineName")} htmlFor="quick-machine-name" error={errors.name} required>
          <Input
            id="quick-machine-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
      </form>
    </Modal>
  );
}
