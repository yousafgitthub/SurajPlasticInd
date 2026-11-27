"use client";

import { useState } from "react";
import { FormPage } from "@/components/patterns/FormPage";
import {
  DetailGrid,
  DetailPanel,
  FormField,
  FormSection,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  TabPanel,
  Tabs,
  useToast,
} from "@/components/ui";

export function SettingsPage() {
  const toast = useToast();
  const [tab, setTab] = useState("general");
  const [factoryName, setFactoryName] = useState("New Suraj Plastic Industry");
  const [errors, setErrors] = useState<string[]>([]);

  return (
    <FormPage
      title="Settings"
      description="Shared form and detail patterns for later modules. Changes stay in this browser session only."
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Settings" },
      ]}
      actions={<StatusBadge status="draft" label="Local only" />}
      errorSummary={
        errors.length ? (
          <ul className="list-disc space-y-1 pl-5">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null
      }
      onSubmit={() => {
        const next: string[] = [];
        if (!factoryName.trim()) next.push("Factory name is required.");
        setErrors(next);
        if (next.length) {
          toast.push({ tone: "danger", title: "Fix the highlighted fields" });
          return;
        }
        toast.push({
          tone: "success",
          title: "Settings kept locally",
          description: "Nothing was written to a server.",
        });
      }}
      footer={
        <>
          <OutlineButton
            type="button"
            onClick={() => {
              setFactoryName("New Suraj Plastic Industry");
              setErrors([]);
              toast.push({ tone: "info", title: "Form reset" });
            }}
          >
            Reset
          </OutlineButton>
          <SecondaryButton type="button" onClick={() => toast.push({ tone: "info", title: "Draft kept in memory only" })}>
            Save draft
          </SecondaryButton>
          <PrimaryButton type="submit">Save settings</PrimaryButton>
        </>
      }
    >
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: "general", label: "General" },
          { id: "users", label: "Users", disabled: true, disabledReason: "User roles arrive in a later phase." },
          { id: "preview", label: "Detail preview" },
        ]}
      />

      <TabPanel id="general" activeId={tab} className="mt-4">
        <FormSection title="Factory profile" description="Keyboard-friendly fields with validation messages.">
          <FormField
            id="factory-name"
            label="Factory name"
            required
            value={factoryName}
            error={errors.find((error) => error.includes("Factory name"))}
            onChange={(event) => setFactoryName(event.target.value)}
          />
          <FormField id="timezone" label="Timezone" value="Asia/Karachi" readOnly />
          <FormField id="unit" label="Default unit" value="KG" readOnly hint="Quantity unit for stock and production." />
          <FormField id="currency" label="Currency" value="PKR" readOnly />
        </FormSection>
      </TabPanel>

      <TabPanel id="preview" activeId={tab} className="mt-4 space-y-4">
        <DetailPanel title="Summary" description="Modules can reuse this detail layout for posted transactions.">
          <DetailGrid
            items={[
              { label: "Reference", value: "SET-LOCAL" },
              { label: "Date", value: new Date().toISOString().slice(0, 10) },
              { label: "Status", value: <StatusBadge status="draft" /> },
              { label: "Factory", value: factoryName || "—" },
            ]}
          />
        </DetailPanel>
        <DetailPanel title="Audit" description="Activity history will attach here when modules post records.">
          <p className="text-sm text-brand-muted">No audit events yet.</p>
        </DetailPanel>
      </TabPanel>
    </FormPage>
  );
}
