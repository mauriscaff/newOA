import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TreeNode } from "@/lib/types";

interface TopologyTreeProps {
  nodes: TreeNode[];
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
}

function collectDefaultExpanded(nodes: TreeNode[], target: Record<string, boolean>) {
  for (const node of nodes) {
    if (node.expandable) {
      target[node.id] = Boolean(node.defaultExpanded);
    }
    if (node.children?.length) {
      collectDefaultExpanded(node.children, target);
    }
  }
}

function TreeRow({
  node,
  level,
  selectedNodeId,
  expanded,
  onToggle,
  onSelectNode,
}: {
  node: TreeNode;
  level: number;
  selectedNodeId: string;
  expanded: Record<string, boolean>;
  onToggle: (nodeId: string) => void;
  onSelectNode: (nodeId: string) => void;
}) {
  const isSelected = selectedNodeId === node.id;
  const isExpandable = Boolean(node.expandable && node.children?.length);
  const isOpen = isExpandable ? Boolean(expanded[node.id]) : false;

  return (
    <div>
      <button
        type="button"
        onClick={() => onSelectNode(node.id)}
        className={cn(
          "group flex w-full items-center gap-1 rounded-sm border-l-2 px-2 py-1.5 text-left text-xs transition-colors",
          isSelected
            ? "border-primary bg-primary/10 text-foreground"
            : "border-transparent text-muted-foreground hover:bg-surface-2 hover:text-foreground",
        )}
        style={{ paddingLeft: `${8 + level * 14}px` }}
      >
        {isExpandable ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(event) => {
              event.stopPropagation();
              onToggle(node.id);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onToggle(node.id);
              }
            }}
            className="inline-flex h-4 w-4 items-center justify-center text-muted-foreground"
          >
            {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </span>
        ) : (
          <span className="inline-block h-4 w-4" />
        )}

        <span className="truncate">{node.label}</span>

        {node.badge ? (
          <span className="ml-auto font-mono text-[10px] text-muted-foreground">{node.badge}</span>
        ) : null}
      </button>

      {isExpandable && isOpen
        ? node.children?.map((child) => (
            <TreeRow
              key={child.id}
              node={child}
              level={level + 1}
              selectedNodeId={selectedNodeId}
              expanded={expanded}
              onToggle={onToggle}
              onSelectNode={onSelectNode}
            />
          ))
        : null}
    </div>
  );
}

export function TopologyTree({ nodes, selectedNodeId, onSelectNode }: TopologyTreeProps) {
  const initialExpanded = useMemo(() => {
    const map: Record<string, boolean> = {};
    collectDefaultExpanded(nodes, map);
    return map;
  }, [nodes]);

  const [expanded, setExpanded] = useState<Record<string, boolean>>(initialExpanded);

  useEffect(() => {
    setExpanded(initialExpanded);
  }, [initialExpanded]);

  return (
    <div className="space-y-0.5">
      {nodes.map((node) => (
        <TreeRow
          key={node.id}
          node={node}
          level={0}
          selectedNodeId={selectedNodeId}
          expanded={expanded}
          onToggle={(nodeId) => setExpanded((current) => ({ ...current, [nodeId]: !current[nodeId] }))}
          onSelectNode={onSelectNode}
        />
      ))}
    </div>
  );
}
