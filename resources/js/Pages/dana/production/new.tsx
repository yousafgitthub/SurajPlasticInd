import { ProductionFormMysql } from "@/components/dana/ProductionFormMysql";
import type {
  DanaBatchDetail,
  DanaCategoryOption,
  DanaHallOption,
  DanaMachineOption,
  DanaRawLotOption,
} from "@/components/dana/danaProductionTypes";

export default function Page({
  batch,
  rawLots,
  halls,
  machines,
  categories,
}: {
  batch: DanaBatchDetail | null;
  rawLots: DanaRawLotOption[];
  halls: DanaHallOption[];
  machines: DanaMachineOption[];
  categories: DanaCategoryOption[];
}) {
  return (
    <ProductionFormMysql batch={batch} rawLots={rawLots} halls={halls} machines={machines} categories={categories} />
  );
}
