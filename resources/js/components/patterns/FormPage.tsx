import { PageHeader } from "@/components/shell/PageHeader";
import type { Crumb } from "@/components/ui/Breadcrumb";
import { cx } from "@/lib/cx";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import { simpleFieldError } from "@/lib/simpleFieldError";

type FormPageProps = {
  title: string;
  description?: string;
  breadcrumbs?: Crumb[];
  actions?: React.ReactNode;
  errorSummary?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  showAccent?: boolean;
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
};

export function FormPage({
  title,
  description,
  breadcrumbs,
  actions,
  errorSummary,
  children,
  footer,
  className,
  showAccent = true,
  onSubmit,
}: FormPageProps) {
  const mutationBusy = useMutationBusy();

  return (
    <div className={cx("w-full", className)}>
      <PageHeader title={title} description={description} breadcrumbs={breadcrumbs} actions={actions} showAccent={showAccent} />
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (mutationBusy) return;
          onSubmit?.(event);
        }}
        noValidate
      >
        {errorSummary ? (
          <div className="rounded-card border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#991b1b]" role="alert">
            {typeof errorSummary === "string" ? simpleFieldError(errorSummary) : errorSummary}
          </div>
        ) : null}
        {children}
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-brand-border pt-4">{footer}</div> : null}
      </form>
    </div>
  );
}
