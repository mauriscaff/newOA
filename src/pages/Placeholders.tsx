interface PlaceholderProps {
  title: string;
  description: string;
}

const Placeholder = ({ title, description }: PlaceholderProps) => (
  <div className="mx-auto w-full max-w-[1600px] p-4 md:p-6">
    <header className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </header>
    <div className="panel flex h-64 items-center justify-center bg-gradient-glow">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">Em construção</p>
        <p className="mt-1 text-xs text-muted-foreground">Próxima fase do roadmap</p>
      </div>
    </div>
  </div>
);

export const StoragesPage = () => (
  <Placeholder title="Storages" description="Detalhe + Performance ao vivo, Capacidade e Hardware." />
);
export const ReportsPage = () => (
  <Placeholder title="Relatórios" description="Geração e histórico de relatórios HTML/PDF." />
);
export const SettingsPage = () => (
  <Placeholder title="Configurações" description="Endpoint da API, credenciais e storages cadastrados." />
);
