import { CheckCircle2, AlertTriangle, XCircle, PowerOff } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StorageHealth } from "@/lib/types";
import { storageHealthLabel } from "@/lib/types";

const cfg: Record<
  StorageHealth,
  { icon: typeof CheckCircle2; cls: string; dot: string }
> = {
  healthy: {
    icon: CheckCircle2,
    cls: "text-success bg-success/10 border-success/20",
    dot: "bg-success",
  },
  warning: {
    icon: AlertTriangle,
    cls: "text-warning bg-warning/10 border-warning/20",
    dot: "bg-warning",
  },
  critical: {
    icon: XCircle,
    cls: "text-destructive bg-destructive/10 border-destructive/20",
    dot: "bg-destructive animate-pulse-soft",
  },
  offline: {
    icon: PowerOff,
    cls: "text-muted-foreground bg-muted/40 border-border",
    dot: "bg-muted-foreground",
  },
};

export function HealthBadge({ status, compact = false }: { status: StorageHealth; compact?: boolean }) {
  const c = cfg[status];
  const Icon = c.icon;
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} aria-hidden />
        <span className="text-xs text-muted-foreground">{storageHealthLabel[status]}</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        c.cls,
      )}
    >
      <Icon className="h-3 w-3" />
      {storageHealthLabel[status]}
    </span>
  );
}
