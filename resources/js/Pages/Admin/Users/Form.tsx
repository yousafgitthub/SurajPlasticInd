import type { FormEvent } from "react";
import { Head, useForm } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PasswordField } from "@/components/auth/PasswordField";
import { OutlineButton, PrimaryButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/controls";
import { simpleFieldError } from "@/lib/simpleFieldError";
import { t } from "@/lib/labels";

type RoleOption = { value: string; label: string };

type UserPayload = {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
};

export default function UserForm({
  user,
  roles,
}: {
  user?: UserPayload;
  roles: RoleOption[];
}) {
  const isEdit = Boolean(user?.id);
  const form = useForm({
    name: user?.name ?? "",
    email: user?.email ?? "",
    password: "",
    password_confirmation: "",
    role: user?.role ?? "staff",
    is_active: user?.is_active ?? true,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isEdit && user) {
      form.put(`/admin/users/${user.id}`, {
        onSuccess: () => form.reset("password", "password_confirmation"),
      });
    } else {
      form.post("/admin/users", {
        onSuccess: () => form.reset(),
      });
    }
  };

  return (
    <div>
      <Head title={isEdit ? t("editUser") : t("newUser")} />
      <PageHeader
        title={isEdit ? t("editUser") : t("newUser")}
        description={t("staffSignInHelp")}
        actions={<OutlineButton href="/admin/users">{t("back")}</OutlineButton>}
      />
      <form className="mt-4 max-w-lg space-y-4 rounded-card border border-brand-border bg-white p-6 shadow-card" onSubmit={submit}>
        <div>
          <label className="field-label" htmlFor="name">
            {t("name")}
          </label>
          <Input id="name" value={form.data.name} onChange={(e) => form.setData("name", e.target.value)} />
          {form.errors.name && <p className="mt-1 text-xs text-brand-danger">{simpleFieldError(form.errors.name)}</p>}
        </div>
        <div>
          <label className="field-label" htmlFor="email">
            {t("email")}
          </label>
          <Input id="email" type="email" value={form.data.email} onChange={(e) => form.setData("email", e.target.value)} />
          {form.errors.email && <p className="mt-1 text-xs text-brand-danger">{simpleFieldError(form.errors.email)}</p>}
        </div>
        <div>
          <label className="field-label" htmlFor="role">
            {t("role")}
          </label>
          <select
            id="role"
            className="input"
            value={form.data.role}
            onChange={(e) => form.setData("role", e.target.value)}
          >
            {roles.map((role) => (
              <option key={role.value} value={role.value}>
                {role.value === "admin" ? t("administratorRole") : role.value === "staff" ? t("staffRole") : role.label}
              </option>
            ))}
          </select>
          {form.errors.role && <p className="mt-1 text-xs text-brand-danger">{simpleFieldError(form.errors.role)}</p>}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.data.is_active}
            onChange={(e) => form.setData("is_active", e.target.checked)}
          />
          {t("active")}
        </label>
        <PasswordField
          id="password"
          label={isEdit ? t("newPassword") : t("password")}
          value={form.data.password}
          autoComplete="new-password"
          error={form.errors.password}
          onChange={(value) => form.setData("password", value)}
        />
        {!isEdit && (
          <PasswordField
            id="password_confirmation"
            label={t("confirmPassword")}
            value={form.data.password_confirmation}
            autoComplete="new-password"
            error={form.errors.password_confirmation}
            onChange={(value) => form.setData("password_confirmation", value)}
          />
        )}
        <PrimaryButton type="submit" processing={form.processing}>
          {form.processing ? t("saving") : t("save")}
        </PrimaryButton>
      </form>
    </div>
  );
}