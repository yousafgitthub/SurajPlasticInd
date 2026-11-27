import { OrderListMysql } from "@/components/sales/OrderListMysql";

export default function Page(props: Parameters<typeof OrderListMysql>[0]) {
  return <OrderListMysql {...props} />;
}
