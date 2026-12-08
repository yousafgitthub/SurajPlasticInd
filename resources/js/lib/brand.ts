export const BRAND_NAME = "New Suraj Plastic Industry";

/** Intrinsic size of public/images/ns-logo.png (tight crop, not the 1408×768 source). */
export const BRAND_LOGO_WIDTH = 530;
export const BRAND_LOGO_HEIGHT = 437;

export type ReceiptLanguage = "en" | "ur";

export type CompanyProfile = {
  name: string;
  address: string;
  phone: string;
  email?: string;
  whatsapp?: string;
  hours?: string;
  receiptLanguage: ReceiptLanguage;
};

export const DEFAULT_COMPANY: CompanyProfile = {
  name: BRAND_NAME,
  address: "",
  phone: "",
  email: "",
  whatsapp: "",
  hours: "",
  receiptLanguage: "en",
};

export function normalizeReceiptLanguage(value?: string | null): ReceiptLanguage {
  return value === "ur" ? "ur" : "en";
}

export function normalizeCompany(company?: Partial<CompanyProfile> | null): CompanyProfile {
  return {
    name: company?.name?.trim() || BRAND_NAME,
    address: company?.address?.trim() || "",
    phone: company?.phone?.trim() || "",
    email: company?.email?.trim() || "",
    whatsapp: company?.whatsapp?.trim() || "",
    hours: company?.hours?.trim() || "",
    receiptLanguage: normalizeReceiptLanguage(company?.receiptLanguage),
  };
}

/** Public logo URL, including subdirectory installs via the blade meta tag. */
export function brandLogoSrc(): string {
  if (typeof document === "undefined") {
    return "/images/ns-logo.png";
  }

  return document.querySelector('meta[name="brand-logo"]')?.getAttribute("content") || "/images/ns-logo.png";
}
