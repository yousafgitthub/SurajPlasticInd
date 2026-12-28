import { simpleFieldError } from "@/lib/simpleFieldError";

export function FieldError({ error }: { error?: string }) {
  const message = simpleFieldError(error);
  if (!message) return null;
  return (
    <p className="field-error" role="alert">
      {message}
    </p>
  );
}
