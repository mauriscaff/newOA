import { Activity, Bell, Database, HardDrive } from "lucide-react";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { StorageCard } from "@/components/dashboard/StorageCard";
import { MOCK_STORAGES } from "@/lib/mock-data";

const fmt = new Intl.NumberFormat("pt-BR");

const Index = () => {
  const storages = MOCK_STORAGES;
  const totalCap = storages.reduce((a, s) => a + s.capacityTB, 0);
  const totalUsed = storages.reduce((a, s) => a + s.usedTB, 0);
  const totalIops = storages.reduce((a, s) => a + s.iops, 0);
  const totalAlerts = storages.reduce((a, s) => a + s.alerts, 0);
  const usagePct = totalCap > 0 ? (totalUsed / totalCap) * 100 : 0;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Overview</h1>
        <p className="text-sm text-muted-foreground">
          Visão geral de todos os storages Huawei OceanStor monitorados.
        </p>
      </header>

      <section
        aria-label="KPIs agregados"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiCard
          label="Storages"
          value={String(storages.length)}
          unit="sistemas"
          delta={`${storages.filter((s) => s.health === "healthy").length} saudáveis`}
          deltaTone="up"
          icon={HardDrive}
          accent="primary"
        />
        <KpiCard
          label="Capacidade usada"
          value={`${totalUsed.toFixed(0)}`}
          unit={`/ ${totalCap} TB`}
          delta={`${usagePct.toFixed(1)}% do total`}
          deltaTone={usagePct >= 80 ? "down" : "neutral"}
          icon={Database}
          accent={usagePct >= 80 ? "warning" : "primary"}
        />
        <KpiCard
          label="IOPS agregado"
          value={fmt.format(totalIops)}
          unit="ops/s"
          delta="tempo real"
          deltaTone="neutral"
          icon={Activity}
          accent="perf"
        />
        <KpiCard
          label="Alertas ativos"
          value={String(totalAlerts)}
          unit={totalAlerts === 1 ? "alerta" : "alertas"}
          delta={totalAlerts > 0 ? "requer atenção" : "tudo limpo"}
          deltaTone={totalAlerts > 0 ? "down" : "up"}
          icon={Bell}
          accent={totalAlerts > 0 ? "destructive" : "success"}
        />
      </section>

      <section aria-label="Storages">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Sistemas monitorados
          </h2>
          <span className="text-xs text-muted-foreground">
            {storages.length} de {storages.length}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {storages.map((s) => (
            <StorageCard key={s.id} s={s} />
          ))}
        </div>
      </section>
    </div>
  );
};

export default Index;
