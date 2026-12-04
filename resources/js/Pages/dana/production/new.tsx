import { ProductionFormMysql } from "@/components/dana/ProductionFormMysql";
import type {
  DanaBatchDetail,
  DanaCategoryOption,
  DanaHallOption,
  DanaMachineOption,
  DanaMaterialColorOption,
  DanaRawLotOption,
} from "@/components/dana/danaProductionTypes";

export default function Page({
  batch,
  rawLots,
  halls,
  machines,
  categories,
  colors,
}: {
  batch: DanaBatchDetail | null;
  rawLots: DanaRawLotOption[];
  halls: DanaHallOption[];
  machines: DanaMachineOption[];
  categories: DanaCategoryOption[];
  colors: DanaMaterialColorOption[];
}) {
  return (
    <ProductionFormMysql
      batch={batch}
      rawLots={rawLots}
      halls={halls}
      machines={machines}
      categories={categories}
      colors={colors}
    />
  );
}
