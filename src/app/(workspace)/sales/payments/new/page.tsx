import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentFormPage } from "@/components/sales/PaymentFormPage";
import { LoadingState } from "@/components/ui";

export const metadata: Metadata = { title: "New Payment" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading payment form" />}>
      <PaymentFormPage />
    </Suspense>
  );
}
