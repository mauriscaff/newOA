import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { api } from "@/lib/api";

export function useLuns(category: string | undefined) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["luns", category],
    enabled: Boolean(category),
    queryFn: () => api.getLuns(category as string),
    refetchInterval: intervalMs,
  });
}
