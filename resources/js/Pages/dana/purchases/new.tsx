import { PurchaseFormMysql } from "@/components/dana/PurchaseFormMysql";

export default function Page(props: Parameters<typeof PurchaseFormMysql>[0]) {
  return <PurchaseFormMysql {...props} />;
}
