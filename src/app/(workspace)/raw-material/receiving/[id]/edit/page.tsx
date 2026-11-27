import type { Metadata } from "next";
import { ReceivingFormPage } from "@/components/rawPlastic/ReceivingFormPage";

type PageProps = { params: { id: string } };

export const metadata: Metadata = { title: "Edit Plastic Receipt" };

export default function Page({ params }: PageProps) {
  return <ReceivingFormPage receiptId={params.id} />;
}
