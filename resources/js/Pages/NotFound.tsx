import { Link } from "@inertiajs/react";
import { PageHeader } from "@/components/shell/PageHeader";

export default function NotFound() {
  return (
    <div>
      <PageHeader title="Page not found" description="This route is not registered in the factory workspace." />
      <p className="mt-4 text-brand-muted">
        <Link href="/" className="font-medium text-brand-emerald hover:underline">
          Return to dashboard
        </Link>
      </p>
    </div>
  );
}