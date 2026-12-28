import { type ReactNode } from "react";
import { PageStatusFrame } from "@/components/patterns/PageStatusFrame";
import { LanguageSwitch } from "@/components/shell/LanguageSwitch";
import { useUiLanguage } from "@/lib/uiLanguage";

export default function GuestLayout({ children }: { children: ReactNode }) {
  const language = useUiLanguage();

  return (
    <PageStatusFrame>
      <div className="guest-language-bar">
        <LanguageSwitch />
      </div>
      <div key={language}>{children}</div>
    </PageStatusFrame>
  );
}
