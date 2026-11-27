import { BagProductionDetailMysql } from "@/components/bags/BagProductionDetailMysql";
import type { BagBatchDetail, BagMovementRow } from "@/components/bags/bagProductionTypes";

export default function Page({ batch, movements }: { batch: BagBatchDetail; movements: BagMovementRow[] }) {
  return <BagProductionDetailMysql batch={batch} movements={movements} />;
}
