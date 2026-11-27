import { BagProductionListMysql } from "@/components/bags/BagProductionListMysql";
import type {
  BagBatchPaginator,
  BagHallOption,
  BagMachineOption,
  BagPostedSummaries,
  BagProductOption,
} from "@/components/bags/bagProductionTypes";

type Props = {
  batches: BagBatchPaginator;
  summaries: BagPostedSummaries;
  filters: Record<string, string | undefined>;
  products: BagProductOption[];
  halls: BagHallOption[];
  machines: BagMachineOption[];
};

export default function Page(props: Props) {
  return <BagProductionListMysql {...props} />;
}
