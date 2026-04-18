import { Download, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HardwareDocItem } from "@/lib/types";

export function HardwareDocCard({ doc }: { doc: HardwareDocItem }) {
  return (
    <div className="panel flex h-full flex-col p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{doc.title}</p>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{doc.description}</p>
        </div>
        <div className="rounded-md bg-primary/10 p-2">
          <FileText className="h-4 w-4 text-primary" />
        </div>
      </div>

      <div className="mt-auto space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span>Fonte: {doc.source}</span>
          {doc.sizeLabel ? <span>Tamanho: {doc.sizeLabel}</span> : null}
          {doc.updatedAt ? <span>Atualizado: {doc.updatedAt}</span> : null}
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm" className="h-8 flex-1">
            <a href={doc.url} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-1 h-3.5 w-3.5" />
              Abrir
            </a>
          </Button>
          <Button asChild size="sm" variant="secondary" className="h-8 flex-1">
            <a href={doc.url} download>
              <Download className="mr-1 h-3.5 w-3.5" />
              Baixar
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
