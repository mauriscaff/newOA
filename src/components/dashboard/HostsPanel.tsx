import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Network, Search, Server, X } from "lucide-react";
import { PageState } from "@/components/feedback/PageState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { formatDecimalExact } from "@/lib/number";
import { cn } from "@/lib/utils";
import type { HostConnectivity, RawStorageHostPayload } from "@/lib/types";

interface LunBrief {
  id: string;
  name: string;
  capacityTb: number;
  poolName: string;
}

interface HostsPanelProps {
  hosts: RawStorageHostPayload[];
  lunsById: Record<string, LunBrief>;
  isLoading: boolean;
  error?: string | null;
  highlightLunId?: string;
  highlightLunName?: string;
  onClearHighlight?: () => void;
}

const CONNECTIVITY_LABEL: Record<HostConnectivity, string> = {
  fc: "FC",
  iscsi: "iSCSI",
  mixed: "FC + iSCSI",
  none: "Sem initiator",
};

const CONNECTIVITY_CLASS: Record<HostConnectivity, string> = {
  fc: "border-primary/40 bg-primary/10 text-primary",
  iscsi: "border-warning/40 bg-warning/10 text-warning",
  mixed: "border-success/40 bg-success/10 text-success",
  none: "border-border bg-surface-1 text-muted-foreground",
};

function osIconColor(os: string): string {
  const lower = os.toLowerCase();
  if (lower.includes("linux")) return "text-warning";
  if (lower.includes("windows")) return "text-primary";
  if (lower.includes("vmware") || lower.includes("esx")) return "text-success";
  if (lower.includes("aix") || lower.includes("solaris")) return "text-success";
  return "text-muted-foreground";
}

function isOnline(status: string): boolean {
  const lower = status.toLowerCase();
  return lower.includes("online") || lower.includes("normal") || lower.includes("running");
}

export function HostsPanel({
  hosts,
  lunsById,
  isLoading,
  error,
  highlightLunId,
  highlightLunName,
  onClearHighlight,
}: HostsPanelProps) {
  const [search, setSearch] = useState("");
  const firstHighlightRef = useRef<HTMLDivElement | null>(null);

  const filteredHosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return hosts;
    return hosts.filter((host) => {
      if (host.name.toLowerCase().includes(q)) return true;
      if (host.os_type.toLowerCase().includes(q)) return true;
      if (host.fc_initiators.some((wwn) => wwn.toLowerCase().includes(q))) return true;
      if (host.iscsi_initiators.some((iqn) => iqn.toLowerCase().includes(q))) return true;
      if (
        host.lun_ids.some((lunId) => {
          const lun = lunsById[lunId];
          return lun?.name.toLowerCase().includes(q);
        })
      ) {
        return true;
      }
      return false;
    });
  }, [hosts, lunsById, search]);

  useEffect(() => {
    if (highlightLunId && firstHighlightRef.current) {
      firstHighlightRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [highlightLunId, filteredHosts]);

  if (isLoading) {
    return <PageState title="Carregando hosts" description="Consultando mappingview / host / initiators..." loading />;
  }

  if (error) {
    return <PageState title="Mapping nao disponivel" description={error} />;
  }

  if (!hosts.length) {
    return (
      <PageState
        title="Nenhum host mapeado"
        description="O storage nao retornou hosts ou mappingviews. Verifique permissoes da API."
      />
    );
  }

  let highlightAssigned = false;

  return (
    <div className="space-y-3">
      <div className="panel flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar host, OS, WWPN, IQN ou LUN"
            className="h-8 bg-surface-1 pl-8 text-xs"
          />
        </div>
        {highlightLunId ? (
          <div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-2 py-1 text-xs text-primary">
            <span>
              Filtrando hosts que consomem: <strong>{highlightLunName ?? highlightLunId}</strong>
            </span>
            {onClearHighlight ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-1 text-primary hover:text-primary"
                onClick={onClearHighlight}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filteredHosts.map((host) => {
          const highlighted = highlightLunId ? host.lun_ids.includes(highlightLunId) : false;
          const assignRef = highlighted && !highlightAssigned;
          if (assignRef) highlightAssigned = true;

          const online = isOnline(host.running_status);

          return (
            <div
              key={host.id}
              ref={assignRef ? firstHighlightRef : undefined}
              className={cn(
                "panel space-y-3 p-3 transition-shadow",
                highlighted ? "ring-2 ring-primary" : "",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Server className={cn("mt-0.5 h-5 w-5", osIconColor(host.os_type))} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{host.name || host.id}</p>
                    <p className="text-[11px] text-muted-foreground">{host.os_type}</p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[11px]",
                    online ? "border-success/40 bg-success/10 text-success" : "border-destructive/40 bg-destructive/10 text-destructive",
                  )}
                >
                  {host.running_status}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className={cn("text-[11px]", CONNECTIVITY_CLASS[host.connectivity])}>
                  <Network className="mr-1 h-3 w-3" />
                  {CONNECTIVITY_LABEL[host.connectivity]}
                </Badge>
                <Badge variant="outline" className="border-border bg-surface-1 text-[11px]">
                  {host.lun_count} LUN{host.lun_count === 1 ? "" : "s"}
                </Badge>
              </div>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="group flex w-full items-center justify-between rounded-md border border-border bg-surface-1 px-2 py-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <span>Ver initiators e LUNs</span>
                    <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-3 pt-3">
                  {host.fc_initiators.length ? (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        WWPNs ({host.fc_initiators.length})
                      </p>
                      <ul className="space-y-0.5 font-mono text-[10px] text-muted-foreground">
                        {host.fc_initiators.map((wwn) => (
                          <li key={wwn} className="break-all">
                            {wwn}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {host.iscsi_initiators.length ? (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        IQNs ({host.iscsi_initiators.length})
                      </p>
                      <ul className="space-y-0.5 font-mono text-[10px] text-muted-foreground">
                        {host.iscsi_initiators.map((iqn) => (
                          <li key={iqn} className="break-all">
                            {iqn}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      LUNs consumidas ({host.lun_ids.length})
                    </p>
                    {host.lun_ids.length ? (
                      <ul className="space-y-0.5 text-[11px]">
                        {host.lun_ids.map((lunId) => {
                          const lun = lunsById[lunId];
                          const matches = lunId === highlightLunId;
                          return (
                            <li
                              key={lunId}
                              className={cn(
                                "flex items-center justify-between gap-2 rounded px-1 py-0.5",
                                matches ? "bg-primary/15 text-primary" : "text-muted-foreground",
                              )}
                            >
                              <span className="truncate">
                                {lun?.name ?? `LUN ${lunId}`}
                                {lun ? (
                                  <span className="ml-1 text-[10px] text-muted-foreground">· {lun.poolName}</span>
                                ) : null}
                              </span>
                              {lun ? (
                                <span className="text-numeric text-[11px]">{formatDecimalExact(lun.capacityTb)} TB</span>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">Sem LUNs mapeadas.</p>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          );
        })}
      </div>

      {!filteredHosts.length ? (
        <PageState title="Nenhum host no filtro" description="Ajuste o termo de busca." />
      ) : null}
    </div>
  );
}
