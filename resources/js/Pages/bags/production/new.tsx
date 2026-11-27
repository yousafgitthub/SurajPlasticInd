import { BagProductionFormMysql } from "@/components/bags/BagProductionFormMysql";
import type {
  BagBatchDetail,
  BagDanaLotOption,
  BagHallOption,
  BagMachineOption,
  BagProductOption,
} from "@/components/bags/bagProductionTypes";

export default function Page({
  batch,
  danaLots,
  products,
  halls,
  machines,
}: {
  batch: BagBatchDetail | null;
  danaLots: BagDanaLotOption[];
  products: BagProductOption[];
  halls: BagHallOption[];
  machines: BagMachineOption[];
}) {
  return (
    <BagProductionFormMysql
      batch={batch}
      danaLots={danaLots}
      products={products}
      halls={halls}
      machines={machines}
    />
  );
}
