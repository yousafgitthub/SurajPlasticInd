import { PaymentListMysql } from "@/components/sales/PaymentListMysql";

export default function Page(props: Parameters<typeof PaymentListMysql>[0]) {
  return <PaymentListMysql {...props} />;
}
