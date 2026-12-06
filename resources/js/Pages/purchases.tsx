import { PurchasesHubMysql } from "@/components/sales/PurchasesHubMysql";

export default function Page(props: Parameters<typeof PurchasesHubMysql>[0]) {
  return <PurchasesHubMysql {...props} />;
}
