import { KeyboardEvent, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Search, Wifi, WifiOff } from "lucide-react";
import { useAutoRefresh, type AutoRefreshValue } from "@/context/AutoRefreshContext";
import { useHealth } from "@/hooks/useHealth";
import { api } from "@/lib/api";
import type { StorageSystem } from "@/lib/types";
import { cn } from "@/lib/utils";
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

export function Topbar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const healthQuery = useHealth();
  const { value: refreshValue, setValue: setRefreshValue } = useAutoRefresh();

  const [searchTerm, setSearchTerm] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const apiStatus: ApiStatus = healthQuery.isLoading
    ? "checking"
    : healthQuery.data?.status === "online"
      ? "online"
      : "offline";

  const statusMap = {
    online: { label: "API online", dot: "bg-success", icon: Wifi, text: "text-success" },
    offline: { label: "API offline", dot: "bg-destructive", icon: WifiOff, text: "text-destructive" },
    checking: {
      label: "Verificando API...",
      dot: "bg-warning animate-pulse-soft",
      icon: Wifi,
      text: "text-warning",
    },
  } as const;

  const storages = queryClient.getQueryData<StorageSystem[]>(["storages"]) ?? [];
  const isStoragesFetching = queryClient.isFetching({ queryKey: ["storages"] }) > 0;

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const searchMatches = useMemo(() => {
    if (!normalizedSearch) {
      return [];
    }

    return storages
      .filter((storage) => {
        const fields = [storage.name, storage.id, storage.ip].map((value) => value.toLowerCase());
        return fields.some((field) => field.includes(normalizedSearch));
      })
      .slice(0, 7);
  }, [normalizedSearch, storages]);

  const s = statusMap[apiStatus];
  const StatusIcon = s.icon;

  async function handleRefreshNow() {
    setRefreshing(true);

    try {
      await Promise.allSettled([api.collectNow()]);
    } finally {
      await queryClient.invalidateQueries();
      setRefreshing(false);
    }
  }

  function navigateToStorage(storageId: string) {
    navigate(`/storages/${encodeURIComponent(storageId)}`);
    setSearchTerm("");
  }

  function handleInputEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") {
      return;
    }

    event.preventDefault();

    if (!searchMatches.length) {
      return;
    }

    navigateToStorage(searchMatches[0].id);
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger className="text-muted-foreground hover:text-foreground" />

      <div className="relative max-w-md flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          onKeyDown={handleInputEnter}
          placeholder="Buscar storage por nome, ID ou IP"
          className="h-9 border-border bg-surface-1 pl-9 text-sm focus-visible:ring-1 focus-visible:ring-primary"
        />

        {normalizedSearch ? (
          <div className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-md border border-border bg-surface-1 shadow-lg">
            {!storages.length && isStoragesFetching ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">Carregando storages...</p>
            ) : isStoragesFetching ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">Atualizando storages...</p>
            ) : searchMatches.length ? (
              <ul className="max-h-72 overflow-y-auto">
                {searchMatches.map((storage) => (
                  <li key={storage.id}>
                    <button
                      type="button"
                      onMouseDown={() => navigateToStorage(storage.id)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/50"
                    >
                      <span className="truncate text-foreground">{storage.name}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">{storage.id}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3 py-2 text-xs text-muted-foreground">Nenhum storage encontrado.</p>
            )}
          </div>
        ) : null}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div className="hidden items-center gap-2 rounded-md border border-border bg-surface-1 px-2.5 py-1.5 sm:flex">
          <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
          <StatusIcon className={`h-3.5 w-3.5 ${s.text}`} />
          <span className="text-xs text-muted-foreground">{s.label}</span>
        </div>

        <Select value={refreshValue} onValueChange={(value) => setRefreshValue(value as AutoRefreshValue)}>
          <SelectTrigger className="h-9 w-[125px] border-border bg-surface-1 text-xs">
            <RefreshCw className="mr-1 h-3.5 w-3.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="off">Manual</SelectItem>
            <SelectItem value="5s">5s</SelectItem>
            <SelectItem value="30s">30s</SelectItem>
            <SelectItem value="1m">1m</SelectItem>
            <SelectItem value="5m">5m</SelectItem>
          </SelectContent>
        </Select>

        <Button
          size="sm"
          variant="ghost"
          className="h-9 w-9 p-0"
          aria-label="Atualizar agora"
          onClick={handleRefreshNow}
          disabled={refreshing}
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </Button>
      </div>
    </header>
  );
}
