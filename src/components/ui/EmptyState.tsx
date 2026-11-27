import { Inbox } from "lucide-react";
import { cx } from "@/lib/cx";

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  compact?: boolean;
};

export function EmptyState({ title, description, action, icon, className, compact }: EmptyStateProps) {
  return (
    <div className={cx("empty-state", compact && "empty-state-compact", className)} role="status">
      <div className="empty-state-icon" aria-hidden>
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <p className="text-sm font-semibold text-brand-text">{title}</p>
      {description ? <p className="mt-1 max-w-md text-sm text-brand-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
