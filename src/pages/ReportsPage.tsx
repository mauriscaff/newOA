import { useMemo, useState } from "react";
import { AlertTriangle, Download, FileText } from "lucide-react";
import { PageState } from "@/components/feedback/PageState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useReports } from "@/hooks/useReports";

function normalizeReportsData(raw: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(raw)) {
    return raw as Array<Record<string, unknown>>;
  }

  if (raw && typeof raw === "object" && "reports" in raw) {
    const reports = (raw as { reports?: unknown }).reports;
    return Array.isArray(reports) ? (reports as Array<Record<string, unknown>>) : [];
  }

  return [];
}

export default function ReportsPage() {
  const [category, setCategory] = useState("virtualizacao");
  const [days, setDays] = useState("30");

  const reportsQuery = useReports();

  const normalizedReports = useMemo(
    () => normalizeReportsData(reportsQuery.data?.reportsEndpoint.data),
    [reportsQuery.data?.reportsEndpoint.data],
  );

  if (reportsQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Relatorios</h1>
          <p className="text-sm text-muted-foreground">Exportacao e visao de historico da API.</p>
        </header>
        <PageState title="Carregando relatorios" description="Consultando endpoints de relatorio..." loading />
      </div>
    );
  }

  if (reportsQuery.error) {
    const detail = reportsQuery.error instanceof Error ? reportsQuery.error.message : "Falha desconhecida";

    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Relatorios</h1>
          <p className="text-sm text-muted-foreground">Exportacao e visao de historico da API.</p>
        </header>
        <PageState title="Falha ao carregar relatorios" description={detail} />
      </div>
    );
  }

  const reportsEndpoint = reportsQuery.data?.reportsEndpoint;
  const stats = reportsQuery.data?.stats;
  const exportBaseUrl = reportsQuery.data?.exportBaseUrl ?? "";

  const exportJsonUrl = `${exportBaseUrl}/api/export/json?category=${encodeURIComponent(category)}&days=${days}`;
  const exportCsvUrl = `${exportBaseUrl}/api/export/csv?category=${encodeURIComponent(category)}&days=${days}`;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Relatorios</h1>
        <p className="text-sm text-muted-foreground">Frontend pronto para endpoint dedicado de relatorios, com fallback resiliente.</p>
      </header>

      <section className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="panel p-4">
          <div className="mb-2 flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">Endpoint esperado</p>
          </div>
          {reportsEndpoint?.available ? (
            <>
              <Badge className="bg-success/15 text-success" variant="outline">
                /api/reports disponivel
              </Badge>
              <p className="mt-2 text-xs text-muted-foreground">{normalizedReports.length} relatorio(s) retornado(s).</p>
            </>
          ) : (
            <>
              <Badge className="bg-warning/15 text-warning" variant="outline">
                /api/reports nao disponivel
              </Badge>
              <p className="mt-2 text-xs text-muted-foreground">
                Backend retornou {reportsEndpoint?.status ?? "N/A"}. A UI segue funcional usando exportacoes existentes.
              </p>
            </>
          )}
        </div>

        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Registros historicos</p>
          <p className="mt-2 text-numeric text-2xl font-semibold text-foreground">{stats?.total_records ?? 0}</p>
          <p className="mt-1 text-xs text-muted-foreground">Snapshots armazenados no banco local.</p>
        </div>

        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Ultima coleta</p>
          <p className="mt-2 text-sm text-foreground">{stats?.newest_record ?? "Sem historico"}</p>
          <p className="mt-1 text-xs text-muted-foreground">Informacao vinda de `/api/history/stats`.</p>
        </div>
      </section>

      <section className="panel p-4">
        <div className="mb-3 flex items-center gap-2">
          <Download className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Exportacao pronta para uso</h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Categoria</p>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="bg-surface-1 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="virtualizacao">virtualizacao</SelectItem>
                <SelectItem value="banco_dados">banco_dados</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Periodo (dias)</p>
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger className="bg-surface-1 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 dias</SelectItem>
                <SelectItem value="30">30 dias</SelectItem>
                <SelectItem value="90">90 dias</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end gap-2">
            <Button asChild className="h-9 flex-1">
              <a href={exportJsonUrl} target="_blank" rel="noreferrer">
                Exportar JSON
              </a>
            </Button>
            <Button asChild variant="secondary" className="h-9 flex-1">
              <a href={exportCsvUrl} target="_blank" rel="noreferrer">
                Exportar CSV
              </a>
            </Button>
          </div>
        </div>
      </section>

      <section className="panel p-4">
        <div className="mb-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning" />
          <h2 className="text-sm font-semibold text-foreground">Fallback para endpoint ausente</h2>
        </div>

        {!reportsEndpoint?.available ? (
          <p className="text-xs text-muted-foreground">
            A tela esta pronta para consumir `/api/reports`. Enquanto o backend nao expor esse endpoint, o frontend exibe estado amigavel e permite exportacao por `/api/export/*`.
          </p>
        ) : normalizedReports.length ? (
          <div className="space-y-2">
            {normalizedReports.slice(0, 8).map((report, index) => (
              <div key={`report-${index}`} className="rounded-md border border-border bg-surface-1 px-3 py-2 text-xs text-foreground">
                {JSON.stringify(report)}
              </div>
            ))}
          </div>
        ) : (
          <PageState className="min-h-20" title="Endpoint disponivel sem registros" description="/api/reports respondeu, mas nao retornou itens." />
        )}
      </section>
    </div>
  );
}
