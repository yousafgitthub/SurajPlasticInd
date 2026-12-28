import type { FormEvent } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { LogIn, Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { Input } from "@/components/ui/controls";
import { cx } from "@/lib/cx";
import { simpleFieldError } from "@/lib/simpleFieldError";
import { t } from "@/lib/labels";
import { translateSystemMessage } from "@/lib/systemMessages";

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
    <AuthShell title={t("signIn")} subtitle={t("signInHelp")}>
      <Head title={t("signIn")} />
      {status && (
        <p className="auth-status" role="status">
          {translateSystemMessage(status) ?? status}
        </p>
      )}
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
              placeholder={t("emailPlaceholder")}
              value={form.data.email}
              className={cx("auth-input", form.errors.email && "border-brand-danger")}
              aria-invalid={form.errors.email ? true : undefined}
              onChange={(e) => form.setData("email", e.target.value)}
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
          label={t("password")}
          value={form.data.password}
          autoComplete="current-password"
          error={form.errors.password}
          authStyle
          onChange={(value) => form.setData("password", value)}
        />

        <div className="auth-form-row">
          <label className="auth-remember">
            <input
              type="checkbox"
              className="auth-checkbox"
              checked={form.data.remember}
              onChange={(e) => form.setData("remember", e.target.checked)}
            />
            {t("rememberMe")}
          </label>
          {canResetPassword && (
            <Link href="/forgot-password" className="auth-forgot-link">
              {t("forgotPassword")}
            </Link>
          )}
        </div>

        <button type="submit" className="auth-sign-in-btn" disabled={form.processing}>
          <LogIn className="auth-sign-in-icon" aria-hidden strokeWidth={2.25} />
          <span>{form.processing ? t("signingIn") : t("signIn")}</span>
        </button>
      </form>
    </AuthShell>
  );
}