import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { router } from "@inertiajs/react";
import { Field, Input, Modal, OutlineButton, PrimaryButton, Textarea } from "@/components/ui";
import { readQuickMasterFlash } from "@/lib/quickMasterFlash";
import type { ServerColor } from "@/components/rawPlastic/receivingServerTypes";
import { t } from "@/lib/labels";
import { simpleFieldError } from "@/lib/simpleFieldError";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (colorId: number, colors?: ServerColor[]) => void;
  inertiaOnly?: string[];
};

function normalizeHex(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

export function QuickAddColorModal({ open, onClose, onCreated, inertiaOnly = ["categories", "colors", "flash"] }: Props) {
  const [name, setName] = useState("");
  const [colorCode, setColorCode] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState(false);

  const preview = useMemo(() => {
    const code = normalizeHex(colorCode);
    return /^#[0-9A-Fa-f]{6}$/.test(code) ? code : null;
  }, [colorCode]);

  const reset = () => {
    setName("");
    setColorCode("");
    setDescription("");
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (processing) return;
    setProcessing(true);
    setErrors({});
    router.post(
      "/mis/quick-master/material-colors",
      {
        name,
        color_code: colorCode.trim() ? normalizeHex(colorCode) : null,
        description: description || null,
      },
      {
        preserveState: true,
        preserveScroll: true,
        only: inertiaOnly,
        onSuccess: (page) => {
          const id = readQuickMasterFlash(page).createdColorId;
          if (id) {
            const nextColors = (page.props as { colors?: ServerColor[] }).colors;
            onCreated(id, nextColors);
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
      title={t("addColor")}
      description={t("quickColorHelp")}
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <>
          <OutlineButton type="button" onClick={onClose} disabled={processing}>
            {t("cancel")}
          </OutlineButton>
          <PrimaryButton type="submit" form="quick-add-color-form" processing={processing}>
            {t("saveColor")}
          </PrimaryButton>
        </>
      }
    >
      <form id="quick-add-color-form" className="space-y-3" onSubmit={submit}>
        {errors.form ? (
          <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#991b1b]" role="alert">
            {simpleFieldError(errors.form) ?? errors.form}
          </p>
        ) : null}
        <Field label={t("colorName")} htmlFor="quick-color-name" error={errors.name} required>
          <Input id="quick-color-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </Field>
        <Field label={t("colorCode")} htmlFor="quick-color-code" error={errors.color_code} hint={t("optional")}>
          <div className="flex items-center gap-3">
            <Input
              id="quick-color-code"
              value={colorCode}
              placeholder="#RRGGBB"
              className="font-mono"
              onChange={(event) => setColorCode(event.target.value)}
            />
            <input
              type="color"
              aria-label={t("pickColor")}
              value={preview ?? "#cccccc"}
              disabled={!preview}
              className="h-10 w-12 cursor-pointer rounded border border-brand-border disabled:opacity-50"
              onChange={(event) => setColorCode(event.target.value)}
            />
          </div>
        </Field>
        <Field label={t("description")} htmlFor="quick-color-desc" error={errors.description}>
          <Textarea id="quick-color-desc" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}