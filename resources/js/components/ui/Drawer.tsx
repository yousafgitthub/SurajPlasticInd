"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "./Button";
import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";

type DrawerProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  side?: "right" | "left";
  /** md ≈ 420px, lg ≈ 560px (full-width on small screens). */
  size?: "md" | "lg";
  className?: string;
};

export function Drawer({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  side = "right",
  size = "md",
  className,
}: DrawerProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Only run when `open` flips — do not depend on `onClose` identity or every parent
  // re-render (e.g. typing in amount fields) will re-focus the first control.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.querySelector<HTMLElement>("button, [href], input, select, textarea")?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cx(
          "drawer-panel",
          size === "lg" && "drawer-panel-lg",
          side === "left" ? "drawer-left" : "drawer-right",
          className,
        )}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <div>
            <h2 id={titleId} className="section-title">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-1 text-sm text-brand-muted">
                {description}
              </p>
            ) : null}
          </div>
          <Button variant="icon" aria-label={t("closePanel")} onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </header>
        <div className="drawer-body">{children}</div>
        {footer ? <footer className="modal-footer">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}
