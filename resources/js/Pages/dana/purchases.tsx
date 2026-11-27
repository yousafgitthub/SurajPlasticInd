import { PurchaseListMysql } from "@/components/dana/PurchaseListMysql";

export default function Page(props: Parameters<typeof PurchaseListMysql>[0]) {
  return <PurchaseListMysql {...props} />;
}
