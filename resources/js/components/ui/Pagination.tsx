"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { OutlineButton } from "./Button";
import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";

type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  className?: string;
  disabled?: boolean;
};

export function Pagination({ page, pageSize, total, onPageChange, className, disabled }: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize) || 1);
  const safePage = Math.min(Math.max(page, 1), pageCount);
  const from = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, total);

  return (
    <div className={cx("pagination", className)}>
      <p className="text-sm text-brand-muted">
        {total === 0 ? `0 ${t("records")}` : `${t("showing")} ${from}–${to} ${t("of")} ${total}`}
      </p>
      <div className="flex items-center gap-2">
        <OutlineButton
          size="sm"
          disabled={disabled || safePage <= 1}
          aria-label={t("previousPage")}
          onClick={() => onPageChange(safePage - 1)}
        >
          <ChevronLeft className="pagination-chevron h-4 w-4" aria-hidden />
          {t("prev")}
        </OutlineButton>
        <span className="text-sm font-medium text-brand-text" aria-live="polite">
          {t("page")} {safePage} {t("of")} {pageCount}
        </span>
        <OutlineButton
          size="sm"
          disabled={disabled || safePage >= pageCount}
          aria-label={t("nextPage")}
          onClick={() => onPageChange(safePage + 1)}
        >
          {t("next")}
          <ChevronRight className="pagination-chevron h-4 w-4" aria-hidden />
        </OutlineButton>
      </div>
    </div>
  );
}
