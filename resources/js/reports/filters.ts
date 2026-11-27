import type { DateRange } from "@/components/ui/DateRangeFilter";

export function inDateRange(date: string, range: DateRange) {
  if (range.from && date < range.from) return false;
  if (range.to && date > range.to) return false;
  return true;
}

export function pageSlice<T>(rows: T[], page: number, pageSize: number) {
  const start = (Math.max(page, 1) - 1) * pageSize;
  return rows.slice(start, start + pageSize);
}

export function matchesQuery(haystack: string, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return haystack.toLowerCase().includes(needle);
}
