import { InventoryPageMysql } from "@/components/dana/InventoryPageMysql";

export default function Page(props: Parameters<typeof InventoryPageMysql>[0]) {
  return <InventoryPageMysql {...props} />;
}
