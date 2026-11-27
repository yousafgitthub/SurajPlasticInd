import type { Metadata } from "next";
import { ReceivingListPage } from "@/components/rawPlastic/ReceivingListPage";

export const metadata: Metadata = { title: "Plastic Receiving" };

export default function Page() {
  return <ReceivingListPage />;
}
