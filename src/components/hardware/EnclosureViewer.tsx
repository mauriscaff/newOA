import { useEffect, useMemo, useState } from "react";
import { PageState } from "@/components/feedback/PageState";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { buildFrontSlots, buildRearSlots, resolveSelectionContext } from "@/lib/topology-adapters";
import type { StorageTopology, ViewerSlot } from "@/lib/types";

interface EnclosureViewerProps {
  topology: StorageTopology;
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
}

function slotClass(status: ViewerSlot["status"], selected: boolean) {
  return cn(
    "rounded border px-1.5 py-1 text-left text-[11px] transition-colors",
    status === "healthy" && "border-success/40 bg-success/10 hover:bg-success/15",
    status === "warning" && "border-warning/40 bg-warning/10 hover:bg-warning/15",
    status === "critical" && "border-destructive/40 bg-destructive/10 hover:bg-destructive/15",
    status === "empty" && "border-border bg-surface-2 text-muted-foreground hover:bg-surface-3",
    selected && "ring-1 ring-primary",
  );
}

function RearRow({
  title,
  slots,
  selectedNodeId,
  onSelectNode,
}: {
  title: string;
  slots: ViewerSlot[];
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {slots.map((slot) => (
          <button
            key={slot.id}
            type="button"
            onClick={() => slot.treeNodeId && onSelectNode(slot.treeNodeId)}
            className={slotClass(slot.status, Boolean(slot.treeNodeId && selectedNodeId === slot.treeNodeId))}
          >
            <p className="font-mono text-[10px] text-muted-foreground">{slot.label}</p>
            <p className="truncate text-foreground">{slot.sublabel ?? "-"}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function EnclosureViewer({ topology, selectedNodeId, onSelectNode }: EnclosureViewerProps) {
  const selectedKind = selectedNodeId.split(":")[0];
  const context = resolveSelectionContext(topology, selectedNodeId);
  const enclosure = context.enclosure;

  const [side, setSide] = useState<"front" | "rear">("front");

  useEffect(() => {
    if (selectedKind === "enclosure-rear") {
      setSide("rear");
      return;
    }
    if (selectedKind === "enclosure-front" || selectedKind === "disk" || selectedKind === "disk-enclosure") {
      setSide("front");
    }
  }, [selectedKind]);

  const frontSlots = useMemo(() => (enclosure ? buildFrontSlots(enclosure) : []), [enclosure]);
  const rearSlots = useMemo(() => (enclosure ? buildRearSlots(enclosure) : { sideA: [], sideB: [] }), [enclosure]);

  const gridColumns = useMemo(() => {
    if (!enclosure) {
      return 6;
    }
    if (enclosure.slotCount <= 12) {
      return 6;
    }
    return 12;
  }, [enclosure]);

  const isGroupSelection = selectedKind === "fan-group" || selectedKind === "bbu-group" || selectedKind === "power-group";
  const isOrphanSelection = selectedNodeId.startsWith("group:orphan") || selectedKind === "orphan-disk";

  if (isOrphanSelection) {
    return (
      <div className="panel space-y-3 p-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Discos sem enclosure</p>
          <p className="text-xs text-muted-foreground">Itens sem mapeamento físico para CTE/DAE.</p>
        </div>

        {!topology.orphanDisks.length ? (
          <PageState className="min-h-28" title="Nenhum disco orfao" description="Todos os discos estao vinculados a enclosures." />
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {topology.orphanDisks.map((disk) => (
              <button
                key={disk.id}
                type="button"
                onClick={() => onSelectNode(`orphan-disk:${disk.id}`)}
                className={cn(
                  "rounded border px-2 py-2 text-left text-xs transition-colors",
                  selectedNodeId === `orphan-disk:${disk.id}`
                    ? "border-primary bg-primary/10"
                    : "border-border bg-surface-2 hover:bg-surface-3",
                )}
              >
                <p className="font-mono text-[11px] text-muted-foreground">{disk.id}</p>
                <p className="text-foreground">Slot {disk.slot ?? "?"}</p>
                <p className="text-muted-foreground">{disk.capacityTb.toFixed(2)} TB</p>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (!enclosure) {
    return (
      <div className="panel p-3">
        <PageState className="min-h-56" title="Selecione um equipamento a esquerda" description="Escolha um enclosure, controller, IOM ou grupo de hardware." />
      </div>
    );
  }

  return (
    <div className="panel space-y-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">{enclosure.type === "controller" ? `Controller Enclosure ${enclosure.name}` : enclosure.name}</p>
          <p className="text-xs text-muted-foreground">Clique nos slots para abrir os detalhes.</p>
        </div>

        <div className="flex gap-1">
          <Button size="sm" variant={side === "front" ? "default" : "secondary"} className="h-7 px-3 text-xs" onClick={() => setSide("front")}>
            Frente
          </Button>
          <Button size="sm" variant={side === "rear" ? "default" : "secondary"} className="h-7 px-3 text-xs" onClick={() => setSide("rear")}>
            Traseira
          </Button>
        </div>
      </div>

      {isGroupSelection ? (
        <div className="space-y-2">
          {selectedKind === "fan-group"
            ? enclosure.children.fans.map((item) => (
                <div key={item.id} className="rounded border border-border bg-surface-2 px-2 py-1.5 text-xs text-muted-foreground">
                  {item.id} · {item.location || "N/A"} · {item.health}
                </div>
              ))
            : null}

          {selectedKind === "bbu-group"
            ? enclosure.children.bbu.map((item) => (
                <div key={item.id} className="rounded border border-border bg-surface-2 px-2 py-1.5 text-xs text-muted-foreground">
                  {item.id} · {item.location || "N/A"} · {item.health} · vida: {item.remainLifeDays === null ? "N/A" : `${item.remainLifeDays} dias`}
                </div>
              ))
            : null}

          {selectedKind === "power-group"
            ? enclosure.children.powerModules.map((item) => (
                <div key={item.id} className="rounded border border-border bg-surface-2 px-2 py-1.5 text-xs text-muted-foreground">
                  {item.id} · {item.location || "N/A"} · {item.model || "N/A"} · {item.health}
                </div>
              ))
            : null}
        </div>
      ) : side === "front" ? (
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }}
        >
          {frontSlots.map((slot) => (
            <button
              key={slot.id}
              type="button"
              onClick={() => slot.treeNodeId && onSelectNode(slot.treeNodeId)}
              className={slotClass(slot.status, Boolean(slot.treeNodeId && selectedNodeId === slot.treeNodeId))}
            >
              <p className="font-mono text-[10px] text-muted-foreground">{slot.label}</p>
              <p className="truncate text-foreground">{slot.sublabel ?? "--"}</p>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <RearRow title="Lado A" slots={rearSlots.sideA} selectedNodeId={selectedNodeId} onSelectNode={onSelectNode} />
          <RearRow title="Lado B" slots={rearSlots.sideB} selectedNodeId={selectedNodeId} onSelectNode={onSelectNode} />
        </div>
      )}
    </div>
  );
}
