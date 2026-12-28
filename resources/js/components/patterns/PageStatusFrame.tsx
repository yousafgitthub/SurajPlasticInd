import { ErrorState } from "@/components/ui/ErrorState";
import { useInertiaPageStatus } from "@/lib/inertiaPageStatus";
import { t } from "@/lib/labels";
import { useUiLanguage } from "@/lib/uiLanguage";

export function PageStatusFrame({ children }: { children: React.ReactNode }) {
  useUiLanguage();
  const { loading, failed, retry } = useInertiaPageStatus();

  if (failed) {
    return <ErrorState onRetry={retry} />;
  }

  return (
    <>
      {loading ? (
        <span className="sr-only" role="status">
          {t("loadingPage")}
        </span>
      ) : null}
      <div aria-busy={loading || undefined}>{children}</div>
    </>
  );
}
