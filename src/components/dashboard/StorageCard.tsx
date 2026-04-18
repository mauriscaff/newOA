import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, ChevronRight } from "lucide-react";
import { CapacityDonut } from "./CapacityDonut";
import { Sparkline } from "./Sparkline";
import { HealthBadge } from "./HealthBadge";
import type { StorageSystem } from "@/lib/types";
import { formatDecimalExact } from "@/lib/number";

const fmt = new Intl.NumberFormat("pt-BR");

export function StorageCard({ s }: { s: StorageSystem }) {
  const navigate = useNavigate();
  const offline = s.health === "offline" || s.iopsHistory.length === 0;
  const livreTb = Math.max(0, s.capacityTB - s.subscribedTotalTB);
  const storageUrl = `/storages/${encodeURIComponent(s.id)}`;
  const alarmsUrl = `/alarms?category=${encodeURIComponent(s.category)}&storage=${encodeURIComponent(s.name)}`;

  function openStorageDetail() {
    navigate(storageUrl);
  }

  function handleCardKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    openStorageDetail();
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={openStorageDetail}
      onKeyDown={handleCardKeyDown}
      className="panel group relative block cursor-pointer overflow-hidden p-4 text-left transition-all hover:border-primary/40 hover:shadow-glow"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-foreground">{s.name}</h3>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {s.model} · S/N: <span className="font-mono">{s.esn}</span> ·{" "}
            <span className="font-mono">{s.ip}</span>
          </p>
        </div>
        <HealthBadge status={s.health} />
      </div>

      <div className="mt-4 flex items-center gap-4">
        <CapacityDonut used={s.subscribedTotalTB} total={s.capacityTB} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Total fisico</span>
            <span className="text-numeric text-xs">
              <span className="text-foreground">{formatDecimalExact(s.capacityTB)}</span>
              <span className="text-muted-foreground"> TB</span>
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Total subscrito</span>
            <span className="text-numeric text-xs">
              <span className="text-foreground">{formatDecimalExact(s.subscribedTotalTB)}</span>
              <span className="text-muted-foreground"> TB</span>
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Livre</span>
            <span className="text-numeric text-xs">
              <span className="text-foreground">{formatDecimalExact(livreTb)}</span>
              <span className="text-muted-foreground"> TB</span>
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">IOPS</span>
            <span className="text-numeric text-xs text-foreground">{fmt.format(s.iops)}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Latência</span>
            <span className="text-numeric text-xs text-foreground">{s.latencyMs.toFixed(2)} ms</span>
          </div>
        </div>
      </div>

      <div className="mt-4 -mx-1">
        <div className="mb-1 flex items-center justify-between px-1">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">IOPS · 24h</span>
          <span className="text-[10px] text-muted-foreground">
            {fmt.format(s.throughputMBs)} MB/s
          </span>
        </div>
        {offline ? (
          <div className="flex h-10 items-center justify-center rounded bg-muted/30">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Sem dados</span>
          </div>
        ) : (
          <Sparkline data={s.iopsHistory} color="var(--perf)" />
        )}
      </div>

      {s.alerts > 0 && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            navigate(alarmsUrl);
          }}
          className="mt-3 flex items-center gap-1.5 rounded-md border border-warning/20 bg-warning/5 px-2 py-1.5 transition-colors hover:bg-warning/10"
        >
          <Bell className="h-3 w-3 text-warning" />
          <span className="text-xs text-warning">
            {s.alerts} alerta{s.alerts > 1 ? "s" : ""} ativo{s.alerts > 1 ? "s" : ""} · clicar para abrir
          </span>
        </button>
      )}
    </article>
  );
}
