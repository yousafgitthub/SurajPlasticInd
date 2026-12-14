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
        Manage sign-in accounts, master data, and packaging weights used on factory forms.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/admin/users" className="btn btn-primary inline-flex">
          User management
        </Link>
        <Link href="/admin/material-categories" className="btn btn-secondary inline-flex">
          Categories
        </Link>
        <Link href="/admin/material-colors" className="btn btn-secondary inline-flex">
          Colors
        </Link>
        <Link href="/admin/packaging" className="btn btn-secondary inline-flex">
          Packaging / Bag Configuration
        </Link>
      </div>
    </div>
  );
}