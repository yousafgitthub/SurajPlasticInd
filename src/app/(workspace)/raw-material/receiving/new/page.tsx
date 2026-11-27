import type { Metadata } from "next";
import { ReceivingFormPage } from "@/components/rawPlastic/ReceivingFormPage";

export const metadata: Metadata = { title: "New Plastic Receipt" };

export default function Page() {
  return <ReceivingFormPage />;
}
