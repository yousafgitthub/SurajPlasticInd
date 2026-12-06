"use client";

import { useForm } from "@inertiajs/react";
import { FormPage } from "@/components/patterns/FormPage";
import { Field, FormField, FormSection, OutlineButton, PrimaryButton, Select, Textarea, useToast } from "@/components/ui";
import type { CompanyProfile } from "@/lib/brand";
import { BRAND_NAME, normalizeReceiptLanguage } from "@/lib/brand";

export function SettingsPage({ company }: { company: CompanyProfile }) {
  const toast = useToast();
  const form = useForm({
    company_name: company.name || BRAND_NAME,
    company_address: company.address || "",
    company_phone: company.phone || "",
    receipt_language: normalizeReceiptLanguage(company.receiptLanguage),
  });

  return (
    <FormPage
      title="Settings"
      description="Company details and receipt language appear on sales receipts. Address and phone are omitted when left blank."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Settings" },
      ]}
      errorSummary={
        Object.keys(form.errors).length ? (
          <ul className="list-disc space-y-1 pl-5">
            {Object.values(form.errors).map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null
      }
      onSubmit={() => {
        form.put("/settings", {
          preserveScroll: true,
          onSuccess: () => toast.push({ tone: "success", title: "Settings saved" }),
        });
      }}
      footer={
        <>
          <OutlineButton
            type="button"
            onClick={() => {
              form.setData({
                company_name: company.name || BRAND_NAME,
                company_address: company.address || "",
                company_phone: company.phone || "",
                receipt_language: normalizeReceiptLanguage(company.receiptLanguage),
              });
              form.clearErrors();
            }}
          >
            Reset
          </OutlineButton>
          <PrimaryButton type="submit" processing={form.processing}>
            Save settings
          </PrimaryButton>
        </>
      }
    >
      <FormSection title="Factory profile" description="These values print on the sales receipt header.">
        <FormField
          id="company_name"
          label="Factory name"
          required
          value={form.data.company_name}
          error={form.errors.company_name}
          onChange={(event) => form.setData("company_name", event.target.value)}
        />
        <Field htmlFor="company_address" label="Company address" error={form.errors.company_address}>
          <Textarea
            id="company_address"
            rows={3}
            value={form.data.company_address}
            aria-invalid={form.errors.company_address ? true : undefined}
            onChange={(event) => form.setData("company_address", event.target.value)}
          />
        </Field>
        <FormField
          id="company_phone"
          label="Company phone number"
          value={form.data.company_phone}
          error={form.errors.company_phone}
          onChange={(event) => form.setData("company_phone", event.target.value)}
        />
        <FormField id="timezone" label="Timezone" value="Asia/Karachi" readOnly />
        <FormField id="unit" label="Default unit" value="KG" readOnly hint="Quantity unit for stock and production." />
        <FormField id="currency" label="Currency" value="PKR" readOnly />
      </FormSection>
      <FormSection title="Receipt" description="New print previews use this language. Existing invoices are not changed.">
        <Field htmlFor="receipt_language" label="Default receipt language" error={form.errors.receipt_language} required>
          <Select
            id="receipt_language"
            value={form.data.receipt_language}
            aria-invalid={form.errors.receipt_language ? true : undefined}
            onChange={(event) => form.setData("receipt_language", normalizeReceiptLanguage(event.target.value))}
          >
            <option value="en">English</option>
            <option value="ur">اردو (Urdu)</option>
          </Select>
        </Field>
      </FormSection>
    </FormPage>
  );
}
