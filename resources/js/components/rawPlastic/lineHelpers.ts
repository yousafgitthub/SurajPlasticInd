import type { MaterialCategory, ReceiptLine, SortingOutputLine } from "@/rawPlastic/types";
import { lineAmount, newId } from "@/rawPlastic/utils";

type MasterColor = { id: number | string; name: string; colorCode?: string | null; isActive?: boolean };

function colorByName(colors: MasterColor[], name: string): MasterColor | undefined {
  const needle = name.trim().toLowerCase();
  return colors.find((entry) => entry.name.trim().toLowerCase() === needle);
}

function defaultColorForCategory(category: MaterialCategory | undefined, colors: MasterColor[]): MasterColor | undefined {
  if (!category) return colors[0];
  if (category.isUnsortedBucket) {
    return colorByName(colors, "Mixed") ?? colors[0];
  }
  return colorByName(colors, category.name) ?? colors[0];
}

export function blankReceiptLine(categories: MaterialCategory[], colors: MasterColor[]): ReceiptLine {
  const unsorted = categories.find((entry) => entry.isUnsortedBucket) ?? categories[0];
  const color = defaultColorForCategory(unsorted, colors);

  return {
    id: newId("line"),
    categoryId: unsorted?.id ?? "",
    colorId: color ? String(color.id) : "",
    color: color?.name ?? "",
    qtyKg: 0,
    ratePerKg: 0,
    amount: 0,
    sortedState: unsorted?.isUnsortedBucket ? "unsorted" : "sorted",
  };
}

export function applyCategoryToLine(
  line: ReceiptLine,
  category: MaterialCategory | undefined,
  colors: MasterColor[],
): ReceiptLine {
  const sortedState = category?.isUnsortedBucket ? "unsorted" : "sorted";
  const suggested = defaultColorForCategory(category, colors);
  const keepColor = line.colorId && colors.some((entry) => String(entry.id) === line.colorId);

  return {
    ...line,
    categoryId: category?.id ?? "",
    colorId: keepColor ? line.colorId : suggested ? String(suggested.id) : "",
    color: keepColor ? line.color : suggested?.name ?? line.color,
    sortedState,
    amount: lineAmount(line.qtyKg, line.ratePerKg),
  };
}

export function blankSortingOutput(categories: MaterialCategory[], colors: MasterColor[]): SortingOutputLine {
  const sorted = categories.find((entry) => !entry.isUnsortedBucket) ?? categories[0];
  const color = defaultColorForCategory(sorted, colors);

  return {
    id: newId("out"),
    categoryId: sorted?.id ?? "",
    colorId: color ? String(color.id) : "",
    color: color?.name ?? "",
    qtyKg: 0,
  };
}

export function categoryRequiresColor(category: MaterialCategory | undefined): boolean {
  if (!category) {
    return true;
  }
  return !category.isUnsortedBucket;
}

export function masterSelectOptions<T extends { id: number; name: string; isActive?: boolean; colorCode?: string | null }>(
  items: T[],
): { value: string; label: string; disabled?: boolean; hint?: string; colorCode?: string | null }[] {
  return items.map((item) => ({
    value: String(item.id),
    label: item.name,
    disabled: item.isActive === false,
    hint: item.isActive === false ? "inactive" : undefined,
    colorCode: item.colorCode ?? null,
  }));
}