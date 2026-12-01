import { ReceivingFormMysql } from "@/components/rawPlastic/ReceivingFormMysql";
import type { ServerCategory, ServerColor, ServerPerson, ServerReceiptDetail } from "@/components/rawPlastic/receivingServerTypes";

export default function Page({
  receipt,
  people,
  categories,
  colors,
}: {
  receipt: ServerReceiptDetail | null;
  people: ServerPerson[];
  categories: ServerCategory[];
  colors: ServerColor[];
}) {
  return <ReceivingFormMysql receipt={receipt} people={people} categories={categories} colors={colors} />;
}