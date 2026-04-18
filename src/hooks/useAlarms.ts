import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { api } from "@/lib/api";
import type { RawAlarmPayload } from "@/lib/types";

export function useAlarms(category?: string, storage?: string) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["alarms", category, storage],
    queryFn: () => api.getAlarms(category, storage),
    refetchInterval: intervalMs,
  });
}

export function useAllAlarms(categories: string[] | undefined) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["alarms", "all", categories],
    enabled: Boolean(categories?.length),
    refetchInterval: intervalMs,
    queryFn: async () => {
      const categoryList = categories ?? [];
      const results = await Promise.allSettled(categoryList.map((category) => api.getAlarms(category)));

      const alarms: RawAlarmPayload[] = [];
      let rejectedCount = 0;
      let lastError: unknown = undefined;

      for (const result of results) {
        if (result.status === "fulfilled") {
          alarms.push(...(result.value.alarms ?? []));
          continue;
        }

        rejectedCount += 1;
        lastError = result.reason;
      }

      if (!alarms.length && rejectedCount === categoryList.length) {
        if (lastError instanceof Error) {
          throw lastError;
        }

        throw new Error("Falha ao consultar /api/alarms para todas as categorias.");
      }

      return alarms;
    },
  });
}
