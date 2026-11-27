import type { Metadata } from "next";
import { PaymentDetailPage } from "@/components/sales/PaymentDetailPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Payment" };

export default function Page({ params }: PageProps) {
  return <PaymentDetailPage paymentId={params.id} />;
}
