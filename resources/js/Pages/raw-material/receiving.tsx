import { ReceivingListMysql } from "@/components/rawPlastic/ReceivingListMysql";
import type { LaravelPaginator, ServerCategory, ServerPerson, ServerReceiptRow } from "@/components/rawPlastic/receivingServerTypes";

type Props = {
  receipts: LaravelPaginator<ServerReceiptRow>;
  filters: Record<string, string | undefined>;
  people: ServerPerson[];
  categories: ServerCategory[];
};

export default function Page(props: Props) {
  return <ReceivingListMysql {...props} />;
}