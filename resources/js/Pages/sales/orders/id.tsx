import { OrderDetailMysql } from "@/components/sales/OrderDetailMysql";

export default function Page(props: Parameters<typeof OrderDetailMysql>[0]) {
  return <OrderDetailMysql {...props} />;
}
