import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";

export default function AdministrationOverview() {
  return (
    <div>
      <Head title="Administration" />
      <PageHeader
        title="Administration"
        description="Administrator-only area. Staff accounts cannot access this route."
      />
      <p className="mt-4 text-sm text-brand-muted">
        Manage sign-in accounts and factory master data (material categories and colors).
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/admin/users" className="btn btn-primary inline-flex">
          User management
        </Link>
        <Link href="/admin/material-categories" className="btn btn-secondary inline-flex">
          Material categories
        </Link>
        <Link href="/admin/material-colors" className="btn btn-secondary inline-flex">
          Material colors
        </Link>
      </div>
    </div>
  );
}