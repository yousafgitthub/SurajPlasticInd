export type NumericInputOptions = {
  allowNegative?: boolean;
  allowDecimal?: boolean;
};

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

export function isAllowedNumericText(raw: string, options: NumericInputOptions = {}): boolean {
  const allowNegative = options.allowNegative === true;
  const allowDecimal = options.allowDecimal !== false;

  if (raw === "") return true;
  if (allowNegative && raw === "-") return true;
  if (allowDecimal && (raw === "." || (allowNegative && raw === "-."))) return true;

  const pattern = allowNegative
    ? allowDecimal
      ? /^-?\d*\.?\d*$/
      : /^-?\d*$/
    : allowDecimal
      ? /^\d*\.?\d*$/
      : /^\d*$/;

  return pattern.test(raw);
}

export function sanitizeNumericText(raw: string, options: NumericInputOptions = {}): string | null {
  const next = raw.replace(/,/g, "");
  return isAllowedNumericText(next, options) ? next : null;
}

export function parseNumericInput(value: string | number | null | undefined): number {
  if (value === "" || value == null || value === "-" || value === "." || value === "-.") {
    return 0;
  }
  const parsed = typeof value === "number" ? value : Number(value);
  return isFiniteNumber(parsed) ? parsed : 0;
}

export function toNumericInputValue(value: string | number | null | undefined): string {
  if (value == null || value === "") return "";
  return String(value);
}

export function numericFormValue(value: number | string | null | undefined): string {
  if (value == null || value === "") return "";
  return String(value);
}
