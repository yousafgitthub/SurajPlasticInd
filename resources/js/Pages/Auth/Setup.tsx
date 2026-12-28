import type { FormEvent } from "react";
import { Head, useForm } from "@inertiajs/react";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { PrimaryButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/controls";
import { simpleFieldError } from "@/lib/simpleFieldError";
import { t } from "@/lib/labels";

export default function Setup() {
  const form = useForm({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.post("/setup", {
      onFinish: () => form.reset("password", "password_confirmation"),
    });
  };

  return (
    <AuthShell
      headerIcon="shield"
      title={t("initialAdminSetup")}
      subtitle={t("setupHelp")}
    >
      <Head title={t("initialSetup")} />
      <form className="space-y-4" onSubmit={submit} noValidate>
        <div>
          <label htmlFor="name" className="field-label">
            {t("name")}
          </label>
          <Input
            id="name"
            value={form.data.name}
            autoComplete="name"
            onChange={(e) => form.setData("name", e.target.value)}
          />
          {form.errors.name && <p className="mt-1 text-xs text-brand-danger">{simpleFieldError(form.errors.name)}</p>}
        </div>
        <div>
          <label htmlFor="email" className="field-label">
            {t("email")}
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={form.data.email}
            onChange={(e) => form.setData("email", e.target.value)}
          />
          {form.errors.email && <p className="mt-1 text-xs text-brand-danger">{simpleFieldError(form.errors.email)}</p>}
        </div>
        <PasswordField
          id="password"
          label={t("password")}
          value={form.data.password}
          autoComplete="new-password"
          error={form.errors.password}
          onChange={(value) => form.setData("password", value)}
        />
        <PasswordField
          id="password_confirmation"
          label={t("confirmPassword")}
          value={form.data.password_confirmation}
          autoComplete="new-password"
          error={form.errors.password_confirmation}
          onChange={(value) => form.setData("password_confirmation", value)}
        />
        <PrimaryButton type="submit" className="w-full justify-center" processing={form.processing}>
          {form.processing ? t("creatingAccount") : t("createAdministrator")}
        </PrimaryButton>
      </form>
    </AuthShell>
  );
}