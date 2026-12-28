import { Head } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { PrimaryButton } from "@/components/ui/Button";
import { t } from "@/lib/labels";

export default function NotFound() {
  return (
    <div>
      <Head title={t("pageNotFound")} />
      <PageHeader title={t("pageNotFound")} description={t("pageNotFoundHelp")} />
      <PrimaryButton href="/">{t("goToDashboard")}</PrimaryButton>
    </div>
  );
}
