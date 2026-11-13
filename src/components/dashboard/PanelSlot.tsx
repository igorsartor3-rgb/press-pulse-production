import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelSlotProps {
  title: string;
  description?: string;
  icon: LucideIcon;
  className?: string;
  actions?: ReactNode;
  children?: ReactNode;
}

/** Container for future charts/tables. Renders an empty placeholder until children are provided. */
export function PanelSlot({ title, description, icon: Icon, className, actions, children }: PanelSlotProps) {
  return (
    <section className={cn("surface-card flex flex-col", className)}>
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-3">
          <Icon className="size-4 text-steel" />
          <div>
            <h2 className="font-display text-sm font-semibold text-foreground">{title}</h2>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
        </div>
        {actions}
      </header>
      <div className="flex-1 p-5">
        {children ?? (
          <div className="grid-blueprint grid h-full min-h-48 place-items-center rounded-lg border border-dashed border-border">
            <span className="rounded-md bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
              Área reservada
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
