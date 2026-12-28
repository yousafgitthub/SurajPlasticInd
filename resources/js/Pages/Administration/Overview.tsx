import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { t } from "@/lib/labels";

export default function AdministrationOverview() {
  return (
    <div>
      <Head title={t("administration")} />
      <PageHeader
        title={t("administration")}
        description={t("adminOnlyHelp")}
      />
      <p className="mt-4 text-sm text-brand-muted">
        {t("adminOverviewHelp")}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/admin/users" className="btn btn-primary inline-flex">
          {t("users")}
        </Link>
        <Link href="/admin/material-categories" className="btn btn-secondary inline-flex">
          {t("materialCategories")}
        </Link>
        <Link href="/admin/material-colors" className="btn btn-secondary inline-flex">
          {t("materialColors")}
        </Link>
        <Link href="/admin/packaging" className="btn btn-secondary inline-flex">
          {t("packagingSettings")}
        </Link>
      </div>
    </div>
  );
}
