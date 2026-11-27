import { PurchaseDetailMysql } from "@/components/dana/PurchaseDetailMysql";

export default function Page(props: Parameters<typeof PurchaseDetailMysql>[0]) {
  return <PurchaseDetailMysql {...props} />;
}
