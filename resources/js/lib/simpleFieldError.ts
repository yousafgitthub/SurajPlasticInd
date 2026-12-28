import { t } from "@/lib/labels";
import { translateSystemMessage } from "@/lib/systemMessages";
import { readUiLanguage } from "@/lib/uiLanguage";

/** Turn Laravel validation text into short words beside the field. */
export function simpleFieldError(message?: string | null): string | undefined {
  if (!message) return undefined;
  const text = message.trim();
  if (!text) return undefined;

  const exact = translateSystemMessage(text);
  if (exact && exact !== text) return exact;

  const lower = text.toLowerCase();

  if (lower.includes("credentials do not match") || lower.includes("auth.failed")) {
    return t("emailOrPasswordWrong");
  }
  if (lower.includes("too many")) {
    return t("tooManyTries");
  }
  if (lower.includes("required")) {
    return t("fieldRequired");
  }
  if (lower.includes("valid email") || lower.includes("must be a valid email")) {
    return t("validEmail");
  }
  if (lower.includes("must be a date") || lower.includes("valid date")) {
    return t("validDate");
  }
  if (lower.includes("must be an integer")) {
    return t("enterWholeNumber");
  }
  if (lower.includes("must be a number") || lower.includes("must be numeric")) {
    return t("enterNumber");
  }
  if (lower.includes("confirmation") && (lower.includes("match") || lower.includes("confirm"))) {
    return t("passwordsDoNotMatch");
  }
  if (lower.includes("current password") || lower.includes("password is incorrect")) {
    return t("currentPasswordWrong");
  }
  if (lower.includes("reset link") || lower.includes("password reset token")) {
    return t("resetLinkInvalid");
  }
  if (lower.includes("password") && lower.includes("at least") && lower.includes("8")) {
    return t("passwordTooShort");
  }
  if (lower.includes("already been taken") || lower.includes("already exists") || lower.includes("already used")) {
    return t("alreadyUsed");
  }
  if (lower.includes("selected") && lower.includes("invalid")) {
    return t("chooseValidOption");
  }
  if (lower.includes("must be at least") || lower.includes("must be greater than")) {
    const match = text.match(/(?:at least|greater than) ([0-9.]+)/i);
    return match ? t("enterOrMore").replace("{n}", match[1]) : t("enterLargerValue");
  }
  if (lower.includes("may not be greater") || lower.includes("must not be greater") || lower.includes("may not be greater than")) {
    return t("valueTooLarge");
  }
  if (lower.includes("must be at least") === false && lower.includes("characters")) {
    return t("textTooLong");
  }

  if (readUiLanguage() === "ur" && /[A-Za-z]{3,}/.test(text) && !/[\u0600-\u06FF]/.test(text)) {
    const translated = translateSystemMessage(text);
    return translated && translated !== text ? translated : t("checkThisField");
  }

  return text;
}
