import { Fragment, useEffect, useMemo, useState } from "react";
import { ChevronDown, Cpu, RefreshCw } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageState } from "@/components/feedback/PageState";
import { EnclosureViewer } from "@/components/hardware/EnclosureViewer";
import { HardwareDetailsPanel } from "@/components/hardware/HardwareDetailsPanel";
import { TopologyTree } from "@/components/hardware/TopologyTree";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useControllers, useHardwareHistory } from "@/hooks/useControllers";
import { useStorageTopology } from "@/hooks/useTopology";
import { buildTopologyTree, selectTreeNode } from "@/lib/topology-adapters";
import { cn } from "@/lib/utils";
import type { HardwareStorageOption, RawControllerPayload, TreeNode } from "@/lib/types";

interface DevicesPanelProps {
  storages: HardwareStorageOption[];
}

function storageKey(storage: HardwareStorageOption) {
  return `${storage.category}::${storage.storage}`.toLowerCase();
}

function hasTreeNode(nodes: TreeNode[], nodeId: string): boolean {
  for (const node of nodes) {
    if (node.id === nodeId) {
      return true;
    }
    if (Array.isArray(node.children) && hasTreeNode(node.children, nodeId)) {
      return true;
    }
  }
  return false;
}

// Nem toda selecao valida aparece na arvore — clicar num disco do grid gera
// "disk:<enc>:<id>" que nao existe como no na TopologyTree.
function isSelectableId(nodes: TreeNode[], nodeId: string): boolean {
  if (!nodeId) return false;
  if (hasTreeNode(nodes, nodeId)) return true;
  return nodeId.startsWith("disk:") || nodeId.startsWith("orphan-disk:");
}

export function DevicesPanel({ storages }: DevicesPanelProps) {
  const [selectedStorageKey, setSelectedStorageKey] = useState("");

  useEffect(() => {
    if (!storages.length) {
      setSelectedStorageKey("");
      return;
    }

    if (!selectedStorageKey || !storages.some((item) => storageKey(item) === selectedStorageKey)) {
      setSelectedStorageKey(storageKey(storages[0]));
    }
  }, [storages, selectedStorageKey]);

  const selectedStorage = useMemo(
    () => storages.find((item) => storageKey(item) === selectedStorageKey) ?? null,
    [storages, selectedStorageKey],
  );

  const topologyQuery = useStorageTopology(selectedStorage?.category, selectedStorage?.storage);
  const topology = topologyQuery.data;
  const topologyNodes = useMemo(() => (topology ? buildTopologyTree(topology) : []), [topology]);

  const controllersQuery = useControllers(selectedStorage?.category, selectedStorage?.storage);
  const historyQuery = useHardwareHistory(selectedStorage?.category, 24);

  const controllersById = useMemo(() => {
    const map: Record<string, RawControllerPayload> = {};
    const list = controllersQuery.data?.controllers ?? [];
    for (const c of list) {
      if (c?.id) map[String(c.id)] = c;
    }
    return map;
  }, [controllersQuery.data]);

  const [expandedControllerId, setExpandedControllerId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState("");

  useEffect(() => {
    if (!topologyNodes.length) {
      setSelectedNodeId("");
      return;
    }

    const defaultNodeId = topologyNodes[0].id;
    if (!selectedNodeId || !isSelectableId(topologyNodes, selectedNodeId)) {
      setSelectedNodeId(defaultNodeId);
    }
  }, [topologyNodes, selectedNodeId]);

  if (!storages.length) {
    return <PageState title="Sem dados para Devices" description="Nenhum storage foi retornado para montar a topologia fisica." />;
  }

  if (!selectedStorage) {
    return <PageState title="Storage invalido" description="Selecione um storage valido para consultar a topologia." />;
  }

  if (topologyQuery.isLoading) {
    return <PageState title="Carregando topologia" description="Consultando enclosures, discos, IOMs e modulos fisicos..." loading />;
  }

  if (topologyQuery.error || !topology) {
    const detail = topologyQuery.error instanceof Error ? topologyQuery.error.message : "Falha desconhecida";
    return (
      <div className="space-y-3">
        <PageState title="Erro ao carregar Devices" description={detail} />
        <Button type="button" variant="outline" onClick={() => topologyQuery.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  const detail = selectTreeNode(topology, selectedNodeId);

  const controllerRows = topology.enclosures.flatMap((enclosure) =>
    enclosure.children.controllers.map((controller) => ({
      id: controller.id,
      location: `${enclosure.name}.${controller.side || "?"}`,
      health: controller.health,
      running: controller.running,
      cpu: controller.cpu,
      memory: controller.memory,
      temp: controller.temperatureC,
    })),
  );

  return (
    <div className="space-y-3">
      <div className="panel flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex flex-wrap gap-2">
          {storages.map((storage) => {
            const key = storageKey(storage);
            const active = key === selectedStorageKey;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedStorageKey(key)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs",
                  active
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-surface-2 text-muted-foreground hover:text-foreground",
                )}
              >
                {storage.storage}
              </button>
            );
          })}
        </div>

        <Button type="button" variant="outline" className="h-8" onClick={() => topologyQuery.refetch()}>
          <RefreshCw className={cn("mr-2 h-3.5 w-3.5", topologyQuery.isFetching ? "animate-spin" : "")} />
          Recarregar hardware
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 2xl:grid-cols-[280px_minmax(0,1fr)_360px]">
        <div className="panel p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Equipamentos</p>
          <TopologyTree nodes={topologyNodes} selectedNodeId={selectedNodeId} onSelectNode={setSelectedNodeId} />
        </div>

        <EnclosureViewer topology={topology} selectedNodeId={selectedNodeId} onSelectNode={setSelectedNodeId} />

        <HardwareDetailsPanel detail={detail} topology={topology} />
      </div>

      <div className="panel p-3">
        <div className="mb-3 flex items-center gap-2">
          <Cpu className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Controladoras ({controllerRows.length})</h3>
        </div>

        {controllerRows.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Controller</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Health</TableHead>
                  <TableHead>Running</TableHead>
                  <TableHead className="text-right">CPU %</TableHead>
                  <TableHead className="text-right">Mem %</TableHead>
                  <TableHead className="text-right">Temp (C)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {controllerRows.map((row) => {
                  const expanded = expandedControllerId === row.id;
                  const rich = controllersById[row.id];
                  const historyKey = selectedStorage ? `${selectedStorage.storage}_${row.id}` : "";
                  const history = historyQuery.data?.[historyKey];
                  return (
                    <Fragment key={`${row.location}-${row.id}`}>
                      <TableRow
                        onClick={() => setExpandedControllerId(expanded ? null : row.id)}
                        className="cursor-pointer hover:bg-surface-2/50"
                      >
                        <TableCell className="font-mono text-xs text-primary">
                          <span className="inline-flex items-center gap-1">
                            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", expanded ? "rotate-180" : "")} />
                            {row.id}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{row.location}</TableCell>
                        <TableCell className={cn("text-xs", row.health.toLowerCase().includes("normal") ? "text-success" : "text-destructive")}>{row.health}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{row.running}</TableCell>
                        <TableCell className="text-right text-xs text-numeric text-muted-foreground">{row.cpu.toFixed(0)}</TableCell>
                        <TableCell className="text-right text-xs text-numeric text-muted-foreground">{row.memory.toFixed(0)}</TableCell>
                        <TableCell className="text-right text-xs text-numeric text-muted-foreground">{row.temp === null ? "N/A" : row.temp.toFixed(0)}</TableCell>
                      </TableRow>
                      {expanded ? (
                        <TableRow className="bg-surface-1/30 hover:bg-surface-1/30">
                          <TableCell colSpan={7} className="p-0">
                            <ControllerDetail
                              controllerId={row.id}
                              rich={rich}
                              loading={controllersQuery.isLoading}
                              history={history}
                            />
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <PageState className="min-h-20" title="Sem controladoras" description="Nao houve retorno de controladoras para o storage selecionado." />
        )}
      </div>
    </div>
  );
}

interface HistorySeries {
  timestamps: string[];
  cpu: number[];
  memory: number[];
}

interface ControllerDetailProps {
  controllerId: string;
  rich?: RawControllerPayload;
  loading: boolean;
  history?: HistorySeries;
}

function fmt(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function ControllerDetail({ controllerId, rich, loading, history }: ControllerDetailProps) {
  if (loading && !rich) {
    return (
      <div className="p-4 text-xs text-muted-foreground">Carregando detalhes da controladora {controllerId}…</div>
    );
  }

  if (!rich) {
    return (
      <div className="p-4 text-xs text-muted-foreground">
        Sem detalhes adicionais para a controladora <span className="font-mono text-primary">{controllerId}</span>. O
        endpoint <code>/api/hardware/controllers</code> nao retornou dados enriquecidos.
      </div>
    );
  }

  const chartData = (history?.timestamps ?? []).map((t, i) => ({
    t,
    cpu: history?.cpu?.[i] ?? 0,
    memory: history?.memory?.[i] ?? 0,
  }));

  const hwFields: Array<[string, unknown]> = [
    ["CPU", rich.cpu_info],
    ["Memoria total", rich.memory_total_gb ? `${rich.memory_total_gb} GB` : undefined],
    ["Modelo placa", rich.board_model ?? rich.model],
    ["Serial (SN)", rich.sn ?? rich.serial],
    ["BarCode", rich.barcode],
    ["Voltagem", rich.voltage],
    ["Dirty data", rich.dirty_data_rate],
    ["Papel", rich.role ?? (rich.is_master ? "Master" : "Slave")],
    ["Parent", rich.parent_id],
  ];

  const swFields: Array<[string, unknown]> = [
    ["Software", rich.software_version],
    ["BIOS", rich.bios_version],
    ["BMC", rich.bmc_version],
    ["Logic", rich.logic_version],
    ["PCB", rich.pcb_version],
    ["SES", rich.ses_version],
  ];

  return (
    <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-3">
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Hardware</p>
        <dl className="space-y-1 text-xs">
          {hwFields.map(([label, value]) => (
            <div key={label} className="flex items-start justify-between gap-3 border-b border-border/40 pb-1">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="max-w-[60%] break-words text-right text-foreground">{fmt(value)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Versoes de software</p>
        <dl className="space-y-1 font-mono text-xs">
          {swFields.map(([label, value]) => (
            <div key={label} className="flex items-start justify-between gap-3 border-b border-border/40 pb-1">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="max-w-[60%] break-all text-right text-foreground">{fmt(value)}</dd>
            </div>
          ))}
        </dl>
        {rich.is_master ? (
          <Badge variant="outline" className="mt-3 border-primary/40 bg-primary/10 text-[10px] text-primary">
            Controladora MASTER
          </Badge>
        ) : null}
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">CPU / Memoria (24h)</p>
        {chartData.length > 1 ? (
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.4} />
                <XAxis dataKey="t" tick={{ fontSize: 9 }} hide />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} width={24} />
                <Tooltip
                  contentStyle={{ fontSize: 10, background: "hsl(var(--surface-1))", border: "1px solid hsl(var(--border))" }}
                  labelStyle={{ fontSize: 10 }}
                />
                <Line type="monotone" dataKey="cpu" stroke="hsl(var(--primary))" strokeWidth={1.5} dot={false} name="CPU %" isAnimationActive={false} />
                <Line type="monotone" dataKey="memory" stroke="hsl(var(--warning))" strokeWidth={1.5} dot={false} name="Mem %" isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Sem historico disponivel para esta controladora ainda. O coletor leva alguns minutos para acumular pontos.
          </p>
        )}
      </div>
    </div>
  );
}
