import type { Metadata } from "next";
import { OrderDetailPage } from "@/components/sales/OrderDetailPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Customer Order" };

export default function Page({ params }: PageProps) {
  return <OrderDetailPage orderId={params.id} />;
}
