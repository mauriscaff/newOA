import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpDown, BarChart3, ChevronLeft, Cpu, HardDrive, Layers, Search, Server } from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HealthBadge } from "@/components/dashboard/HealthBadge";
import { HostsPanel } from "@/components/dashboard/HostsPanel";
import { StorageCard } from "@/components/dashboard/StorageCard";
import { PageState } from "@/components/feedback/PageState";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { normalizeStorageParamId, toTb } from "@/lib/adapters";
import { formatDecimalExact } from "@/lib/number";
import type { RawControllerPayload } from "@/lib/types";
import { useControllers } from "@/hooks/useControllers";
import { useLuns } from "@/hooks/useLuns";
import { useStorageDetail } from "@/hooks/useStorageDetail";
import { useHistoryStats, useStoragePerformanceSeries } from "@/hooks/usePerformance";
import { useStorageHosts } from "@/hooks/useStorageHosts";
import { useStorages } from "@/hooks/useStorages";

const PERIOD_OPTIONS = [
  { value: "6", label: "Ultimas 6h" },
  { value: "24", label: "Ultimas 24h" },
  { value: "168", label: "Ultimos 7 dias" },
  { value: "720", label: "Ultimos 30 dias" },
  { value: "2160", label: "Ultimos 90 dias" },
  { value: "4320", label: "Ultimos 180 dias" },
  { value: "all", label: "Desde o inicio da coleta" },
];

type LunSortKey = "name" | "poolName" | "capacityTb" | "alloccapacityTb" | "usagePercent";

const MODEL_SPECS: Array<{
  matcher: RegExp;
  specs: Array<{ label: string; value: string }>;
}> = [
  {
    matcher: /dorado\s*6000/i,
    specs: [
      { label: "Arquitetura", value: "Active-Active" },
      { label: "Midrange", value: "Classe enterprise" },
      { label: "Conectividade", value: "FC / iSCSI" },
      { label: "Cache", value: "Variavel por expansao" },
    ],
  },
  {
    matcher: /dorado\s*5000/i,
    specs: [
      { label: "Arquitetura", value: "Active-Active" },
      { label: "Perfil", value: "Misto virtualizacao" },
      { label: "Conectividade", value: "FC / iSCSI" },
      { label: "HA", value: "Dual controller" },
    ],
  },
  {
    matcher: /dorado\s*3000/i,
    specs: [
      { label: "Arquitetura", value: "Dual controller" },
      { label: "Perfil", value: "Midrange" },
      { label: "Conectividade", value: "FC / iSCSI" },
      { label: "Snapshot", value: "Suportado" },
    ],
  },
  {
    matcher: /oceanstor\s*5300/i,
    specs: [
      { label: "Arquitetura", value: "Hybrid" },
      { label: "Perfil", value: "Capacidade" },
      { label: "Conectividade", value: "FC / iSCSI" },
      { label: "Tiering", value: "Suportado" },
    ],
  },
];

type MetricChartDatum = {
  label: string;
  [key: string]: string | number | number[];
};

function MetricChart({
  title,
  data,
  dataKey,
  unit,
  color = "var(--primary)",
  formatValue,
}: {
  title: string;
  data: MetricChartDatum[];
  dataKey: "iops" | "latency" | "throughput" | "cpu";
  unit: string;
  color?: string;
  formatValue?: (value: number) => string;
}) {
  const minKey = `${dataKey}Min`;
  const maxKey = `${dataKey}Max`;
  const rangeKey = `${dataKey}Range`;

  // Recharts nao suporta area entre duas series diretamente; usamos um tuple
  // [min, max] na mesma propriedade e deixamos o Area preencher a faixa.
  const dataWithRange = data.map((point) => ({
    ...point,
    [rangeKey]: [Number(point[minKey] ?? point[dataKey]), Number(point[maxKey] ?? point[dataKey])],
  }));

  const strokeColor = `hsl(${color})`;
  const fmt = formatValue ?? ((value: number) => value.toLocaleString("pt-BR"));

  return (
    <div className="panel p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        <p className="text-[11px] text-muted-foreground">{unit}</p>
      </div>
      <div className="h-52 w-full">
        <ResponsiveContainer>
          <ComposedChart data={dataWithRange} margin={{ top: 8, right: 10, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} minTickGap={32} />
            <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} width={48} />
            <Tooltip
              contentStyle={{
                background: "hsl(var(--surface-2))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 8,
                fontSize: 12,
              }}
              labelStyle={{ color: "hsl(var(--foreground))" }}
              formatter={(value: unknown, name: string) => {
                if (name === rangeKey && Array.isArray(value)) {
                  return [`${fmt(value[0] as number)} - ${fmt(value[1] as number)}`, "min - max"];
                }
                if (typeof value === "number") {
                  return [fmt(value), "media"];
                }
                return [String(value), name];
              }}
            />
            <Area
              type="monotone"
              dataKey={rangeKey}
              stroke="none"
              fill={strokeColor}
              fillOpacity={0.18}
              isAnimationActive={false}
              activeDot={false}
            />
            <Line
              type="monotone"
              dataKey={dataKey}
              dot={false}
              stroke={strokeColor}
              strokeWidth={2}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function mapControllerFromHardware(controller: RawControllerPayload) {
  return {
    id: String(controller.id ?? "N/A"),
    name: String(controller.name ?? controller.id ?? "Controller"),
    model: String(controller.model ?? "N/A"),
    cpuUsage: Number(controller.cpu_usage ?? controller.cpu ?? 0),
    memoryUsage: Number(controller.memory_usage ?? controller.memory ?? 0),
    health: String(controller.health ?? "0"),
    status: String(controller.running_status ?? controller.status ?? "0"),
    temperature:
      controller.temperature !== undefined || controller.temp !== undefined
        ? Number(controller.temperature ?? controller.temp ?? 0)
        : undefined,
  };
}

function getModelSpecs(model: string) {
  const found = MODEL_SPECS.find((entry) => entry.matcher.test(model));
  if (found) {
    return found.specs;
  }

  return [
    { label: "Arquitetura", value: "Nao mapeada" },
    { label: "Perfil", value: "Generico" },
    { label: "Conectividade", value: "N/A" },
    { label: "Observacao", value: "Adicionar specs para este modelo" },
  ];
}

function parseBackendTimestamp(value: string | null | undefined) {
  if (!value) {
    return undefined;
  }

  const normalized = value.replace(" ", "T").replace(/(\.\d{3})\d+/, "$1");
  const parsed = new Date(normalized);

  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }

  return parsed;
}

function StoragesGridPage() {
  const storagesQuery = useStorages();

  if (storagesQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Storages</h1>
          <p className="text-sm text-muted-foreground">Visao detalhada de todos os sistemas monitorados.</p>
        </header>
        <PageState title="Carregando storages" description="Aguardando resposta da API..." loading />
      </div>
    );
  }

  if (storagesQuery.error) {
    const detail = storagesQuery.error instanceof Error ? storagesQuery.error.message : "Falha desconhecida";

    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Storages</h1>
          <p className="text-sm text-muted-foreground">Visao detalhada de todos os sistemas monitorados.</p>
        </header>
        <PageState title="Falha ao carregar storages" description={detail} />
      </div>
    );
  }

  const storages = storagesQuery.data ?? [];

  if (!storages.length) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Storages</h1>
          <p className="text-sm text-muted-foreground">Visao detalhada de todos os sistemas monitorados.</p>
        </header>
        <PageState title="Nenhum storage encontrado" description="Cadastre storages no backend para comecar." />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Storages</h1>
        <p className="text-sm text-muted-foreground">Clique em um storage para abrir a analise completa.</p>
      </header>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {storages.map((storage) => (
          <StorageCard key={storage.id} s={storage} />
        ))}
      </div>
    </div>
  );
}

function StorageDetailPage({ storageId }: { storageId: string }) {
  const [periodHours, setPeriodHours] = useState("24");
  const [lunSearch, setLunSearch] = useState("");
  const [sortKey, setSortKey] = useState<LunSortKey>("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [activeTab, setActiveTab] = useState("performance");
  const [hostFilterLunId, setHostFilterLunId] = useState<string | null>(null);

  const detailQuery = useStorageDetail(storageId);
  const storage = detailQuery.storage;
  const historyStatsQuery = useHistoryStats();
  const oldestCollectionDate = useMemo(
    () => parseBackendTimestamp(historyStatsQuery.data?.oldest_record),
    [historyStatsQuery.data?.oldest_record],
  );
  const allHours = useMemo(() => {
    if (!oldestCollectionDate) {
      return 24 * 365;
    }

    const elapsedMs = Date.now() - oldestCollectionDate.getTime();
    return Math.max(24, Math.ceil(elapsedMs / (1000 * 60 * 60)) + 1);
  }, [oldestCollectionDate]);
  const selectedHours = periodHours === "all" ? allHours : Number(periodHours);

  const performanceSeriesQuery = useStoragePerformanceSeries(
    storage?.category,
    storage?.name,
    selectedHours,
  );
  const lunsQuery = useLuns(storage?.category);
  const controllersQuery = useControllers(storage?.category, storage?.name);
  const hostsQuery = useStorageHosts(storage?.category, storage?.name);

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <PageState title="Carregando detalhe do storage" description="Buscando informacoes da API..." loading />
      </div>
    );
  }

  if (detailQuery.error) {
    const detail = detailQuery.error instanceof Error ? detailQuery.error.message : "Falha desconhecida";

    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <PageState title="Erro ao carregar storage" description={detail} />
      </div>
    );
  }

  if (!storage || detailQuery.notFound) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <PageState
          title="Storage nao encontrado"
          description="Verifique o ID informado ou volte para a lista de storages."
          action={
            <Link to="/storages" className="text-xs text-primary underline">
              Voltar para lista
            </Link>
          }
        />
      </div>
    );
  }

  const endpointStorage = lunsQuery.data?.storages?.find(
    (item) => item.name.toLowerCase() === storage.name.toLowerCase(),
  );

  const poolsForCapacity = endpointStorage
    ? endpointStorage.pools.map((pool) => {
      const sourcePool = storage.pools.find((item) => item.id === pool.id);
      const totalTb = toTb(pool.total);
      const usedTb = toTb(pool.used);
      const subscribedTotalTb = sourcePool?.subscribedTotalTb ?? 0;
      const subscribedUsedTb = sourcePool?.subscribedUsedTb ?? 0;
      return {
        id: pool.id,
        name: pool.name,
        totalTb,
        usedTb,
        usagePercentPhysical: totalTb > 0 ? (usedTb / totalTb) * 100 : 0,
        lunsCount: Number(pool.luns_count ?? 0),
        subscribedTotalTb,
        subscribedUsedTb,
        usagePercentSubscribed:
          subscribedTotalTb > 0 ? (subscribedUsedTb / subscribedTotalTb) * 100 : 0,
        subscriptionPercent: sourcePool?.subscriptionPercent ?? 0,
      };
      })
    : storage.pools.map((pool) => ({
        id: pool.id,
        name: pool.name,
        totalTb: pool.totalTb,
        usedTb: pool.usedTb,
        usagePercentPhysical: pool.usagePercent,
        lunsCount: pool.lunsCount,
        subscribedTotalTb: pool.subscribedTotalTb,
        subscribedUsedTb: pool.subscribedUsedTb,
        usagePercentSubscribed:
          pool.subscribedTotalTb > 0 ? (pool.subscribedUsedTb / pool.subscribedTotalTb) * 100 : 0,
        subscriptionPercent: pool.subscriptionPercent,
      }));

  const luns = endpointStorage
    ? endpointStorage.pools.flatMap((pool) =>
        (pool.luns ?? []).map((lun) => ({
          id: String(lun.id),
          name: String(lun.name),
          wwn: String(lun.wwn ?? "N/A"),
          poolName: pool.name,
          capacityTb: lun.capacity_tb ?? toTb(lun.capacity),
          alloccapacityTb: lun.alloccapacity_tb ?? toTb(lun.alloccapacity),
          usagePercent:
            (lun.capacity_tb ?? toTb(lun.capacity)) > 0
              ? ((lun.alloccapacity_tb ?? toTb(lun.alloccapacity)) /
                  (lun.capacity_tb ?? toTb(lun.capacity))) * 100
              : 0,
          statusName: String(lun.status_name ?? "Unknown"),
          hostIds: Array.isArray(lun.host_ids) ? lun.host_ids : [],
          hostNames: Array.isArray(lun.host_names) ? lun.host_names : [],
          hostCount: Number(lun.host_count ?? 0),
        })),
      )
    : storage.pools.flatMap((pool) =>
        pool.luns.map((lun) => ({
          id: lun.id,
          name: lun.name,
          wwn: lun.wwn,
          poolName: pool.name,
          capacityTb: lun.capacityTb,
          alloccapacityTb: lun.alloccapacityTb,
          usagePercent: lun.usagePercent,
          statusName: lun.statusName,
          hostIds: [] as string[],
          hostNames: [] as string[],
          hostCount: 0,
        })),
      );

  const lunsById = useMemo(() => {
    const map: Record<string, { id: string; name: string; capacityTb: number; poolName: string }> = {};
    for (const lun of luns) {
      map[lun.id] = {
        id: lun.id,
        name: lun.name,
        capacityTb: lun.capacityTb,
        poolName: lun.poolName,
      };
    }
    return map;
  }, [luns]);

  const openHostsForLun = useCallback((lunId: string) => {
    setHostFilterLunId(lunId);
    setActiveTab("hosts");
  }, []);

  const clearHostFilter = useCallback(() => setHostFilterLunId(null), []);

  const filteredLuns = luns
    .filter((lun) => {
      const q = lunSearch.trim().toLowerCase();
      if (!q) {
        return true;
      }

      return [lun.name, lun.id, lun.wwn, lun.poolName].some((field) => field.toLowerCase().includes(q));
    })
    .sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];

      if (typeof left === "number" && typeof right === "number") {
        return sortDirection === "asc" ? left - right : right - left;
      }

      return sortDirection === "asc"
        ? String(left).localeCompare(String(right), "pt-BR")
        : String(right).localeCompare(String(left), "pt-BR");
    });

  const controllersFromEndpoint = (controllersQuery.data?.controllers ?? []).map(mapControllerFromHardware);
  const controllers = controllersFromEndpoint.length ? controllersFromEndpoint : storage.controllers;
  const livreTb = Math.max(0, storage.capacityTB - storage.subscribedTotalTB);

  function onSort(column: LunSortKey) {
    if (sortKey === column) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }

    setSortKey(column);
    setSortDirection("asc");
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <header className="space-y-3">
        <Link to="/storages" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-3.5 w-3.5" />
          Voltar para storages
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{storage.name}</h1>
            <p className="text-sm text-muted-foreground">
              {storage.model} · S/N: {storage.esn} · {storage.categoryLabel} · {storage.ip}
            </p>
            {storage.alerts > 0 ? (
              <Link
                to={`/alarms?category=${encodeURIComponent(storage.category)}&storage=${encodeURIComponent(storage.name)}`}
                className="mt-1 inline-flex text-xs text-warning underline"
              >
                {storage.alerts} alerta{storage.alerts > 1 ? "s" : ""} ativo{storage.alerts > 1 ? "s" : ""} · abrir detalhes
              </Link>
            ) : null}
          </div>
          <HealthBadge status={storage.health} />
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid h-auto grid-cols-2 gap-2 bg-transparent p-0 sm:grid-cols-4">
          <TabsTrigger value="performance" className="panel data-[state=active]:border-primary data-[state=active]:bg-primary/10">
            Performance
          </TabsTrigger>
          <TabsTrigger value="capacity" className="panel data-[state=active]:border-primary data-[state=active]:bg-primary/10">
            Capacidade
          </TabsTrigger>
          <TabsTrigger value="hosts" className="panel data-[state=active]:border-primary data-[state=active]:bg-primary/10">
            Hosts
          </TabsTrigger>
          <TabsTrigger value="hardware" className="panel data-[state=active]:border-primary data-[state=active]:bg-primary/10">
            Hardware
          </TabsTrigger>
        </TabsList>

        <TabsContent value="performance" className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">Serie temporal de performance</p>
                <p className="text-xs text-muted-foreground">IOPS, latencia, throughput e CPU por periodo.</p>
              </div>
              <Select value={periodHours} onValueChange={setPeriodHours}>
                <SelectTrigger className="h-9 w-56 bg-surface-1 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERIOD_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {oldestCollectionDate ? (
              <p className="text-xs text-muted-foreground">
                Inicio da coleta: {oldestCollectionDate.toLocaleDateString("pt-BR")}{" "}
                {oldestCollectionDate.toLocaleTimeString("pt-BR")}
              </p>
            ) : null}
          </div>

          {performanceSeriesQuery.isLoading ? (
            <PageState title="Carregando performance" description="Buscando historico da API..." loading />
          ) : performanceSeriesQuery.error ? (
            <PageState
              title="Falha ao carregar performance"
              description={
                performanceSeriesQuery.error instanceof Error
                  ? performanceSeriesQuery.error.message
                  : "Erro desconhecido"
              }
            />
          ) : !performanceSeriesQuery.data?.length ? (
            <PageState
              title="Sem historico de performance"
              description="Nao ha dados para o periodo selecionado neste storage."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              <MetricChart title="IOPS" data={performanceSeriesQuery.data} dataKey="iops" unit="ops/s" color="var(--perf)" />
              <MetricChart
                title="Latencia"
                data={performanceSeriesQuery.data}
                dataKey="latency"
                unit="ms"
                color="var(--warning)"
              />
              <MetricChart
                title="Throughput"
                data={performanceSeriesQuery.data}
                dataKey="throughput"
                unit="MB/s"
                color="var(--primary)"
              />
              <MetricChart title="CPU" data={performanceSeriesQuery.data} dataKey="cpu" unit="%" color="var(--success)" />
            </div>
          )}
        </TabsContent>

        <TabsContent value="capacity" className="space-y-4">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Total fisico</p>
              <p className="mt-2 text-numeric text-2xl font-semibold">{formatDecimalExact(storage.capacityTB)} TB</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Subscrito total</p>
              <p className="mt-2 text-numeric text-2xl font-semibold">{formatDecimalExact(storage.subscribedTotalTB)} TB</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Livre</p>
              <p className="mt-2 text-numeric text-2xl font-semibold">{formatDecimalExact(livreTb)} TB</p>
              <p className="mt-1 text-xs text-muted-foreground">fisico - subscrito</p>
            </div>
          </div>

          <div className="panel p-4">
            <div className="mb-3 flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Pools</h3>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {poolsForCapacity.map((pool) => (
                <div key={pool.id} className="rounded-md border border-border bg-surface-2 p-3">
                  <p className="truncate text-sm font-medium text-foreground">{pool.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{pool.lunsCount} LUNs</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Uso/Total: {formatDecimalExact(pool.usedTb)} TB / {formatDecimalExact(pool.totalTb)} TB
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Usado (subscrito/fisico): {pool.subscriptionPercent.toFixed(2)}%
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Subscrito: {formatDecimalExact(pool.subscribedUsedTb)} TB / {formatDecimalExact(pool.subscribedTotalTb)} TB
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Consumo do subscrito: {pool.usagePercentSubscribed.toFixed(2)}%
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Livre: {formatDecimalExact(Math.max(0, pool.totalTb - pool.subscribedTotalTb))} TB
                  </p>
                  <div className="mt-2 h-2 overflow-hidden rounded bg-muted">
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${Math.max(0, Math.min(100, pool.subscriptionPercent))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">LUNs</h3>
                <p className="text-xs text-muted-foreground">Busca e ordenacao para analise rapida.</p>
              </div>
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={lunSearch}
                  onChange={(event) => setLunSearch(event.target.value)}
                  placeholder="Buscar por nome, ID, WWN ou pool"
                  className="h-8 bg-surface-1 pl-8 text-xs"
                />
              </div>
            </div>

            {lunsQuery.isLoading && !endpointStorage ? (
              <PageState className="min-h-24" title="Carregando LUNs" description="Buscando endpoint /api/luns..." loading />
            ) : filteredLuns.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <button type="button" className="inline-flex items-center gap-1" onClick={() => onSort("name")}>
                        LUN
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </TableHead>
                    <TableHead>
                      <button type="button" className="inline-flex items-center gap-1" onClick={() => onSort("poolName")}>
                        Pool
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </TableHead>
                    <TableHead className="text-right">
                      <button
                        type="button"
                        className="inline-flex items-center justify-end gap-1"
                        onClick={() => onSort("capacityTb")}
                      >
                        Cap. (TB)
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </TableHead>
                    <TableHead className="text-right">
                      <button
                        type="button"
                        className="inline-flex items-center justify-end gap-1"
                        onClick={() => onSort("alloccapacityTb")}
                      >
                        Aloc. (TB)
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </TableHead>
                    <TableHead className="text-right">
                      <button
                        type="button"
                        className="inline-flex items-center justify-end gap-1"
                        onClick={() => onSort("usagePercent")}
                      >
                        Uso
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </TableHead>
                    <TableHead>Hosts</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLuns.map((lun) => (
                    <TableRow key={`${lun.poolName}-${lun.id}`}>
                      <TableCell>
                        <div>
                          <p className="text-sm text-foreground">{lun.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{lun.id}</p>
                        </div>
                      </TableCell>
                      <TableCell>{lun.poolName}</TableCell>
                      <TableCell className="text-right text-numeric">{formatDecimalExact(lun.capacityTb)}</TableCell>
                      <TableCell className="text-right text-numeric">{formatDecimalExact(lun.alloccapacityTb)}</TableCell>
                      <TableCell className="text-right text-numeric">{lun.usagePercent.toFixed(2)}%</TableCell>
                      <TableCell>
                        {lun.hostCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => openHostsForLun(lun.id)}
                            title={lun.hostNames.length ? lun.hostNames.join(", ") : undefined}
                            className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] text-primary hover:bg-primary/20"
                          >
                            <Server className="h-3 w-3" />
                            {lun.hostCount} host{lun.hostCount === 1 ? "" : "s"}
                          </button>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-border bg-surface-1 text-xs">
                          {lun.statusName}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <PageState
                className="min-h-24"
                title="Nenhuma LUN encontrada"
                description="Ajuste o filtro ou valide dados do endpoint /api/luns para esta categoria."
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="hosts" className="space-y-4">
          <HostsPanel
            hosts={hostsQuery.data?.hosts ?? []}
            lunsById={lunsById}
            isLoading={hostsQuery.isLoading}
            error={
              hostsQuery.error instanceof Error
                ? hostsQuery.error.message
                : hostsQuery.data?.error ?? null
            }
            highlightLunId={hostFilterLunId ?? undefined}
            highlightLunName={hostFilterLunId ? lunsById[hostFilterLunId]?.name : undefined}
            onClearHighlight={clearHostFilter}
          />
        </TabsContent>

        <TabsContent value="hardware" className="space-y-4">
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
            {controllers.length ? (
              controllers.map((controller) => (
                <div key={`${controller.id}-${controller.name}`} className="panel p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">Controladora {controller.name}</p>
                      <p className="text-xs text-muted-foreground">ID {controller.id}</p>
                    </div>
                    <Badge variant="outline" className="border-border bg-surface-1 text-[11px]">
                      health {controller.health}
                    </Badge>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">CPU</span>
                      <span className="text-numeric text-foreground">{Number(controller.cpuUsage).toFixed(1)}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Memoria</span>
                      <span className="text-numeric text-foreground">{Number(controller.memoryUsage).toFixed(1)}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Temperatura</span>
                      <span className="text-numeric text-foreground">
                        {controller.temperature === undefined ? "N/A" : `${Number(controller.temperature).toFixed(0)} C`}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : controllersQuery.isLoading ? (
              <PageState className="xl:col-span-2" title="Carregando controladoras" description="Consultando endpoint de hardware..." loading />
            ) : (
              <PageState className="xl:col-span-2" title="Sem dados de controladoras" description="Endpoint de hardware nao retornou dados para este storage." />
            )}

            <div className="panel p-4">
              <div className="mb-3 flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Specs do modelo</h3>
              </div>
              <div className="space-y-2 text-xs">
                <p className="text-sm font-medium text-foreground">{storage.model}</p>
                {getModelSpecs(storage.model).map((spec) => (
                  <div key={spec.label} className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                    <span className="text-muted-foreground">{spec.label}</span>
                    <span className="text-right text-foreground">{spec.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="panel p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Cpu className="h-4 w-4" />
                CPU media
              </div>
              <p className="mt-2 text-numeric text-2xl font-semibold text-foreground">
                {controllers.length
                  ? (controllers.reduce((sum, controller) => sum + Number(controller.cpuUsage || 0), 0) / controllers.length).toFixed(1)
                  : "0.0"}
                %
              </p>
            </div>
            <div className="panel p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <BarChart3 className="h-4 w-4" />
                Memoria media
              </div>
              <p className="mt-2 text-numeric text-2xl font-semibold text-foreground">
                {controllers.length
                  ? (controllers.reduce((sum, controller) => sum + Number(controller.memoryUsage || 0), 0) / controllers.length).toFixed(1)
                  : "0.0"}
                %
              </p>
            </div>
            <div className="panel p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <HardDrive className="h-4 w-4" />
                Controladoras
              </div>
              <p className="mt-2 text-numeric text-2xl font-semibold text-foreground">{controllers.length}</p>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function StoragesPage() {
  const params = useParams();
  const storageId = normalizeStorageParamId(params.id);

  if (!storageId) {
    return <StoragesGridPage />;
  }

  return <StorageDetailPage storageId={storageId} />;
}
