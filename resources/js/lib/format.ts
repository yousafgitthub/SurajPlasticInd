import { t } from "@/lib/labels";
import { readUiLanguage } from "@/lib/uiLanguage";

const UR_MONTHS = ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"];

function toFiniteNumber(value: number) {
  return Number.isFinite(value) ? value : 0;
}

function hasNonZeroDecimals(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(Math.abs(value) * factor) % factor !== 0;
}

/** Shared money formatter. Example: PKR 312,500 or PKR 312,500.50 */
export function formatMoney(value: number) {
  const amount = toFiniteNumber(value);
  const fractionDigits = hasNonZeroDecimals(amount, 2) ? 2 : 0;
  return `PKR ${amount.toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}`;
}

export function formatRs(value: number) {
  return formatMoney(value);
}

export function formatPkr(value: number) {
  return formatMoney(value);
}

/** Shared weight number. Example: 1,300 or 1,300.5 */
export function formatKg(value: number) {
  const amount = toFiniteNumber(value);
  const fractionDigits = hasNonZeroDecimals(amount, 3) ? 3 : 0;
  return amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  });
}

/** Shared weight formatter. Example: 1,300 KG */
export function formatKgQty(value: number) {
  return `${formatKg(value)} ${t("kg")}`;
}

export function formatReceiptRate(value: number) {
  const amount = toFiniteNumber(value);
  const fractionDigits = hasNonZeroDecimals(amount, 2) ? 2 : 0;
  return amount.toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

function parseDisplayDate(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const dateOnly = trimmed.slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateOnly)
    ? new Date(`${dateOnly}T12:00:00`)
    : new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Shared date formatter. Example: 24 Dec 2026 */
export function formatDisplayDate(isoDate: string) {
  const date = parseDisplayDate(isoDate);
  if (!date) return isoDate;
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  if (typeof window !== "undefined" && readUiLanguage() === "ur") {
    const monthIndex = Number(
      new Intl.DateTimeFormat("en-GB", { month: "numeric", timeZone: "Asia/Karachi" }).format(date),
    ) - 1;
    return `${get("day")} ${UR_MONTHS[monthIndex] ?? get("month")} ${get("year")}`;
  }
  return `${get("day")} ${get("month")} ${get("year")}`;
}

export function greetingFor(date: Date) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Asia/Karachi",
    }).format(date),
  );
  if (hour < 12) return t("goodMorning");
  if (hour < 17) return t("goodAfternoon");
  return t("goodEvening");
}

export function formatDateTime(iso: string) {
  const normalized = iso.includes("T") ? iso : iso.trim().replace(" ", "T");
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso;
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Karachi",
  }).format(date);
  const localizedTime = typeof window !== "undefined" && readUiLanguage() === "ur"
    ? time.replace(/\bam\b/i, "صبح").replace(/\bpm\b/i, "شام")
    : time;
  return `${formatDisplayDate(normalized)} ${localizedTime}`;
}

/** Reformat backend activity labels such as PKR 312,500.00 or 1,300.000 KG. */
export function formatActivityDetail(detail: string) {
  const text = detail.trim();
  const money = text.match(/^PKR\s+(-?[\d,]+(?:\.\d+)?)$/i);
  if (money) {
    return formatMoney(Number(money[1].replace(/,/g, "")));
  }
  const kg = text.match(/^(-?[\d,]+(?:\.\d+)?)\s*KG$/i);
  if (kg) {
    return formatKgQty(Number(kg[1].replace(/,/g, "")));
  }
  return detail;
}
