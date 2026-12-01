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
  contentClassName?: string;
  /** Removes inner padding (for edge-to-edge tables). */
  flush?: boolean;
}

/** Card container for a dashboard chart or table. */
export function PanelSlot({ title, description, icon: Icon, className, actions, children, contentClassName, flush }: PanelSlotProps) {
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
      <div className={cn("flex-1", flush ? "" : "p-5", contentClassName)}>
        {children}
      </div>
    </section>
  );
}
