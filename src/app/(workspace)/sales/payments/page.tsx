import type { Metadata } from "next";
import { PaymentListPage } from "@/components/sales/PaymentListPage";

export const metadata: Metadata = { title: "Payments" };

export default function Page() {
  return <PaymentListPage />;
}
