import type { FormEvent } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Input } from "@/components/ui/controls";
import { cx } from "@/lib/cx";
import { simpleFieldError } from "@/lib/simpleFieldError";
import { t } from "@/lib/labels";
import { translateSystemMessage } from "@/lib/systemMessages";
import { readUiLanguage } from "@/lib/uiLanguage";

export default function ForgotPassword({ status }: { status?: string }) {
  const form = useForm({ email: "", locale: readUiLanguage() });
  const statusText = status ? (translateSystemMessage(status) ?? status) : "";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (form.processing) return;
    form.transform((data) => ({ ...data, locale: readUiLanguage() }));
    form.post("/forgot-password");
  };

  return (
    <AuthShell title={t("forgotPasswordTitle")} subtitle={t("forgotPasswordHelp")}>
      <Head title={t("forgotPasswordTitle")} />
      {statusText && (
        <p className="auth-status" role="status">
          {statusText}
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
        <button type="submit" className="auth-sign-in-btn" disabled={form.processing}>
          <span>{form.processing ? t("sending") : t("emailResetLink")}</span>
        </button>
        <p className="auth-form-back">
          <Link href="/login" className="auth-forgot-link">
            {t("backToSignIn")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
