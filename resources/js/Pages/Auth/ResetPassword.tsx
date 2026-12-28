import type { FormEvent } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { Input } from "@/components/ui/controls";
import { cx } from "@/lib/cx";
import { simpleFieldError } from "@/lib/simpleFieldError";
import { t } from "@/lib/labels";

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
    if (form.processing) return;
    form.post("/reset-password", {
      onFinish: () => form.reset("password", "password_confirmation"),
    });
  };

  return (
    <AuthShell title={t("resetPassword")} subtitle={t("resetPasswordHelp")}>
      <Head title={t("resetPassword")} />
      <form className="auth-form" onSubmit={submit} noValidate>
        <div className="auth-field">
          <label htmlFor="email" className="auth-label">
            {t("email")}
          </label>
          <div className="auth-input-wrap">
            <Mail className="auth-input-icon" aria-hidden strokeWidth={1.75} />
            <Input
              id="email"
              type="email"
              autoComplete="username"
              readOnly={Boolean(email)}
              value={form.data.email}
              className={cx("auth-input", form.errors.email && "border-brand-danger")}
              aria-invalid={form.errors.email ? true : undefined}
              onChange={(event) => form.setData("email", event.target.value)}
            />
          </div>
          {form.errors.email && (
            <p className="auth-error" role="alert">
              {simpleFieldError(form.errors.email)}
            </p>
          )}
        </div>
        <PasswordField
          id="password"
          label={t("newPassword")}
          value={form.data.password}
          autoComplete="new-password"
          error={form.errors.password}
          authStyle
          onChange={(value) => form.setData("password", value)}
        />
        <PasswordField
          id="password_confirmation"
          label={t("confirmPassword")}
          value={form.data.password_confirmation}
          autoComplete="new-password"
          error={form.errors.password_confirmation}
          authStyle
          onChange={(value) => form.setData("password_confirmation", value)}
        />
        <button type="submit" className="auth-sign-in-btn" disabled={form.processing}>
          <span>{form.processing ? t("saving") : t("resetPassword")}</span>
        </button>
        <p className="auth-form-back">
          <Link href="/forgot-password" className="auth-forgot-link">
            {t("requestAnotherResetLink")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
