import { Bell, Database, HardDrive, Layers } from "lucide-react";
import { Link } from "react-router-dom";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { StorageCard } from "@/components/dashboard/StorageCard";
import { PageState } from "@/components/feedback/PageState";
import { useStorages, useStoragesByCategory } from "@/hooks/useStorages";
import { formatDecimalExact } from "@/lib/number";

export default function Index() {
  const storagesQuery = useStorages();
  const storages = storagesQuery.data ?? [];
  const grouped = useStoragesByCategory(storagesQuery.data);

  if (storagesQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Overview</h1>
          <p className="text-sm text-muted-foreground">Visao geral dos storages monitorados.</p>
        </header>
        <PageState title="Carregando dados" description="Buscando informacoes atuais da API OceanStor..." loading />
      </div>
    );
  }

  if (storagesQuery.error) {
    const detail = storagesQuery.error instanceof Error ? storagesQuery.error.message : "Falha desconhecida";

    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Overview</h1>
          <p className="text-sm text-muted-foreground">Visao geral dos storages monitorados.</p>
        </header>
        <PageState
          title="Nao foi possivel carregar a visao geral"
          description={`A API retornou erro: ${detail}`}
        />
      </div>
    );
  }

  if (!storages.length) {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Overview</h1>
          <p className="text-sm text-muted-foreground">Visao geral dos storages monitorados.</p>
        </header>
        <PageState
          title="Nenhum storage encontrado"
          description="A API respondeu sem sistemas. Confira o cadastro no backend e tente novamente."
        />
      </div>
    );
  }

  const totalCap = storages.reduce((acc, storage) => acc + storage.capacityTB, 0);
  const totalSubTotal = storages.reduce((acc, storage) => acc + storage.subscribedTotalTB, 0);
  const totalLivre = Math.max(0, totalCap - totalSubTotal);
  const totalAlerts = storages.reduce((acc, storage) => acc + storage.alerts, 0);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Overview</h1>
        <p className="text-sm text-muted-foreground">
          Visao geral de todos os storages Huawei OceanStor monitorados.
        </p>
      </header>

      <section
        aria-label="KPIs agregados"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      >
        <KpiCard
          label="Storages"
          value={String(storages.length)}
          unit="sistemas"
          delta={`${storages.filter((storage) => storage.health === "healthy").length} saudaveis`}
          deltaTone="up"
          icon={HardDrive}
          accent="primary"
        />
        <KpiCard
          label="Total Fisico"
          value={formatDecimalExact(totalCap)}
          unit="TB"
          delta="capacidade fisica consolidada"
          deltaTone="neutral"
          icon={HardDrive}
          accent="primary"
        />
        <KpiCard
          label="Total Subscrito"
          value={formatDecimalExact(totalSubTotal)}
          unit="TB"
          delta="capacidade provisionada"
          deltaTone="neutral"
          icon={Layers}
          accent="primary"
        />
        <KpiCard
          label="Livre"
          value={formatDecimalExact(totalLivre)}
          unit="TB"
          delta="fisico - subscrito"
          deltaTone="up"
          icon={Database}
          accent="success"
        />
        <Link to="/alarms" className="block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <KpiCard
            label="Alertas ativos"
            value={String(totalAlerts)}
            unit={totalAlerts === 1 ? "alerta" : "alertas"}
            delta={totalAlerts > 0 ? "requer atencao" : "tudo limpo"}
            deltaTone={totalAlerts > 0 ? "down" : "up"}
            icon={Bell}
            accent={totalAlerts > 0 ? "destructive" : "success"}
          />
        </Link>
      </section>

      <section aria-label="Storages virtualizacao">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Virtualizacao
          </h2>
          <span className="text-xs text-muted-foreground">{grouped.virtualizacao.length} sistemas</span>
        </div>

        {grouped.virtualizacao.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {grouped.virtualizacao.map((storage) => (
              <StorageCard key={storage.id} s={storage} />
            ))}
          </div>
        ) : (
          <PageState
            className="min-h-24"
            title="Sem storages de virtualizacao"
            description="Nenhum sistema nessa categoria foi encontrado na API."
          />
        )}
      </section>

      <section aria-label="Storages banco de dados">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Banco de Dados
          </h2>
          <span className="text-xs text-muted-foreground">{grouped.bancoDados.length} sistemas</span>
        </div>

        {grouped.bancoDados.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {grouped.bancoDados.map((storage) => (
              <StorageCard key={storage.id} s={storage} />
            ))}
          </div>
        ) : (
          <PageState
            className="min-h-24"
            title="Sem storages de banco de dados"
            description="Nenhum sistema nessa categoria foi encontrado na API."
          />
        )}
      </section>
    </div>
  );
}
