import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { api } from "@/lib/api";
import { flattenApiData, mapAlarmsByStorage } from "@/lib/adapters";
import type { RawPerformanceHistoryItem, StorageSystem } from "@/lib/types";

let attemptedBootstrapCollection = false;

async function loadPerformanceByCategory(categories: string[]) {
  return Promise.all(
    categories.map(async (category) => {
      try {
        const history = await api.getPerformanceHistory(category, 24, "storage");
        return [category, history] as const;
      } catch {
        return [category, {} as Record<string, RawPerformanceHistoryItem>] as const;
      }
    }),
  );
}

function hasAnyPerformanceHistory(
  performanceByCategory: Array<readonly [string, Record<string, RawPerformanceHistoryItem>]>,
) {
  return performanceByCategory.some(([, history]) =>
    Object.values(history).some((item) => Array.isArray(item.timestamps) && item.timestamps.length > 0),
  );
}

async function loadStorages() {
  const rawData = await api.getData();
  const categories = Object.keys(rawData);

  let performanceByCategory = await loadPerformanceByCategory(categories);

  if (!hasAnyPerformanceHistory(performanceByCategory) && !attemptedBootstrapCollection && categories.length) {
    attemptedBootstrapCollection = true;
    try {
      await api.collectNow();
      performanceByCategory = await loadPerformanceByCategory(categories);
    } catch {
      // Keep UI operational even when bootstrap collection is unavailable.
    }
  }

  const alarmsByCategory = await Promise.all(
    categories.map(async (category) => {
      try {
        const alarms = await api.getAlarms(category);
        return [category, mapAlarmsByStorage(alarms.alarms ?? [])] as const;
      } catch {
        return [category, {} as Record<string, number>] as const;
      }
    }),
  );

  return flattenApiData(rawData, {
    performanceByCategory: Object.fromEntries(performanceByCategory),
    alarmsByCategory: Object.fromEntries(alarmsByCategory),
  });
}

export function useStorages() {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["storages"],
    queryFn: loadStorages,
    refetchInterval: intervalMs,
    staleTime: 15_000,
  });
}

export function useStoragesByCategory(storages: StorageSystem[] | undefined) {
  return useMemo(() => {
    if (!storages?.length) {
      return {
        virtualizacao: [] as StorageSystem[],
        bancoDados: [] as StorageSystem[],
        others: [] as StorageSystem[],
      };
    }

    return {
      virtualizacao: storages.filter((storage) => storage.category === "virtualizacao"),
      bancoDados: storages.filter((storage) => storage.category === "banco_dados"),
      others: storages.filter(
        (storage) => storage.category !== "virtualizacao" && storage.category !== "banco_dados",
      ),
    };
  }, [storages]);
}
