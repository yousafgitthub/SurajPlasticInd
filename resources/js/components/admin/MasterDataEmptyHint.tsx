import { Link, usePage } from "@inertiajs/react";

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
  const label = kind === "categories" ? "categories" : "colors";

  return (
    <p className="mb-4 text-sm text-brand-muted">
      No active material {label} yet.
      {isAdmin ? (
        <>
          {" "}
          <Link href={href} className="font-medium text-brand-emerald hover:underline">
            Add {kind === "categories" ? "a category" : "a color"}
          </Link>{" "}
          in Administration.
        </>
      ) : (
        <> Ask an administrator to add master {label} under Administration.</>
      )}
    </p>
  );
}