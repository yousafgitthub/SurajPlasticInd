import type { Metadata } from "next";
import { OrderFormPage } from "@/components/sales/OrderFormPage";

export const metadata: Metadata = { title: "New Customer Order" };

export default function Page() {
  return <OrderFormPage />;
}
