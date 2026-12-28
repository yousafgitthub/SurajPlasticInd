import { Link, usePage } from "@inertiajs/react";
import { t } from "@/lib/labels";

type AuthProps = {
  auth: { user: { role: string } | null };
};

type Props = {
  kind: "categories" | "colors";
};

export function MasterDataEmptyHint({ kind }: Props) {
  const { auth } = usePage<AuthProps>().props;
  const isAdmin = auth.user?.role === "admin";
  const href = kind === "categories" ? "/admin/material-categories/create" : "/admin/material-colors/create";

  return (
    <p className="mb-4 text-sm text-brand-muted">
      {kind === "categories" ? t("noActiveCategoriesYet") : t("noActiveColorsYet")}
      {isAdmin ? (
        <>
          {" "}
          <Link href={href} className="font-medium text-brand-emerald hover:underline">
            {kind === "categories" ? t("addACategory") : t("addAColor")}
          </Link>{" "}
          {t("inAdministration")}
        </>
      ) : (
        <> {t("askAdminMaster")}</>
      )}
    </p>
  );
}
