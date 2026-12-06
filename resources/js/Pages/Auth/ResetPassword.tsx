import type { FormEvent } from "react";
import { Head, useForm } from "@inertiajs/react";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { PrimaryButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/controls";

export default function ResetPassword({
  token,
  email,
}: {
  token: string;
  email: string;
}) {
  const form = useForm({
    token,
    email: email ?? "",
    password: "",
    password_confirmation: "",
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.post("/reset-password", {
      onFinish: () => form.reset("password", "password_confirmation"),
    });
  };

  return (
    <AuthShell title="Reset password" subtitle="Choose a new password for your factory account.">
      <Head title="Reset password" />
      <form className="space-y-4" onSubmit={submit}>
        <div>
          <label htmlFor="email" className="field-label">
            Email
          </label>
          <Input
            id="email"
            type="email"
            readOnly
            value={form.data.email}
            className="bg-brand-workspace"
            onChange={(e) => form.setData("email", e.target.value)}
          />
          {form.errors.email && <p className="mt-1 text-xs text-brand-danger">{form.errors.email}</p>}
        </div>
        <PasswordField
          id="password"
          label="New password"
          value={form.data.password}
          autoComplete="new-password"
          error={form.errors.password}
          onChange={(value) => form.setData("password", value)}
        />
        <PasswordField
          id="password_confirmation"
          label="Confirm password"
          value={form.data.password_confirmation}
          autoComplete="new-password"
          error={form.errors.password_confirmation}
          onChange={(value) => form.setData("password_confirmation", value)}
        />
        <PrimaryButton type="submit" className="w-full justify-center" processing={form.processing}>
          {form.processing ? "Saving…" : "Reset password"}
        </PrimaryButton>
      </form>
    </AuthShell>
  );
}