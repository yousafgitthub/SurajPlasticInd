"use client";

import { DangerButton, OutlineButton, PrimaryButton } from "./Button";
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
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  busy,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const Confirm = tone === "danger" ? DangerButton : PrimaryButton;
  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <OutlineButton onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </OutlineButton>
          <Confirm onClick={onConfirm} disabled={busy} aria-busy={busy || undefined}>
            {confirmLabel}
          </Confirm>
        </>
      }
    >
      <p className="text-sm text-brand-muted">This action needs a clear choice before it continues.</p>
    </Modal>
  );
}
