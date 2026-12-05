import { cn } from "@/lib/utils";
import {
  type BusinessSegment,
  type BusinessType,
} from "@/lib/financial-types";

interface BusinessSegmentFilterProps {
  options: BusinessType[];
  value: BusinessSegment;
  onChange: (value: BusinessSegment) => void;
  disabled?: boolean;
}

export function BusinessSegmentFilter({
  options,
  value,
  onChange,
  disabled,
}: BusinessSegmentFilterProps) {
  const segments: BusinessSegment[] = ["all", ...options];

  return (
    <div
      role="group"
      aria-label="Business segment"
      className="inline-flex items-center rounded-full border border-border bg-secondary p-0.5"
    >
      {segments.map((segment) => (
        <button
          key={segment}
          type="button"
          aria-pressed={value === segment}
          disabled={disabled}
          onClick={() => onChange(segment)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50",
            value === segment
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {segment === "all" ? "All" : segment}
        </button>
      ))}
    </div>
  );
}
