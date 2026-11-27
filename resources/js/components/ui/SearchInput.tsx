"use client";

import { forwardRef } from "react";
import { Search, X } from "lucide-react";
import { cx } from "@/lib/cx";
import { Input } from "./controls";
import { Button } from "./Button";

type SearchInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "value"> & {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (value: string) => void;
  clearable?: boolean;
};

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { value, onChange, onSubmit, clearable = true, className, placeholder = "Search...", onKeyDown, ...props },
  ref,
) {
  return (
    <div className={cx("relative min-w-0 flex-1", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" aria-hidden />
      <Input
        ref={ref}
        type="search"
        value={value}
        placeholder={placeholder}
        className="pl-9 pr-10"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onSubmit?.(value);
          }
          onKeyDown?.(event);
        }}
        {...props}
      />
      {clearable && value ? (
        <Button
          variant="icon"
          size="sm"
          className="absolute right-1 top-1/2 -translate-y-1/2"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            onSubmit?.("");
          }}
        >
          <X className="h-4 w-4" />
        </Button>
      ) : null}
    </div>
  );
});
