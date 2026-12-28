import { useEffect, useRef } from "react";
import { useForm, usePage } from "@inertiajs/react";
import { PasswordField } from "@/components/auth/PasswordField";
import { FormSection, PrimaryButton, useToast } from "@/components/ui";
import { t } from "@/lib/labels";
import { translateSystemMessage } from "@/lib/systemMessages";

export function ChangePasswordForm() {
  const toast = useToast();
  const sectionRef = useRef<HTMLDivElement>(null);
  const shownStatus = useRef("");
  const status = usePage<{ flash?: { status?: string } }>().props.flash?.status;
  const form = useForm({
    current_password: "",
    password: "",
    password_confirmation: "",
  });

  useEffect(() => {
    if (window.location.hash !== "#change-password") return;
    sectionRef.current?.scrollIntoView({ block: "start" });
  }, []);

  useEffect(() => {
    if (!status || shownStatus.current === status) return;
    shownStatus.current = status;
    if (status === "Your password has been changed.") {
      toast.push({ tone: "success", title: translateSystemMessage(status) ?? t("passwordChanged") });
    }
  }, [status, toast]);

  return (
    <div id="change-password" ref={sectionRef} className="mt-4 scroll-mt-24">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (form.processing) return;
          form.put("/account/password", {
            preserveScroll: true,
            onSuccess: () => form.reset("current_password", "password", "password_confirmation"),
          });
        }}
      >
        <FormSection title={t("changePassword")} description={t("changePasswordHelp")} layout="stack">
          <PasswordField
            id="current_password"
            label={t("currentPassword")}
            value={form.data.current_password}
            autoComplete="current-password"
            error={form.errors.current_password}
            onChange={(value) => form.setData("current_password", value)}
          />
          <PasswordField
            id="new_password"
            label={t("newPassword")}
            value={form.data.password}
            autoComplete="new-password"
            error={form.errors.password}
            onChange={(value) => form.setData("password", value)}
          />
          <PasswordField
            id="password_confirmation"
            label={t("confirmPassword")}
            value={form.data.password_confirmation}
            autoComplete="new-password"
            error={form.errors.password_confirmation}
            onChange={(value) => form.setData("password_confirmation", value)}
          />
          <div className="flex justify-end">
            <PrimaryButton type="submit" processing={form.processing} disabled={form.processing}>
              {form.processing ? t("saving") : t("changePassword")}
            </PrimaryButton>
          </div>
        </FormSection>
      </form>
    </div>
  );
}
