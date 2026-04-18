import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { API_BASE_URL, api } from "@/lib/api";

export function useConfig() {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["config"],
    queryFn: async () => {
      const [configEndpoint, data] = await Promise.all([
        api.getConfigOptional(),
        api.getData().catch(() => undefined),
      ]);

      const categories = data
        ? Object.entries(data).map(([category, payload]) => ({
            category,
            storagesCount: payload.storages?.length ?? 0,
          }))
        : [];

      return {
        configEndpoint,
        categories,
        apiBaseUrl: API_BASE_URL,
      };
    },
    refetchInterval: intervalMs,
  });
}
