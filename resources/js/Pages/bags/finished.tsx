import { FinishedStockMysql } from "@/components/bags/FinishedStockMysql";

export default function Page(props: Parameters<typeof FinishedStockMysql>[0]) {
  return <FinishedStockMysql {...props} />;
}
