import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Cable, Cpu, Database, RefreshCw, Server } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DevicesPanel } from "@/components/hardware/DevicesPanel";
import { HardwareDocCard } from "@/components/hardware/HardwareDocCard";
import {
  HardwareInventoryTable,
  type HardwareInventorySortKey,
} from "@/components/hardware/HardwareInventoryTable";
import { HardwareKpiCard } from "@/components/hardware/HardwareKpiCard";
import { PageState } from "@/components/feedback/PageState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHardwareData } from "@/hooks/useHardware";
import { api } from "@/lib/api";
import type { HardwareInventoryItem, HardwareKind } from "@/lib/types";

const INVENTORY_KINDS: Array<{ key: HardwareKind; label: string; icon: LucideIcon }> = [
  { key: "enclosures", label: "Enclosures", icon: Server },
  { key: "controllers", label: "Controllers", icon: Cpu },
  { key: "disks", label: "Disks", icon: Database },
  { key: "iom", label: "Interface Modules", icon: Cable },
];

function toComparableValue(item: HardwareInventoryItem, sortKey: HardwareInventorySortKey) {
  if (sortKey === "temperatureC") {
    return item.temperatureC ?? -999;
  }

  return (item[sortKey] ?? "").toString().toLowerCase();
}

function EndpointHint({
  label,
  available,
  status,
  endpoint,
}: {
  label: string;
  available: boolean;
  status?: number;
  endpoint?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={available ? "border-success/30 bg-success/10 text-success" : "border-warning/30 bg-warning/10 text-warning"}
    >
      {label}: {available ? "ativo" : `indisponivel (${status ?? "N/A"})`} {endpoint ? `· ${endpoint}` : ""}
    </Badge>
  );
}

export default function HardwarePage() {
  const queryClient = useQueryClient();
  const hardwareQuery = useHardwareData();

  const [activeInventoryKind, setActiveInventoryKind] = useState<HardwareKind>("enclosures");
  const [selectedStorage, setSelectedStorage] = useState("all");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<HardwareInventorySortKey>("storage");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [selectedInventoryId, setSelectedInventoryId] = useState("");
  const [reloading, setReloading] = useState(false);

  const data = hardwareQuery.data;
  const inventory = data?.inventory ?? [];
  const storages = data?.storages ?? [];
  const docs = data?.docs ?? [];
  const kpis = data?.kpis ?? [];

  const inventoryFiltered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return inventory
      .filter((item) => item.kind === activeInventoryKind)
      .filter((item) => (selectedStorage === "all" ? true : item.storage.toLowerCase() === selectedStorage.toLowerCase()))
      .filter((item) => {
        if (!query) {
          return true;
        }

        const fields = [
          item.storage,
          item.category,
          item.name,
          item.type,
          item.healthLabel,
          item.runningLabel,
          item.model,
          item.serial,
          item.location,
        ];

        return fields.some((field) => (field ?? "").toString().toLowerCase().includes(query));
      })
      .sort((left, right) => {
        const leftValue = toComparableValue(left, sortKey);
        const rightValue = toComparableValue(right, sortKey);

        if (typeof leftValue === "number" && typeof rightValue === "number") {
          return sortDirection === "asc" ? leftValue - rightValue : rightValue - leftValue;
        }

        return sortDirection === "asc"
          ? String(leftValue).localeCompare(String(rightValue), "pt-BR")
          : String(rightValue).localeCompare(String(leftValue), "pt-BR");
      });
  }, [inventory, activeInventoryKind, selectedStorage, search, sortKey, sortDirection]);

  useEffect(() => {
    if (!inventoryFiltered.length) {
      setSelectedInventoryId("");
      return;
    }

    const exists = inventoryFiltered.some((item) => item.id === selectedInventoryId);
    if (!exists) {
      setSelectedInventoryId(inventoryFiltered[0].id);
    }
  }, [inventoryFiltered, selectedInventoryId]);

  function handleSort(nextKey: HardwareInventorySortKey) {
    if (sortKey === nextKey) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }

    setSortKey(nextKey);
    setSortDirection("asc");
  }

  async function handleReloadHardware() {
    setReloading(true);

    try {
      await Promise.allSettled([api.collectNow()]);
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ["hardware-data"] }),
        queryClient.invalidateQueries({ queryKey: ["topology"] }),
      ]);
    } finally {
      setReloading(false);
    }
  }

  if (hardwareQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1700px] space-y-6 p-4 md:p-6">
        <PageState title="Carregando hardware" description="Consultando endpoints e consolidando o inventario fisico..." loading />
      </div>
    );
  }

  if (hardwareQuery.error) {
    const detail = hardwareQuery.error instanceof Error ? hardwareQuery.error.message : "Falha desconhecida";
    return (
      <div className="mx-auto w-full max-w-[1700px] space-y-6 p-4 md:p-6">
        <PageState title="Erro ao carregar hardware" description={detail} />
      </div>
    );
  }

  const selectedStorageCount = selectedStorage === "all"
    ? storages.length
    : storages.filter((storage) => storage.storage.toLowerCase() === selectedStorage.toLowerCase()).length;

  return (
    <div className="mx-auto w-full max-w-[1700px] space-y-6 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Hardware</h1>
          <p className="text-sm text-muted-foreground">
            Inventario e topologia fisica reais por storage, com fallback resiliente para endpoints indisponiveis.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <EndpointHint
              label="Enclosures"
              available={data?.endpointAvailability.enclosures.available ?? false}
              status={data?.endpointAvailability.enclosures.status}
              endpoint={data?.endpointAvailability.enclosures.endpoint}
            />
            <EndpointHint
              label="Disks"
              available={data?.endpointAvailability.disks.available ?? false}
              status={data?.endpointAvailability.disks.status}
              endpoint={data?.endpointAvailability.disks.endpoint}
            />
            <EndpointHint
              label="IOM"
              available={data?.endpointAvailability.iom.available ?? false}
              status={data?.endpointAvailability.iom.status}
              endpoint={data?.endpointAvailability.iom.endpoint}
            />
            <EndpointHint
              label="Controllers"
              available={data?.endpointAvailability.controllers.available ?? false}
              status={data?.endpointAvailability.controllers.status}
              endpoint={data?.endpointAvailability.controllers.endpoint}
            />
            <EndpointHint
              label="Topology"
              available={data?.endpointAvailability.topology.available ?? false}
              status={data?.endpointAvailability.topology.status}
              endpoint={data?.endpointAvailability.topology.endpoint}
            />
            <EndpointHint
              label="Docs"
              available={data?.endpointAvailability.docs.available ?? false}
              status={data?.endpointAvailability.docs.status}
              endpoint={data?.endpointAvailability.docs.endpoint}
            />
          </div>
        </div>

        <Button onClick={handleReloadHardware} className="h-9" disabled={reloading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${reloading ? "animate-spin" : ""}`} />
          Recarregar Hardware
        </Button>
      </header>

      <Tabs defaultValue="inventory" className="space-y-4">
        <TabsList className="grid h-auto grid-cols-3 gap-2 bg-transparent p-0">
          <TabsTrigger value="inventory" className="panel data-[state=active]:border-primary data-[state=active]:bg-primary/10">
            Inventario
          </TabsTrigger>
          <TabsTrigger value="devices" className="panel data-[state=active]:border-primary data-[state=active]:bg-primary/10">
            Devices
          </TabsTrigger>
          <TabsTrigger value="docs" className="panel data-[state=active]:border-primary data-[state=active]:bg-primary/10">
            DOCS
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory" className="space-y-4">
          <div className="panel p-4">
            <div className="mb-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedStorage("all")}
                className={`rounded-full border px-3 py-1 text-xs ${selectedStorage === "all" ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}
              >
                Todas
              </button>
              {storages.map((storage) => (
                <button
                  key={`${storage.category}-${storage.storage}`}
                  type="button"
                  onClick={() => setSelectedStorage(storage.storage)}
                  className={`rounded-full border px-3 py-1 text-xs ${selectedStorage.toLowerCase() === storage.storage.toLowerCase() ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}
                >
                  {storage.storage}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {kpis.map((kpi) => (
                <button key={kpi.kind} type="button" onClick={() => setActiveInventoryKind(kpi.kind)} className="text-left">
                  <HardwareKpiCard kpi={kpi} highlighted={kpi.kind === activeInventoryKind} />
                </button>
              ))}
            </div>
          </div>

          <div className="panel p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <Tabs value={activeInventoryKind} onValueChange={(value) => setActiveInventoryKind(value as HardwareKind)}>
                <TabsList className="h-auto gap-1 bg-transparent p-0">
                  {INVENTORY_KINDS.map((kind) => (
                    <TabsTrigger
                      key={kind.key}
                      value={kind.key}
                      className="rounded-md border border-border bg-surface-2 px-3 py-1 text-xs data-[state=active]:border-primary data-[state=active]:bg-primary/10"
                    >
                      <kind.icon className="mr-1 h-3.5 w-3.5" />
                      {kind.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por nome, serial, modelo..."
                className="h-8 w-full max-w-xs bg-surface-1 text-xs"
              />
            </div>

            <p className="mb-2 text-xs text-muted-foreground">
              Storage selecionada: {selectedStorage === "all" ? "Todas" : selectedStorage} | Storages no filtro: {selectedStorageCount} | Registros: {inventoryFiltered.length}
            </p>

            {inventoryFiltered.length ? (
              <HardwareInventoryTable
                items={inventoryFiltered}
                selectedId={selectedInventoryId}
                onSelect={(item) => setSelectedInventoryId(item.id)}
                sortKey={sortKey}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
            ) : (
              <PageState
                className="min-h-28"
                title="Sem registros para o filtro atual"
                description="Ajuste storage, tipo ou busca para visualizar itens."
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="devices" className="space-y-4">
          <DevicesPanel storages={storages} />
        </TabsContent>

        <TabsContent value="docs" className="space-y-4">
          {!docs.length ? (
            <PageState
              title="Nenhum documento disponivel"
              description="Nao foi possivel carregar docs do backend nem fallback local."
            />
          ) : (
            <>
              {!(data?.endpointAvailability.docs.available ?? false) ? (
                <div className="panel flex items-start gap-2 p-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-warning" />
                  <p className="text-xs text-muted-foreground">
                    Endpoint dedicado de docs nao disponivel no backend. Exibindo documentos locais da pasta `public/docs` e fallback de exportacao.
                  </p>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {docs.map((doc) => (
                  <HardwareDocCard key={doc.id} doc={doc} />
                ))}
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>

      <footer className="text-[11px] text-muted-foreground">
        Atualizado: {data?.refreshedAt ? new Date(data.refreshedAt).toLocaleString("pt-BR") : "N/A"}
      </footer>
    </div>
  );
}
