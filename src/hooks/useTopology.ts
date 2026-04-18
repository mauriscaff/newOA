import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { api } from "@/lib/api";
import { mapStorageTopology } from "@/lib/topology-adapters";

export function useStorageTopology(category?: string, storage?: string) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["topology", category, storage],
    queryFn: () => api.getStorageTopology(category, storage).then(mapStorageTopology),
    enabled: Boolean(category && storage),
    staleTime: 30_000,
    refetchInterval: intervalMs,
  });
}
