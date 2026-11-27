import { ProductionListMysql } from "@/components/dana/ProductionListMysql";
import type {
  DanaBatchPaginator,
  DanaCategoryOption,
  DanaHallOption,
  DanaMachineOption,
  DanaPostedSummaries,
} from "@/components/dana/danaProductionTypes";

type Props = {
  batches: DanaBatchPaginator;
  summaries: DanaPostedSummaries;
  filters: Record<string, string | undefined>;
  halls: DanaHallOption[];
  machines: DanaMachineOption[];
  categories: DanaCategoryOption[];
};

export default function Page(props: Props) {
  return <ProductionListMysql {...props} />;
}
