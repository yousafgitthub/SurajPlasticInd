import { DailyClosingPage } from "@/components/people/DailyClosingPage";

export default function Page(props: Parameters<typeof DailyClosingPage>[0]) {
  return <DailyClosingPage {...props} />;
}
