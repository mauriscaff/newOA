import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { api } from "@/lib/api";

export function useHealth() {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["health"],
    queryFn: () => api.getHealth(),
    refetchInterval: intervalMs,
    refetchOnWindowFocus: true,
    retry: false,
    staleTime: 10_000,
  });
}
