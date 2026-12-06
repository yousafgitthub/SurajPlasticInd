import { ProductionFormMysql } from "@/components/dana/ProductionFormMysql";
import type {
  DanaBatchDetail,
  DanaCategoryOption,
  DanaHallOption,
  DanaMaterialColorOption,
  DanaOperatorOption,
  DanaRawLotOption,
} from "@/components/dana/danaProductionTypes";

export default function Page({
  batch,
  rawLots,
  halls,
  operators,
  categories,
  colors,
}: {
  batch: DanaBatchDetail | null;
  rawLots: DanaRawLotOption[];
  halls: DanaHallOption[];
  operators: DanaOperatorOption[];
  categories: DanaCategoryOption[];
  colors: DanaMaterialColorOption[];
}) {
  return (
    <ProductionFormMysql
      batch={batch}
      rawLots={rawLots}
      halls={halls}
      operators={operators}
      categories={categories}
      colors={colors}
    />
  );
}
