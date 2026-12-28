"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/labels";
import { OutlineButton } from "./Button";

function countActiveFilters(root: HTMLElement) {
  let count = 0;
  root.querySelectorAll("select").forEach((select) => {
    const value = select.value.trim().toLowerCase();
    const defaultValue = (select.options[0]?.value ?? "").trim().toLowerCase();
    if (value && value !== "all" && value !== defaultValue) count += 1;
  });
  root.querySelectorAll('input[type="date"]').forEach((input) => {
    if ((input as HTMLInputElement).value) count += 1;
  });
  root.querySelectorAll('[aria-pressed="true"]').forEach((button) => {
    const label = button.textContent?.trim().toLowerCase() ?? "";
    if (label && label !== "all") count += 1;
  });
  return count;
}

function hasFilterControls(root: HTMLElement) {
  return Boolean(
    root.querySelector(".filter-control, .date-range, .filter-bar-actions, select, input[type='date'], [aria-pressed]"),
  );
}

export function PhoneFilters({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeCount, setActiveCount] = useState(0);
  const [showToggle, setShowToggle] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => {
      setActiveCount(countActiveFilters(root));
      setShowToggle(hasFilterControls(root));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    root.addEventListener("change", update);
    return () => {
      observer.disconnect();
      root.removeEventListener("change", update);
    };
  }, [children]);

  return (
    <div ref={rootRef} className={open ? "phone-filters is-open" : "phone-filters"}>
      {showToggle ? (
        <div className="phone-filters-bar">
          <OutlineButton
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
          >
            {t("filters")}{activeCount ? ` (${activeCount})` : ""}
          </OutlineButton>
        </div>
      ) : null}
      {children}
    </div>
  );
}
