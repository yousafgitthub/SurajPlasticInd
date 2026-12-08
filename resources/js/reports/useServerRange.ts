import { router, usePage } from "@inertiajs/react";
import type { DateRange } from "@/components/ui";

export type ServerReportFilters = {
  from: string;
  to: string;
  product_id: string;
  person_id: string;
  category_id: string;
  color: string;
};

type FilterOption = { id: number | string; name: string };

export type ReportFilterOptions = {
  products?: FilterOption[];
  people?: FilterOption[];
  categories?: FilterOption[];
  colors?: FilterOption[];
};

const EMPTY: ServerReportFilters = {
  from: "",
  to: "",
  product_id: "",
  person_id: "",
  category_id: "",
  color: "",
};

function currentPath(): string {
  return window.location.pathname;
}

function compact(filters: ServerReportFilters): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value) {
      query[key] = value;
    }
  }
  return query;
}

export function useServerRange() {
  const page = usePage<{
    filters?: Partial<ServerReportFilters>;
    filterOptions?: ReportFilterOptions;
  }>();
  const filters: ServerReportFilters = { ...EMPTY, ...page.props.filters };
  const range: DateRange = { from: filters.from, to: filters.to };

  function visit(next: Partial<ServerReportFilters>) {
    router.get(currentPath(), compact({ ...filters, ...next }), {
      preserveScroll: true,
      preserveState: true,
      replace: true,
    });
  }

  return {
    filters,
    range,
    options: page.props.filterOptions ?? {},
    applyRange(next: DateRange) {
      visit({ from: next.from, to: next.to });
    },
    applyFilter(key: keyof ServerReportFilters, value: string) {
      visit({ [key]: value });
    },
  };
}
