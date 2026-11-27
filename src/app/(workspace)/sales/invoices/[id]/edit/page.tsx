import type { Metadata } from "next";
import { Suspense } from "react";
import { InvoiceFormPage } from "@/components/sales/InvoiceFormPage";
import { LoadingState } from "@/components/ui";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Edit Sales Invoice" };

export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<LoadingState label="Loading invoice form" />}>
      <InvoiceFormPage invoiceId={params.id} />
    </Suspense>
  );
}
