import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { api } from "@/lib/api";

export function useStorageHosts(category: string | undefined, storage: string | undefined) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["storage-hosts", category, storage],
    enabled: Boolean(category && storage),
    queryFn: () => api.getStorageHosts(category as string, storage as string),
    refetchInterval: intervalMs,
    staleTime: 30_000,
  });
}
