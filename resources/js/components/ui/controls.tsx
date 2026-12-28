import { forwardRef, useLayoutEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { sanitizeNumericText, toNumericInputValue } from "@/lib/numericInput";
import { simpleFieldError } from "@/lib/simpleFieldError";
import { readUiLanguage } from "@/lib/uiLanguage";

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
};

export function Field({ label, hint, error, htmlFor, required, children, className }: FieldProps) {
  const message = simpleFieldError(error);
  return (
    <div className={cx("field", className)}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {required ? <span className="text-brand-danger"> *</span> : null}
      </label>
      {children}
      {message ? (
        <p id={`${htmlFor}-error`} className="field-error" role="alert">
          {message}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type NumericInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode"> & {
  inputMode?: "decimal" | "numeric";
};

export const NumericInput = forwardRef<HTMLInputElement, NumericInputProps>(function NumericInput(
  { className, value, onChange, onFocus, onBlur, min, max: _max, step: _step, inputMode = "decimal", ...props },
  ref,
) {
  const minNum = min == null || min === "" ? undefined : Number(min);
  const allowNegative = minNum != null && minNum < 0;
  const focusedRef = useRef(false);
  const [text, setText] = useState(() => toNumericInputValue(value as string | number | null | undefined));

  useLayoutEffect(() => {
    if (!focusedRef.current) {
      setText(toNumericInputValue(value as string | number | null | undefined));
    }
  }, [value]);

  return (
    <input
      {...props}
      ref={ref}
      type="text"
      inputMode={inputMode}
      autoComplete="off"
      spellCheck={false}
      className={cx("input", props["aria-invalid"] && "input-invalid", className)}
      value={text}
      onFocus={(event) => {
        focusedRef.current = true;
        onFocus?.(event);
      }}
      onBlur={(event) => {
        focusedRef.current = false;
        onBlur?.(event);
      }}
      onChange={(event) => {
        const next = sanitizeNumericText(event.target.value, { allowNegative });
        if (next === null) return;
        setText(next);
        if (next !== event.target.value) {
          event.target.value = next;
        }
        onChange?.(event);
      }}
    />
  );
});

function isNumericField(type: React.HTMLInputTypeAttribute | undefined, inputMode: React.HTMLAttributes<HTMLInputElement>["inputMode"]) {
  return type === "number" || inputMode === "decimal" || inputMode === "numeric";
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type, inputMode, ...props }, ref) {
    if (isNumericField(type, inputMode)) {
      return (
        <NumericInput
          ref={ref}
          className={className}
          inputMode={inputMode === "numeric" ? "numeric" : "decimal"}
          {...props}
        />
      );
    }

    return (
      <input
        ref={ref}
        type={type}
        inputMode={inputMode}
        lang={type === "date" ? (readUiLanguage() === "ur" ? "ur" : "en") : props.lang}
        className={cx("input", props["aria-invalid"] && "input-invalid", className)}
        {...props}
      />
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select ref={ref} className={cx("select", props["aria-invalid"] && "input-invalid", className)} {...props}>
        {children}
      </select>
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cx("textarea", props["aria-invalid"] && "input-invalid", className)} {...props} />;
  },
);

type FormFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
};

export const FormField = forwardRef<HTMLInputElement, FormFieldProps>(function FormField(
  { id, label, hint, error, required, className, ...props },
  ref,
) {
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id} required={required}>
      <Input
        ref={ref}
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={className}
        {...props}
      />
    </Field>
  );
});
