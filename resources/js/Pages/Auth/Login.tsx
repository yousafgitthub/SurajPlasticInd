import type { FormEvent } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { PrimaryButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/controls";

export default function Login({ canResetPassword, status }: { canResetPassword: boolean; status?: string }) {
  const form = useForm({
    email: "",
    password: "",
    remember: false,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.post("/login", {
      onFinish: () => form.reset("password"),
    });
  };

  return (
    <AuthShell title="Sign in" subtitle="Use your factory account to open the MIS workspace.">
      <Head title="Sign in" />
      {status && (
        <p className="mb-4 rounded-lg border border-brand-success/30 bg-green-50 px-3 py-2 text-sm text-green-800" role="status">
          {status}
        </p>
      )}
      <form className="space-y-4" onSubmit={submit} noValidate>
        <div>
          <label htmlFor="email" className="field-label">
            Email
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            value={form.data.email}
            className={form.errors.email ? "border-brand-danger" : undefined}
            aria-invalid={form.errors.email ? true : undefined}
            onChange={(e) => form.setData("email", e.target.value)}
          />
          {form.errors.email && (
            <p className="mt-1 text-xs text-brand-danger" role="alert">
              {form.errors.email}
            </p>
          )}
        </div>
        <PasswordField
          id="password"
          label="Password"
          value={form.data.password}
          autoComplete="current-password"
          error={form.errors.password}
          onChange={(value) => form.setData("password", value)}
        />
        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-brand-text">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-brand-border text-brand-emerald focus:ring-brand-emerald"
              checked={form.data.remember}
              onChange={(e) => form.setData("remember", e.target.checked)}
            />
            Remember me
          </label>
          {canResetPassword && (
            <Link href="/forgot-password" className="text-sm font-medium text-brand-emerald hover:underline">
              Forgot password?
            </Link>
          )}
        </div>
        <PrimaryButton type="submit" className="w-full justify-center" disabled={form.processing}>
          {form.processing ? "Signing in…" : "Sign in"}
        </PrimaryButton>
      </form>
    </AuthShell>
  );
}
