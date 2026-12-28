import { Eye, EyeOff, Lock } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/controls";
import { cx } from "@/lib/cx";
import { simpleFieldError } from "@/lib/simpleFieldError";
import { t } from "@/lib/labels";

export function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  autoComplete,
  authStyle,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete?: string;
  authStyle?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const message = simpleFieldError(error);

  const labelClass = authStyle ? "auth-label" : "field-label";
  const wrapClass = authStyle ? "auth-input-wrap auth-input-wrap--password" : "relative mt-1";
  const inputClass = cx(authStyle && "auth-input", "pe-11", message && "border-brand-danger");
  const toggleClass = authStyle
    ? "auth-password-toggle"
    : "absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-brand-muted hover:bg-brand-workspace hover:text-brand-text";
  const errorClass = authStyle ? "auth-error" : "mt-1 text-xs text-brand-danger";
  const fieldClass = authStyle ? "auth-field" : undefined;

  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className={wrapClass}>
        {authStyle ? <Lock className="auth-input-icon" aria-hidden strokeWidth={1.75} /> : null}
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          className={inputClass}
          aria-invalid={message ? true : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className={toggleClass}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          onClick={() => setVisible((open) => !open)}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {message && (
        <p className={errorClass} role="alert">
          {message}
        </p>
      )}
    </div>
  );
}