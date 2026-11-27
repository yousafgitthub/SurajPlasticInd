import { PaymentDetailMysql } from "@/components/sales/PaymentDetailMysql";

export default function Page(props: Parameters<typeof PaymentDetailMysql>[0]) {
  return <PaymentDetailMysql {...props} />;
}
