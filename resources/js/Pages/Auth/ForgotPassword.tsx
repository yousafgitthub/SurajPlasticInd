import type { FormEvent } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { AuthShell } from "@/components/auth/AuthShell";
import { PrimaryButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/controls";

export default function ForgotPassword({ status }: { status?: string }) {
  const form = useForm({ email: "" });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    form.post("/forgot-password");
  };

  return (
    <AuthShell title="Forgot password" subtitle="We will email a reset link if the address is registered.">
      <Head title="Forgot password" />
      {status && (
        <p className="mb-4 rounded-control border border-brand-success/30 bg-green-50 px-3 py-2 text-sm text-green-800">
          {status}
        </p>
      )}
      <form className="space-y-4" onSubmit={submit}>
        <div>
          <label htmlFor="email" className="field-label">
            Email
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            value={form.data.email}
            onChange={(e) => form.setData("email", e.target.value)}
          />
          {form.errors.email && <p className="mt-1 text-xs text-brand-danger">{form.errors.email}</p>}
        </div>
        <PrimaryButton type="submit" className="w-full justify-center" processing={form.processing}>
          {form.processing ? "Sending…" : "Email reset link"}
        </PrimaryButton>
        <p className="text-center text-sm">
          <Link href="/login" className="font-medium text-brand-emerald hover:underline">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}