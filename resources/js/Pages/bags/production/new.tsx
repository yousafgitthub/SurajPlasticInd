import { BagProductionFormMysql } from "@/components/bags/BagProductionFormMysql";
import type {
  BagBatchDetail,
  BagDanaLotOption,
  BagHallOption,
  BagMachineOption,
  BagOperatorOption,
  BagProductOption,
} from "@/components/bags/bagProductionTypes";

export default function Page({
  batch,
  danaLots,
  products,
  halls,
  machines,
  operators,
}: {
  batch: BagBatchDetail | null;
  danaLots: BagDanaLotOption[];
  products: BagProductOption[];
  halls: BagHallOption[];
  machines: BagMachineOption[];
  operators: BagOperatorOption[];
}) {
  return (
    <BagProductionFormMysql
      batch={batch}
      danaLots={danaLots}
      products={products}
      halls={halls}
      machines={machines}
      operators={operators}
    />
  );
}
