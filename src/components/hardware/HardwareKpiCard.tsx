import type { HardwareKpi } from "@/lib/types";

export function HardwareKpiCard({ kpi, highlighted }: { kpi: HardwareKpi; highlighted?: boolean }) {
  return (
    <div className={`panel rounded-md p-3 ${highlighted ? "border-primary/70" : ""}`}>
      <p className="text-sm text-foreground">{kpi.label} ({kpi.total})</p>
      <div className="mt-2 flex items-end gap-5">
        <div>
          <p className="text-3xl font-semibold text-destructive">{kpi.faulty}</p>
          <p className="text-[11px] text-muted-foreground">Faulty</p>
        </div>
        <div>
          <p className="text-3xl font-semibold text-success">{kpi.healthy}</p>
          <p className="text-[11px] text-muted-foreground">Healthy</p>
        </div>
      </div>
    </div>
  );
}
