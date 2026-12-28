"use client";

import { useEffect, useRef } from "react";
import { DangerButton, OutlineButton, PrimaryButton } from "./Button";
import { t } from "@/lib/labels";
import { Modal } from "./Modal";

type ConfirmationDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  busy,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const Confirm = tone === "danger" ? DangerButton : PrimaryButton;
  const confirmText = confirmLabel ?? t("confirm");
  const cancelText = cancelLabel ?? t("cancel");
  const clicked = useRef(false);
  const wasBusy = useRef(false);

  useEffect(() => {
    if (open) clicked.current = false;
  }, [open]);

  useEffect(() => {
    if (wasBusy.current && !busy) clicked.current = false;
    wasBusy.current = Boolean(busy);
  }, [busy]);

  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={() => {
        if (busy) return;
        onCancel();
      }}
      size="sm"
      footer={
        <>
          <OutlineButton onClick={onCancel} disabled={busy}>
            {cancelText}
          </OutlineButton>
          <Confirm
            processing={busy}
            onClick={() => {
              if (busy || clicked.current) return;
              clicked.current = true;
              onConfirm();
            }}
          >
            {confirmText}
          </Confirm>
        </>
      }
    >
      <p className="text-sm text-brand-muted">{t("confirmNeedsChoice")}</p>
    </Modal>
  );
}
