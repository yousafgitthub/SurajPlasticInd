import { StockPageMysql } from "@/components/rawPlastic/StockPageMysql";

export default function Page(props: Parameters<typeof StockPageMysql>[0]) {
  return <StockPageMysql {...props} />;
}