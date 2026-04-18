import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { API_BASE_URL, api } from "@/lib/api";

export function useReports() {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["reports"],
    queryFn: async () => {
      const [reportsEndpoint, stats] = await Promise.all([
        api.getReportsOptional(),
        api.getHistoryStats().catch(() => undefined),
      ]);

      return {
        reportsEndpoint,
        stats,
        exportBaseUrl: API_BASE_URL,
      };
    },
    refetchInterval: intervalMs,
  });
}
