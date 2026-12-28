import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { OutlineButton } from "@/components/ui/Button";
import { t } from "@/lib/labels";

export default function AccessDenied() {
  return (
    <div>
      <Head title={t("accessDenied")} />
      <PageHeader
        title={t("accessDenied")}
        description={t("adminOnlyHelp")}
      />
      <p className="mt-4 text-sm text-brand-muted">
        {t("accessDeniedHelp")}
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <OutlineButton href="/" className="justify-center">
          {t("goToDashboard")}
        </OutlineButton>
        <Link href="/settings" className="btn btn-secondary justify-center">
          {t("settings")}
        </Link>
      </div>
    </div>
  );
}
