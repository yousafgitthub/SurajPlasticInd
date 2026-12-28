"use client";

import { useId } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";

export type TabItem = {
  id: string;
  label: string;
  disabled?: boolean;
  disabledReason?: string;
};

type TabsProps = {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
};

export function Tabs({ items, value, onChange, className }: TabsProps) {
  const baseId = useId();
  return (
    <div className={cx("tabs", className)} role="tablist" aria-label={t("tabSections")}>
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            id={`${baseId}-${item.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${baseId}-panel-${item.id}`}
            disabled={item.disabled}
            title={item.disabled ? item.disabledReason : undefined}
            className={cx("tab", selected && "tab-active")}
            onClick={() => onChange(item.id)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

type TabPanelProps = {
  id: string;
  activeId: string;
  children: React.ReactNode;
  className?: string;
};

export function TabPanel({ id, activeId, children, className }: TabPanelProps) {
  if (id !== activeId) return null;
  return (
    <div role="tabpanel" id={`panel-${id}`} className={className}>
      {children}
    </div>
  );
}
