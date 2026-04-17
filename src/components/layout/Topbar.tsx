import { Search, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ApiStatus = "online" | "offline" | "checking";

interface TopbarProps {
  apiStatus?: ApiStatus;
}

export function Topbar({ apiStatus = "online" }: TopbarProps) {
  const [refresh, setRefresh] = useState("30s");

  const statusMap = {
    online: { label: "API conectada", dot: "bg-success", icon: Wifi, text: "text-success" },
    offline: { label: "API offline", dot: "bg-destructive", icon: WifiOff, text: "text-destructive" },
    checking: { label: "Verificando...", dot: "bg-warning animate-pulse-soft", icon: Wifi, text: "text-warning" },
  } as const;
  const s = statusMap[apiStatus];
  const StatusIcon = s.icon;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger className="text-muted-foreground hover:text-foreground" />

      <div className="relative flex-1 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar storage, LUN, host..."
          className="h-9 border-border bg-surface-1 pl-9 text-sm focus-visible:ring-1 focus-visible:ring-primary"
        />
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div className="hidden items-center gap-2 rounded-md border border-border bg-surface-1 px-2.5 py-1.5 sm:flex">
          <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
          <StatusIcon className={`h-3.5 w-3.5 ${s.text}`} />
          <span className="text-xs text-muted-foreground">{s.label}</span>
        </div>

        <Select value={refresh} onValueChange={setRefresh}>
          <SelectTrigger className="h-9 w-[120px] border-border bg-surface-1 text-xs">
            <RefreshCw className="mr-1 h-3.5 w-3.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="off">Manual</SelectItem>
            <SelectItem value="5s">A cada 5s</SelectItem>
            <SelectItem value="30s">A cada 30s</SelectItem>
            <SelectItem value="1m">A cada 1min</SelectItem>
          </SelectContent>
        </Select>

        <Button size="sm" variant="ghost" className="h-9 w-9 p-0" aria-label="Atualizar agora">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
