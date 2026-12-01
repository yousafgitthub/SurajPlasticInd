export function toPositiveIntOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function nestedError(errors: Record<string, string | undefined>, key: string): string | undefined {
  return errors[key];
}

export function lineFieldError(
  errors: Record<string, string | undefined>,
  collection: "lines" | "outputs",
  index: number,
  field: string,
): string | undefined {
  return errors[`${collection}.${index}.${field}`] ?? errors[`${collection}.${index}.${field.replace("_", "-")}`];
}

export function friendlyErrorSummary(errors: Record<string, string | undefined>): string {
  const messages = Object.values(errors).filter(Boolean) as string[];
  if (messages.length === 0) {
    return "Please fix the highlighted fields.";
  }
  const unique = [...new Set(messages)];
  return unique.slice(0, 3).join(" ");
}

export function categoryRequiresColor(isUnsortedBucket: boolean | undefined): boolean {
  return !isUnsortedBucket;
}