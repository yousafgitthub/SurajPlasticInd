import type { Metadata } from "next";
import { Suspense } from "react";
import { InvoiceFormPage } from "@/components/sales/InvoiceFormPage";
import { LoadingState } from "@/components/ui";

export const metadata: Metadata = { title: "New Sales Invoice" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading invoice form" />}>
      <InvoiceFormPage />
    </Suspense>
  );
}
