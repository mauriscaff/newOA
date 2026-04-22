import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { api } from "@/lib/api";

export function useControllers(category: string | undefined, storage?: string) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["controllers", category, storage],
    enabled: Boolean(category),
    queryFn: () => api.getControllers(category, storage),
    refetchInterval: intervalMs,
  });
}

export function useHardwareHistory(category: string | undefined, hours = 24) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["hardware-history", category, hours],
    enabled: Boolean(category),
    queryFn: () => api.getHardwareHistory(category as string, hours),
    refetchInterval: intervalMs,
    staleTime: 30_000,
  });
}
