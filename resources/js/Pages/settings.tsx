import { SettingsPage } from "@/components/shell/SettingsPage";
import type { CompanyProfile } from "@/lib/brand";

export default function Page({ company }: { company: CompanyProfile }) {
  return <SettingsPage company={company} />;
}
