import { ReceivingDetailMysql } from "@/components/rawPlastic/ReceivingDetailMysql";
import type { ServerReceiptDetail } from "@/components/rawPlastic/receivingServerTypes";

export default function Page({
  receipt,
  lots,
  khata,
}: {
  receipt: ServerReceiptDetail;
  lots: { id: number; category?: string; color: string; sorted_state: string; available_kg: number }[];
  khata: { entry_type: string; amount: string | number; note: string; entry_date: string }[];
}) {
  return <ReceivingDetailMysql receipt={receipt} lots={lots} khata={khata} />;
}