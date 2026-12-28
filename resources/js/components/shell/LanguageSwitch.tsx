import { useEffect, useState } from "react";
import { applyUiLanguage, readUiLanguage, setUiLanguage, type UiLanguage } from "@/lib/uiLanguage";
import { t } from "@/lib/labels";

export function LanguageSwitch() {
  const [language, setLanguage] = useState<UiLanguage>("en");

  useEffect(() => {
    const sync = () => setLanguage(readUiLanguage());
    sync();
    applyUiLanguage(readUiLanguage());
    window.addEventListener("suraj-ui-language", sync);
    return () => window.removeEventListener("suraj-ui-language", sync);
  }, []);

  return (
    <div className="language-switch" role="group" aria-label={t("pageLanguage")}>
      <button
        type="button"
        className={language === "en" ? "is-active" : undefined}
        aria-pressed={language === "en"}
        aria-label={t("english")}
        onClick={() => setUiLanguage("en")}
      >
        <span className="lang-full">{t("english")}</span>
        <span className="lang-short">EN</span>
      </button>
      <button
        type="button"
        className={language === "ur" ? "is-active" : undefined}
        aria-pressed={language === "ur"}
        onClick={() => setUiLanguage("ur")}
      >
        اردو
      </button>
    </div>
  );
}
