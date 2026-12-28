"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cx } from "@/lib/cx";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { t } from "@/lib/labels";
import { LoadingState } from "./LoadingState";

export type SortDir = "asc" | "desc";

export type Column<T> = {
  id: string;
  header: string;
  sortable?: boolean;
  align?: "left" | "right" | "center";
  className?: string;
  cell: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number | null | undefined;
};

type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  sortBy?: string;
  sortDir?: SortDir;
  onSortChange?: (sortBy: string, sortDir: SortDir) => void;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  className?: string;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  error,
  onRetry,
  emptyTitle = t("noRecords"),
  emptyDescription = t("emptyListHelp"),
  emptyAction,
  sortBy,
  sortDir = "asc",
  onSortChange,
  onRowClick,
  rowClassName,
  className,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className={cx("table-wrap p-4", className)}>
        <LoadingState rows={5} label={t("loadingTable")} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={cx("table-wrap", className)}>
        <ErrorState title={t("listCouldNotLoad")} description={error} onRetry={onRetry} />
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className={cx("table-wrap", className)}>
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} compact />
      </div>
    );
  }

  return (
    <div className={cx("table-wrap", className)}>
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => {
              const active = sortBy === column.id;
              const ariaSort = !column.sortable ? undefined : active ? (sortDir === "asc" ? "ascending" : "descending") : "none";
              return (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cx(
                    column.align === "right" && "text-right is-numeric",
                    column.align === "center" && "text-center",
                    column.className,
                  )}
                >
                  {column.sortable && onSortChange ? (
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-1 rounded-sm font-semibold text-brand-muted hover:text-brand-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-emerald"
                      onClick={() => {
                        if (active) onSortChange(column.id, sortDir === "asc" ? "desc" : "asc");
                        else onSortChange(column.id, "asc");
                      }}
                    >
                      {column.header}
                      {active ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden />
                      )}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className={cx(onRowClick && "cursor-pointer", rowClassName?.(row))}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={
                onRowClick
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
              tabIndex={onRowClick ? 0 : undefined}
            >
              {columns.map((column) => (
                <td
                  key={column.id}
                  className={cx(
                    column.align === "right" && "text-right is-numeric",
                    column.align === "center" && "text-center",
                    column.id === "number" || column.id === "date" ? "is-nowrap" : undefined,
                    column.className,
                  )}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function sortRows<T>(rows: T[], column: Column<T> | undefined, dir: SortDir) {
  if (!column?.sortValue) return rows;
  const copy = [...rows];
  copy.sort((a, b) => {
    const av = column.sortValue?.(a);
    const bv = column.sortValue?.(b);
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === "number" && typeof bv === "number") return dir === "asc" ? av - bv : bv - av;
    return dir === "asc"
      ? String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" })
      : String(bv).localeCompare(String(av), undefined, { numeric: true, sensitivity: "base" });
  });
  return copy;
}
