import { DashboardScreen, type DashboardPayload } from "@/components/dashboard/DashboardScreen";

export default function Page({ dashboard }: { dashboard: DashboardPayload }) {
  return <DashboardScreen dashboard={dashboard} />;
}
