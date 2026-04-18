import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Bell, CircleAlert, Info, Search, ShieldAlert } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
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
import { useAllAlarms } from "@/hooks/useAlarms";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { buildStorageId } from "@/lib/adapters";
import { api } from "@/lib/api";
import type { RawAlarmPayload } from "@/lib/types";
import { cn } from "@/lib/utils";

type AlarmTone = "critical" | "warning" | "info";

function toSafeText(value: string | number | null | undefined) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

function parseAlarmDate(raw: string | number | undefined) {
  if (raw === undefined || raw === null || raw === "") {
    return undefined;
  }

  if (typeof raw === "number" && Number.isFinite(raw)) {
    const millis = raw > 1_000_000_000_000 ? raw : raw * 1000;
    const dateFromEpoch = new Date(millis);
    if (!Number.isNaN(dateFromEpoch.getTime())) {
      return dateFromEpoch;
    }
  }

  const rawText = toSafeText(raw).trim();
  if (/^\d+$/.test(rawText)) {
    const parsedEpoch = Number(rawText);
    if (Number.isFinite(parsedEpoch)) {
      const millis = parsedEpoch > 1_000_000_000_000 ? parsedEpoch : parsedEpoch * 1000;
      const dateFromEpoch = new Date(millis);
      if (!Number.isNaN(dateFromEpoch.getTime())) {
        return dateFromEpoch;
      }
    }
  }

  const normalized = rawText.replace(" ", "T").replace(/(\.\d{3})\d+/, "$1");
  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    return undefined;
  }

  return date;
}

function severityTone(alarm: RawAlarmPayload): AlarmTone {
  const level = `${alarm.level_name ?? ""} ${alarm.level ?? ""}`.toLowerCase();

  if (
    level.includes("critical") ||
    level.includes("critico") ||
    level.includes("major") ||
    level.includes("grave") ||
    level.includes("fatal") ||
    level.includes("high") ||
    level.includes("4")
  ) {
    return "critical";
  }

  if (
    level.includes("warning") ||
    level.includes("minor") ||
    level.includes("medium") ||
    level.includes("medio") ||
    level.includes("2") ||
    level.includes("3")
  ) {
    return "warning";
  }

  return "info";
}

function severityLabel(alarm: RawAlarmPayload) {
  return String(alarm.level_name ?? alarm.level ?? "N/A");
}

function severityRank(tone: AlarmTone) {
  if (tone === "critical") {
    return 3;
  }
  if (tone === "warning") {
    return 2;
  }
  return 1;
}

function severityBadgeClass(tone: AlarmTone) {
  if (tone === "critical") {
    return "bg-destructive/15 text-destructive border-destructive/30";
  }
  if (tone === "warning") {
    return "bg-warning/15 text-warning border-warning/30";
  }
  return "bg-primary/15 text-primary border-primary/30";
}

function severityIcon(tone: AlarmTone) {
  if (tone === "critical") {
    return ShieldAlert;
  }
  if (tone === "warning") {
    return CircleAlert;
  }
  return Info;
}

function alarmKey(alarm: RawAlarmPayload) {
  return `${toSafeText(alarm.category)}::${toSafeText(alarm.storage)}::${toSafeText(alarm.sequence)}::${toSafeText(alarm.alarm_id)}::${toSafeText(alarm.start_time)}`;
}

export default function AlertsPage() {
  const { intervalMs } = useAutoRefresh();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedAlarmKey, setSelectedAlarmKey] = useState<string>("");

  const categoryFilter = searchParams.get("category") ?? "all";
  const storageFilter = searchParams.get("storage") ?? "all";
  const textFilter = searchParams.get("q") ?? "";

  const categoriesQuery = useQuery({
    queryKey: ["alarm-categories"],
    queryFn: async () => Object.keys(await api.getData()),
    refetchInterval: intervalMs,
    staleTime: 15_000,
  });

  const alarmsQuery = useAllAlarms(categoriesQuery.data);
  const alarms = alarmsQuery.data ?? [];

  const availableCategories = useMemo(() => {
    const set = new Set<string>();

    for (const category of categoriesQuery.data ?? []) {
      set.add(category);
    }

    for (const alarm of alarms) {
      set.add(toSafeText(alarm.category));
    }

    if (categoryFilter !== "all") {
      set.add(categoryFilter);
    }

    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [alarms, categoriesQuery.data, categoryFilter]);

  const storageOptions = useMemo(() => {
    const set = new Set<string>();

    for (const alarm of alarms) {
      if (categoryFilter === "all" || toSafeText(alarm.category) === categoryFilter) {
        set.add(toSafeText(alarm.storage));
      }
    }

    if (storageFilter !== "all") {
      set.add(storageFilter);
    }

    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [alarms, categoryFilter, storageFilter]);

  const filteredAlarms = useMemo(() => {
    const query = textFilter.trim().toLowerCase();

    return alarms
      .filter((alarm) =>
        categoryFilter === "all" ? true : toSafeText(alarm.category) === categoryFilter,
      )
      .filter((alarm) => (storageFilter === "all" ? true : toSafeText(alarm.storage) === storageFilter))
      .filter((alarm) => {
        if (!query) {
          return true;
        }

        const fields = [
          toSafeText(alarm.storage),
          toSafeText(alarm.category),
          alarm.alarm_id,
          alarm.alarm_name,
          alarm.level_name,
          alarm.location,
          alarm.description,
          alarm.suggestion,
          toSafeText(alarm.sequence),
          toSafeText(alarm.start_time),
        ];

        return fields.some((field) => String(field ?? "").toLowerCase().includes(query));
      })
      .map((alarm) => {
        const tone = severityTone(alarm);
        const date = parseAlarmDate(alarm.start_time);
        return {
          key: alarmKey(alarm),
          alarm,
          tone,
          date,
        };
      })
      .sort((left, right) => {
        const dateDelta = (right.date?.getTime() ?? 0) - (left.date?.getTime() ?? 0);
        if (dateDelta !== 0) {
          return dateDelta;
        }

        return severityRank(right.tone) - severityRank(left.tone);
      });
  }, [alarms, categoryFilter, storageFilter, textFilter]);

  const selected = useMemo(
    () => filteredAlarms.find((item) => item.key === selectedAlarmKey) ?? null,
    [filteredAlarms, selectedAlarmKey],
  );

  useEffect(() => {
    if (!filteredAlarms.length) {
      setSelectedAlarmKey("");
      return;
    }

    if (!selected) {
      setSelectedAlarmKey(filteredAlarms[0].key);
    }
  }, [filteredAlarms, selected]);

  function updateFilters(next: { category?: string; storage?: string; q?: string }) {
    const params = new URLSearchParams(searchParams);

    if (next.category !== undefined) {
      if (!next.category || next.category === "all") {
        params.delete("category");
      } else {
        params.set("category", next.category);
      }
      params.delete("storage");
    }

    if (next.storage !== undefined) {
      if (!next.storage || next.storage === "all") {
        params.delete("storage");
      } else {
        params.set("storage", next.storage);
      }
    }

    if (next.q !== undefined) {
      if (!next.q.trim()) {
        params.delete("q");
      } else {
        params.set("q", next.q);
      }
    }

    setSearchParams(params, { replace: true });
  }

  if (categoriesQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Alertas</h1>
          <p className="text-sm text-muted-foreground">Alarmes ativos com detalhe tecnico e sugestao de acao.</p>
        </header>
        <PageState title="Carregando categorias" description="Consultando /api/data..." loading />
      </div>
    );
  }

  if (categoriesQuery.error) {
    const detail = categoriesQuery.error instanceof Error ? categoriesQuery.error.message : "Falha desconhecida";

    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Alertas</h1>
          <p className="text-sm text-muted-foreground">Alarmes ativos com detalhe tecnico e sugestao de acao.</p>
        </header>
        <PageState title="Falha ao carregar categorias" description={detail} />
      </div>
    );
  }

  if (alarmsQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Alertas</h1>
          <p className="text-sm text-muted-foreground">Alarmes ativos com detalhe tecnico e sugestao de acao.</p>
        </header>
        <PageState title="Carregando alertas" description="Consultando /api/alarms..." loading />
      </div>
    );
  }

  if (alarmsQuery.error) {
    const detail = alarmsQuery.error instanceof Error ? alarmsQuery.error.message : "Falha desconhecida";

    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Alertas</h1>
          <p className="text-sm text-muted-foreground">Alarmes ativos com detalhe tecnico e sugestao de acao.</p>
        </header>
        <PageState title="Falha ao carregar alertas" description={detail} />
      </div>
    );
  }

  const criticalCount = alarms.filter((alarm) => severityTone(alarm) === "critical").length;
  const warningCount = alarms.filter((alarm) => severityTone(alarm) === "warning").length;
  const infoCount = alarms.filter((alarm) => severityTone(alarm) === "info").length;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Alertas</h1>
        <p className="text-sm text-muted-foreground">
          Clique em um alarme para ver descricao do erro, impacto e acao recomendada.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Total</p>
          <p className="mt-2 text-numeric text-2xl font-semibold text-foreground">{alarms.length}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Criticos</p>
          <p className="mt-2 text-numeric text-2xl font-semibold text-destructive">{criticalCount}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Warning</p>
          <p className="mt-2 text-numeric text-2xl font-semibold text-warning">{warningCount}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Informativo</p>
          <p className="mt-2 text-numeric text-2xl font-semibold text-primary">{infoCount}</p>
        </div>
      </section>

      <section className="panel p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Categoria</p>
            <Select value={categoryFilter} onValueChange={(value) => updateFilters({ category: value })}>
              <SelectTrigger className="bg-surface-1 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {availableCategories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Storage</p>
            <Select value={storageFilter} onValueChange={(value) => updateFilters({ storage: value })}>
              <SelectTrigger className="bg-surface-1 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {storageOptions.map((storage) => (
                  <SelectItem key={storage} value={storage}>
                    {storage}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Busca textual</p>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={textFilter}
                onChange={(event) => updateFilters({ q: event.target.value })}
                placeholder="Nome, descricao, sugestao, ID..."
                className="h-9 bg-surface-1 pl-8 text-xs"
              />
            </div>
          </div>
        </div>
      </section>

      {!filteredAlarms.length ? (
        <PageState
          title="Nenhum alerta para o filtro atual"
          description="Ajuste categoria/storage/busca para visualizar alarmes."
        />
      ) : (
        <section className="grid grid-cols-1 gap-3 xl:grid-cols-[1.25fr_1fr]">
          <div className="panel p-3">
            <div className="mb-2 flex items-center gap-2">
              <Bell className="h-4 w-4 text-warning" />
              <h2 className="text-sm font-semibold text-foreground">Lista de alertas</h2>
              <span className="text-xs text-muted-foreground">({filteredAlarms.length})</span>
            </div>

            <div className="max-h-[62vh] space-y-2 overflow-y-auto pr-1">
              {filteredAlarms.map((item) => {
                const active = item.key === selectedAlarmKey;
                const Icon = severityIcon(item.tone);

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedAlarmKey(item.key)}
                    className={cn(
                      "w-full rounded-md border border-border bg-surface-2 p-3 text-left transition-colors",
                      "hover:border-primary/40 hover:bg-surface-1",
                      active && "border-primary bg-primary/5",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{item.alarm.alarm_name}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.alarm.storage} · {item.alarm.category}
                        </p>
                      </div>
                      <Badge variant="outline" className={cn("shrink-0 text-[11px]", severityBadgeClass(item.tone))}>
                        <Icon className="mr-1 h-3.5 w-3.5" />
                        {severityLabel(item.alarm)}
                      </Badge>
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                      {item.alarm.description || "Sem descricao do backend."}
                    </p>

                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Inicio: {item.date ? item.date.toLocaleString("pt-BR") : item.alarm.start_time || "N/A"}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="panel p-4">
            {selected ? (
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-foreground">Detalhe do alerta</h2>
                    <Badge variant="outline" className={cn("text-[11px]", severityBadgeClass(selected.tone))}>
                      {severityLabel(selected.alarm)}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground">{selected.alarm.alarm_name}</p>
                </div>

                <div className="rounded-md border border-border bg-surface-2 p-3 text-xs">
                  <p className="text-muted-foreground">Storage</p>
                  <p className="mt-1 text-foreground">{selected.alarm.storage}</p>
                  <p className="mt-2 text-muted-foreground">Categoria</p>
                  <p className="mt-1 font-mono text-foreground">{toSafeText(selected.alarm.category)}</p>
                  <p className="mt-2 text-muted-foreground">Localizacao</p>
                  <p className="mt-1 text-foreground">{selected.alarm.location || "N/A"}</p>
                  <p className="mt-2 text-muted-foreground">Inicio</p>
                  <p className="mt-1 text-foreground">
                    {selected.date ? selected.date.toLocaleString("pt-BR") : selected.alarm.start_time || "N/A"}
                  </p>
                </div>

                <div className="rounded-md border border-border bg-surface-2 p-3">
                  <div className="mb-1 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-warning" />
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Descricao do erro</p>
                  </div>
                  <p className="text-sm text-foreground">
                    {selected.alarm.description || "Backend nao enviou descricao para este alerta."}
                  </p>
                </div>

                <div className="rounded-md border border-border bg-surface-2 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Acao recomendada</p>
                  <p className="mt-1 text-sm text-foreground">
                    {selected.alarm.suggestion || "Backend nao enviou sugestao para este alerta."}
                  </p>
                </div>

                <div className="rounded-md border border-border bg-surface-2 p-3 text-xs">
                  <p className="text-muted-foreground">Alarm ID</p>
                  <p className="mt-1 font-mono text-foreground">{toSafeText(selected.alarm.alarm_id)}</p>
                  <p className="mt-2 text-muted-foreground">Sequencia</p>
                  <p className="mt-1 font-mono text-foreground">{toSafeText(selected.alarm.sequence)}</p>
                </div>

                {toSafeText(selected.alarm.storage) && toSafeText(selected.alarm.category) ? (
                  <Link
                    to={`/storages/${encodeURIComponent(buildStorageId(toSafeText(selected.alarm.category), toSafeText(selected.alarm.storage)))}`}
                    className="inline-flex text-xs text-primary underline"
                  >
                    Abrir storage relacionado
                  </Link>
                ) : null}
              </div>
            ) : (
              <PageState
                className="min-h-44"
                title="Selecione um alerta"
                description="Clique em um item da lista para visualizar o detalhe."
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
