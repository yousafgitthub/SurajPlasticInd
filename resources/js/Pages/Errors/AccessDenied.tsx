import { Head, Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";
import { OutlineButton } from "@/components/ui/Button";

export default function AccessDenied() {
  return (
    <div>
      <Head title="Access denied" />
      <PageHeader
        title="Access denied"
        description="You do not have permission to view this administrator area."
      />
      <p className="mt-4 text-sm text-brand-muted">
        Staff accounts can use factory modules but cannot open administrator-only screens. Contact an administrator if
        you need elevated access.
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <OutlineButton href="/" className="justify-center">
          Back to dashboard
        </OutlineButton>
        <Link href="/settings" className="btn btn-secondary justify-center">
          Settings
        </Link>
      </div>
    </div>
  );
}