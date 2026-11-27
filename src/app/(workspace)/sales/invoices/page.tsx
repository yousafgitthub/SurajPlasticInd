import type { Metadata } from "next";
import { InvoiceListPage } from "@/components/sales/InvoiceListPage";

export const metadata: Metadata = { title: "Sales Invoices" };

export default function Page() {
  return <InvoiceListPage />;
}
