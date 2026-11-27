import type { MaterialCategory, ReceiptLine, SortingOutputLine } from "@/rawPlastic/types";
import { lineAmount, newId } from "@/rawPlastic/utils";

export function blankReceiptLine(categories: MaterialCategory[]): ReceiptLine {
  const unsorted = categories.find((entry) => entry.isUnsortedBucket) ?? categories[0];
  return {
    id: newId("line"),
    categoryId: unsorted?.id ?? "",
    color: unsorted?.isUnsortedBucket ? "Mixed" : unsorted?.name ?? "",
    qtyKg: 0,
    ratePerKg: 0,
    amount: 0,
    sortedState: unsorted?.isUnsortedBucket ? "unsorted" : "sorted",
  };
}

export function applyCategoryToLine(line: ReceiptLine, category: MaterialCategory | undefined): ReceiptLine {
  const sortedState = category?.isUnsortedBucket ? "unsorted" : "sorted";
  const color =
    category?.isUnsortedBucket
      ? line.color.trim() || "Mixed"
      : line.color.trim() && line.color !== "Mixed"
        ? line.color
        : category?.name ?? line.color;
  return {
    ...line,
    categoryId: category?.id ?? "",
    color,
    sortedState,
    amount: lineAmount(line.qtyKg, line.ratePerKg),
  };
}

export function blankSortingOutput(categories: MaterialCategory[]): SortingOutputLine {
  const sorted = categories.find((entry) => !entry.isUnsortedBucket) ?? categories[0];
  return {
    id: newId("out"),
    categoryId: sorted?.id ?? "",
    color: sorted?.name ?? "",
    qtyKg: 0,
  };
}
