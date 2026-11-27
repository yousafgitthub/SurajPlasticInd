import type { Metadata } from "next";
import { InvoiceDetailPage } from "@/components/sales/InvoiceDetailPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Sales Invoice" };

export default function Page({ params }: PageProps) {
  return <InvoiceDetailPage invoiceId={params.id} />;
}
