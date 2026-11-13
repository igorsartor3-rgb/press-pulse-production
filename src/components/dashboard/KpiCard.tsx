import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: string;
  unit: string;
  icon: LucideIcon;
  hint?: string;
  highlight?: boolean;
}

export function KpiCard({ label, value, unit, icon: Icon, hint, highlight }: KpiCardProps) {
  return (
    <div className={cn("surface-card relative overflow-hidden p-5", highlight && "surface-glow")}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <span
          className={cn(
            "grid size-9 place-items-center rounded-lg border border-border bg-secondary",
            highlight ? "text-primary" : "text-steel",
          )}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span
          className={cn(
            "font-mono text-3xl font-semibold tracking-tight tabular-nums",
            highlight ? "text-gradient-primary" : "text-foreground",
          )}
        >
          {value}
        </span>
        <span className="font-mono text-sm text-muted-foreground">{unit}</span>
      </div>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 h-0.5",
          highlight ? "bg-gradient-primary" : "bg-border",
        )}
      />
    </div>
  );
}

export function KpiCardSkeleton() {
  return (
    <div className="surface-card p-5">
      <div className="h-3 w-32 animate-pulse rounded bg-muted" />
      <div className="mt-6 h-8 w-40 animate-pulse rounded bg-muted" />
      <div className="mt-3 h-3 w-24 animate-pulse rounded bg-muted" />
    </div>
  );
}
