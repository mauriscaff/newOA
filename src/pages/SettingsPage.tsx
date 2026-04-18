import { Settings2, Server, Wifi } from "lucide-react";
import { PageState } from "@/components/feedback/PageState";
import { Badge } from "@/components/ui/badge";
import { useConfig } from "@/hooks/useConfig";
import { useHealth } from "@/hooks/useHealth";

export default function SettingsPage() {
  const configQuery = useConfig();
  const healthQuery = useHealth();

  if (configQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Configuracoes</h1>
          <p className="text-sm text-muted-foreground">Parametros de integracao e diagnostico da API.</p>
        </header>
        <PageState title="Carregando configuracoes" description="Consultando API..." loading />
      </div>
    );
  }

  if (configQuery.error) {
    const detail = configQuery.error instanceof Error ? configQuery.error.message : "Falha desconhecida";

    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Configuracoes</h1>
          <p className="text-sm text-muted-foreground">Parametros de integracao e diagnostico da API.</p>
        </header>
        <PageState title="Falha ao carregar configuracoes" description={detail} />
      </div>
    );
  }

  const configEndpoint = configQuery.data?.configEndpoint;
  const categories = configQuery.data?.categories ?? [];
  const apiBaseUrl = configQuery.data?.apiBaseUrl ?? "http://localhost:5000";

  const apiOnline = healthQuery.data?.status === "online";

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Configuracoes</h1>
        <p className="text-sm text-muted-foreground">Tela preparada para endpoint de configuracao com fallback sem quebra.</p>
      </header>

      <section className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="panel p-4">
          <div className="mb-2 flex items-center gap-2">
            <Server className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">API Base URL</p>
          </div>
          <p className="font-mono text-xs text-foreground">{apiBaseUrl}</p>
        </div>

        <div className="panel p-4">
          <div className="mb-2 flex items-center gap-2">
            <Wifi className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">Status da API</p>
          </div>
          <Badge variant="outline" className={apiOnline ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}>
            {apiOnline ? "Online" : "Offline"}
          </Badge>
          <p className="mt-2 text-xs text-muted-foreground">Fonte: health check global da Topbar.</p>
        </div>

        <div className="panel p-4">
          <div className="mb-2 flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">Endpoint esperado</p>
          </div>
          {configEndpoint?.available ? (
            <Badge variant="outline" className="bg-success/15 text-success">
              /api/config disponivel
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-warning/15 text-warning">
              /api/config nao disponivel ({configEndpoint?.status ?? "N/A"})
            </Badge>
          )}
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="mb-2 text-sm font-semibold text-foreground">Categorias detectadas via /api/data</h2>
        {categories.length ? (
          <div className="space-y-2">
            {categories.map((category) => (
              <div key={category.category} className="flex items-center justify-between rounded-md border border-border bg-surface-1 px-3 py-2 text-xs">
                <span className="font-mono text-foreground">{category.category}</span>
                <span className="text-muted-foreground">{category.storagesCount} storages</span>
              </div>
            ))}
          </div>
        ) : (
          <PageState className="min-h-20" title="Sem categorias" description="Nao foi possivel identificar categorias no backend." />
        )}
      </section>

      <section className="panel p-4">
        <h2 className="mb-2 text-sm font-semibold text-foreground">Payload de /api/config (quando existir)</h2>
        {configEndpoint?.available ? (
          <pre className="max-h-96 overflow-auto rounded-md border border-border bg-surface-1 p-3 text-[11px] text-muted-foreground">
            {JSON.stringify(configEndpoint.data, null, 2)}
          </pre>
        ) : (
          <p className="text-xs text-muted-foreground">
            O backend atual nao expoe `/api/config`. A tela mostra fallback e permanece operacional sem quebrar navegação.
          </p>
        )}
      </section>
    </div>
  );
}
