import { AlertCircle } from "lucide-react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/labels";
import { PrimaryButton } from "./Button";

type ErrorStateProps = {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
};

export function ErrorState({
  title,
  description,
  onRetry,
  className,
}: ErrorStateProps) {
  const heading = title ?? t("loadFailed");
  const help = description ?? t("loadFailedHelp");
  return (
    <div className={cx("error-state", className)} role="alert">
      <div className="error-state-icon" aria-hidden>
        <AlertCircle className="h-6 w-6" />
      </div>
      <p className="text-sm font-semibold text-brand-text">{heading}</p>
      <p className="mt-1 max-w-md text-sm text-brand-muted">{help}</p>
      {onRetry ? (
        <div className="mt-4">
          <PrimaryButton type="button" onClick={onRetry}>
            {t("tryAgain")}
          </PrimaryButton>
        </div>
      ) : null}
    </div>
  );
}
