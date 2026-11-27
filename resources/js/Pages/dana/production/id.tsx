import { ProductionDetailMysql } from "@/components/dana/ProductionDetailMysql";
import type { DanaBatchDetail, DanaMovementRow } from "@/components/dana/danaProductionTypes";

export default function Page({ batch, movements }: { batch: DanaBatchDetail; movements: DanaMovementRow[] }) {
  return <ProductionDetailMysql batch={batch} movements={movements} />;
}
