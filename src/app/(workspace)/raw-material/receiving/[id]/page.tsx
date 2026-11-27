import type { Metadata } from "next";
import { ReceivingDetailPage } from "@/components/rawPlastic/ReceivingDetailPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Plastic Receipt" };

export default function Page({ params }: PageProps) {
  return <ReceivingDetailPage receiptId={params.id} />;
}
