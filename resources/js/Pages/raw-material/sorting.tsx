import { SortingPageMysql } from "@/components/rawPlastic/SortingPageMysql";
import type { LaravelPaginator } from "@/components/rawPlastic/receivingServerTypes";
import type { ServerCategory } from "@/components/rawPlastic/receivingServerTypes";

export default function Page(props: {
  unsortedLots: Parameters<typeof SortingPageMysql>[0]["unsortedLots"];
  categories: ServerCategory[];
  history: LaravelPaginator<Parameters<typeof SortingPageMysql>[0]["history"]["data"][number]>;
  filters: Record<string, string | undefined>;
}) {
  return <SortingPageMysql {...props} />;
}