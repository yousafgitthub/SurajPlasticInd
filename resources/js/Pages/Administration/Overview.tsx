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
        Manage application sign-in accounts and verify administrator-only access.
      </p>
      <Link href="/admin/users" className="btn btn-primary mt-4 inline-flex">
        User management
      </Link>
    </div>
  );
}