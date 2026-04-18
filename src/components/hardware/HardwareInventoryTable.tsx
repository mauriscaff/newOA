import { ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HardwareInventoryItem } from "@/lib/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type HardwareInventorySortKey =
  | "storage"
  | "name"
  | "type"
  | "healthLabel"
  | "runningLabel"
  | "model"
  | "temperatureC"
  | "serial";

export interface HardwareInventoryTableProps {
  items: HardwareInventoryItem[];
  selectedId?: string;
  onSelect: (item: HardwareInventoryItem) => void;
  sortKey: HardwareInventorySortKey;
  sortDirection: "asc" | "desc";
  onSort: (key: HardwareInventorySortKey) => void;
}

function sortButton(label: string, onClick: () => void) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
    >
      {label}
      <ArrowUpDown className="h-3.5 w-3.5" />
    </button>
  );
}

export function HardwareInventoryTable({
  items,
  selectedId,
  onSelect,
  sortKey,
  sortDirection,
  onSort,
}: HardwareInventoryTableProps) {
  return (
    <div className="rounded-md border border-border bg-surface-1">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{sortButton("Storage", () => onSort("storage"))}</TableHead>
              <TableHead>{sortButton("Name", () => onSort("name"))}</TableHead>
              <TableHead>{sortButton("Type", () => onSort("type"))}</TableHead>
              <TableHead>{sortButton("Health", () => onSort("healthLabel"))}</TableHead>
              <TableHead>{sortButton("Running", () => onSort("runningLabel"))}</TableHead>
              <TableHead>{sortButton("Model", () => onSort("model"))}</TableHead>
              <TableHead className="text-right">{sortButton("Temp (C)", () => onSort("temperatureC"))}</TableHead>
              <TableHead>{sortButton("Serial", () => onSort("serial"))}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow
                key={item.id}
                onClick={() => onSelect(item)}
                className={cn(
                  "cursor-pointer transition-colors hover:bg-surface-2",
                  selectedId === item.id && "bg-primary/10",
                )}
              >
                <TableCell className="font-mono text-xs">{item.storage}</TableCell>
                <TableCell className="text-xs text-foreground">{item.name}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{item.type}</TableCell>
                <TableCell className={cn("text-xs", item.isFaulty ? "text-destructive" : "text-success")}>
                  {item.healthLabel}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{item.runningLabel ?? "N/A"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{item.model ?? "N/A"}</TableCell>
                <TableCell className="text-right text-xs text-numeric text-muted-foreground">
                  {item.temperatureC === undefined ? "N/A" : item.temperatureC.toFixed(0)}
                </TableCell>
                <TableCell className="font-mono text-[11px] text-muted-foreground">{item.serial ?? "N/A"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
        Ordenacao: {sortKey} ({sortDirection === "asc" ? "asc" : "desc"}) · Registros: {items.length}
      </p>
    </div>
  );
}
