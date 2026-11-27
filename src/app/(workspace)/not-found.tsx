import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/shell/PageHeader";

export default function NotFound() {
  return (
    <div className="page-wrap">
      <PageHeader title="Page not found" description="That address is not part of the factory menu." />
      <Card>
        <Link href="/" className="btn btn-primary">
          Back to dashboard
        </Link>
      </Card>
    </div>
  );
}
