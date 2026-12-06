import { ProfitLossReportPanel } from "@/components/reports/ProfitLossReportPanel";

export default function Page(props: Parameters<typeof ProfitLossReportPanel>[0]) {
  return <ProfitLossReportPanel {...props} />;
}
