import { Plus } from "lucide-react";
import { Button } from "./Button";

type SelectWithAddProps = {
  children: React.ReactNode;
  onAdd: () => void;
  addLabel: string;
  disabled?: boolean;
};

/** Keeps a dropdown and its + action on one row, matching control height. */
export function SelectWithAdd({ children, onAdd, addLabel, disabled }: SelectWithAddProps) {
  return (
    <div className="control-row">
      {children}
      {disabled ? null : (
        <Button
          type="button"
          variant="outline"
          className="btn-add"
          title={addLabel}
          aria-label={addLabel}
          onClick={onAdd}
        >
          <Plus className="h-4 w-4" aria-hidden />
        </Button>
      )}
    </div>
  );
}
