"use client";

import { useForm, usePage } from "@inertiajs/react";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { FormPage } from "@/components/patterns/FormPage";
import { Field, FormField, FormSection, OutlineButton, PrimaryButton, Select, Textarea, useToast } from "@/components/ui";
import type { CompanyProfile } from "@/lib/brand";
import { BRAND_NAME, normalizeReceiptLanguage } from "@/lib/brand";
import { t } from "@/lib/labels";

export function SettingsPage({ company }: { company: CompanyProfile }) {
  const toast = useToast();
  const isAdmin = usePage<{ auth?: { user?: { role?: string } } }>().props.auth?.user?.role === "admin";
  const form = useForm({
    company_name: company.name || BRAND_NAME,
    company_address: company.address || "",
    company_phone: company.phone || "",
    company_email: company.email || "",
    company_whatsapp: company.whatsapp || "",
    company_hours: company.hours || "",
    receipt_language: normalizeReceiptLanguage(company.receiptLanguage),
  });

  return (
    <>
    <FormPage
      title={t("settings")}
      description={isAdmin ? t("settingsHelpAdmin") : t("settingsHelpStaff")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("settings") },
      ]}
      errorSummary={
        Object.keys(form.errors).length ? (
          <ul className="list-disc space-y-1 ps-5">
            {Object.values(form.errors).map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null
      }
      onSubmit={() => {
        if (!isAdmin) {
          return;
        }
        form.put("/settings", {
          preserveScroll: true,
          onSuccess: () => toast.push({ tone: "success", title: t("settingsSaved") }),
        });
      }}
      footer={
        isAdmin ? (
          <>
            <OutlineButton
              type="button"
              onClick={() => {
                form.setData({
                  company_name: company.name || BRAND_NAME,
                  company_address: company.address || "",
                  company_phone: company.phone || "",
                  company_email: company.email || "",
                  company_whatsapp: company.whatsapp || "",
                  company_hours: company.hours || "",
                  receipt_language: normalizeReceiptLanguage(company.receiptLanguage),
                });
                form.clearErrors();
              }}
            >
              {t("reset")}
            </OutlineButton>
            <PrimaryButton type="submit" processing={form.processing}>
              {t("saveSettings")}
            </PrimaryButton>
          </>
        ) : null
      }
    >
      <FormSection title={t("factoryProfile")} description={t("factoryProfileHelp")}>
        <FormField
          id="company_name"
          label={t("factoryName")}
          required
          value={form.data.company_name}
          error={form.errors.company_name}
          readOnly={!isAdmin}
          onChange={(event) => form.setData("company_name", event.target.value)}
        />
        <Field htmlFor="company_address" label={t("companyAddress")} error={form.errors.company_address}>
          <Textarea
            id="company_address"
            rows={3}
            value={form.data.company_address}
            readOnly={!isAdmin}
            aria-invalid={form.errors.company_address ? true : undefined}
            onChange={(event) => form.setData("company_address", event.target.value)}
          />
        </Field>
        <FormField
          id="company_phone"
          label={t("companyPhone")}
          value={form.data.company_phone}
          error={form.errors.company_phone}
          readOnly={!isAdmin}
          onChange={(event) => form.setData("company_phone", event.target.value)}
        />
        <FormField
          id="company_email"
          label={t("email")}
          value={form.data.company_email}
          error={form.errors.company_email}
          hint={t("shownOnWebsiteWhenFilled")}
          readOnly={!isAdmin}
          onChange={(event) => form.setData("company_email", event.target.value)}
        />
        <FormField
          id="company_whatsapp"
          label={t("whatsapp")}
          value={form.data.company_whatsapp}
          error={form.errors.company_whatsapp}
          hint={t("shownOnWebsiteWhenFilled")}
          readOnly={!isAdmin}
          onChange={(event) => form.setData("company_whatsapp", event.target.value)}
        />
        <FormField
          id="company_hours"
          label={t("businessHours")}
          value={form.data.company_hours}
          error={form.errors.company_hours}
          hint={t("shownOnWebsiteWhenFilled")}
          readOnly={!isAdmin}
          onChange={(event) => form.setData("company_hours", event.target.value)}
        />
        <FormField id="timezone" label={t("timezone")} value="Asia/Karachi" readOnly />
        <FormField id="unit" label={t("defaultUnit")} value={t("kg")} readOnly hint={t("quantityUnitHelp")} />
        <FormField id="currency" label={t("currency")} value="PKR" readOnly />
      </FormSection>
      <FormSection title={t("receipt")} description={t("receiptLanguageHelp")}>
        <Field htmlFor="receipt_language" label={t("defaultReceiptLanguage")} error={form.errors.receipt_language} required>
          <Select
            id="receipt_language"
            value={form.data.receipt_language}
            disabled={!isAdmin}
            aria-invalid={form.errors.receipt_language ? true : undefined}
            onChange={(event) => form.setData("receipt_language", normalizeReceiptLanguage(event.target.value))}
          >
            <option value="en">{t("english")}</option>
            <option value="ur">اردو</option>
          </Select>
        </Field>
      </FormSection>
    </FormPage>
    <ChangePasswordForm />
    </>
  );
}
