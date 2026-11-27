import { ReceivingFormMysql } from "@/components/rawPlastic/ReceivingFormMysql";
import type { ServerCategory, ServerPerson, ServerReceiptDetail } from "@/components/rawPlastic/receivingServerTypes";

export default function Page({
  receipt,
  people,
  categories,
}: {
  receipt: ServerReceiptDetail | null;
  people: ServerPerson[];
  categories: ServerCategory[];
}) {
  return <ReceivingFormMysql receipt={receipt} people={people} categories={categories} />;
}