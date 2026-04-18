import { AlertTriangle } from "lucide-react";
import { PageState } from "@/components/feedback/PageState";
import { Badge } from "@/components/ui/badge";
import type { StorageTopology } from "@/lib/types";

interface HardwareDetailsPanelProps {
  detail: {
    title: string;
    fields: Array<{ label: string; value: string }>;
  };
  topology: StorageTopology;
}

export function HardwareDetailsPanel({ detail, topology }: HardwareDetailsPanelProps) {
  const errorEntries = Object.entries(topology.errors).filter(([, value]) => Boolean(value));

  return (
    <div className="panel space-y-3 p-3">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Detalhes</h3>
        <p className="mt-1 text-xs text-muted-foreground">{detail.title}</p>
      </div>

      {errorEntries.length ? (
        <div className="space-y-2 rounded-md border border-warning/30 bg-warning/10 p-2">
          <div className="flex items-center gap-2 text-xs text-warning">
            <AlertTriangle className="h-3.5 w-3.5" />
            Endpoints com retorno parcial
          </div>
          <div className="flex flex-wrap gap-2">
            {errorEntries.map(([kind, value]) => (
              <Badge key={kind} variant="outline" className="border-warning/40 bg-warning/15 text-warning">
                {kind}: {String(value)}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}

      {!detail.fields.length ? (
        <PageState className="min-h-20" title="Selecione um item" description="Nenhum campo para o item atual." />
      ) : (
        <div className="space-y-1">
          {detail.fields.map((field) => (
            <div key={`${field.label}-${field.value}`} className="grid grid-cols-[130px_1fr] gap-2 border-b border-border/60 py-1 text-xs">
              <span className="text-muted-foreground">{field.label}</span>
              <span className="break-all text-foreground">{field.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
