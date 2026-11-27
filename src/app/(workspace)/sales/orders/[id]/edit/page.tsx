import type { Metadata } from "next";
import { OrderFormPage } from "@/components/sales/OrderFormPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Edit Customer Order" };

export default function Page({ params }: PageProps) {
  return <OrderFormPage orderId={params.id} />;
}
