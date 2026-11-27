import type { Metadata } from "next";
import { OrderListPage } from "@/components/sales/OrderListPage";

export const metadata: Metadata = { title: "Customer Orders" };

export default function Page() {
  return <OrderListPage />;
}
