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
