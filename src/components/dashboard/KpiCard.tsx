import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: string;
  unit?: string;
  delta?: string;
  deltaTone?: "up" | "down" | "neutral";
  icon: LucideIcon;
  accent?: "primary" | "success" | "warning" | "destructive" | "perf";
}

const accentMap = {
  primary: "text-primary bg-primary/10",
  success: "text-success bg-success/10",
  warning: "text-warning bg-warning/10",
  destructive: "text-destructive bg-destructive/10",
  perf: "text-perf bg-perf/10",
} as const;

export function KpiCard({
  label,
  value,
  unit,
  delta,
  deltaTone = "neutral",
  icon: Icon,
  accent = "primary",
}: KpiCardProps) {
  return (
    <div className="panel relative overflow-hidden p-4">
      <div className="absolute inset-0 bg-gradient-glow opacity-40 pointer-events-none" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-numeric text-3xl font-semibold text-foreground">{value}</span>
            {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
          </div>
          {delta && (
            <p
              className={cn(
                "mt-1 text-numeric text-xs",
                deltaTone === "up" && "text-success",
                deltaTone === "down" && "text-destructive",
                deltaTone === "neutral" && "text-muted-foreground",
              )}
            >
              {delta}
            </p>
          )}
        </div>
        <div className={cn("flex h-9 w-9 items-center justify-center rounded-md", accentMap[accent])}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
