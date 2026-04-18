import type {
  RawAlarmPayload,
  RawApiDataResponse,
  RawControllerPayload,
  RawPerformanceHistoryItem,
  RawPoolPayload,
  StorageCategory,
  StorageController,
  StorageHealth,
  StorageLun,
  StoragePool,
  StorageSystem,
} from "@/lib/types";

const SECTOR_TO_TB = 512 / 1024 ** 4;

export function toTb(value: number | undefined | null): number {
  const numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 0;
  }

  return numeric * SECTOR_TO_TB;
}

function toNumber(value: string | number | undefined | null): number {
  const numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric)) {
    return 0;
  }

  return numeric;
}

export function normalizeStorageHealth(rawHealth: string | number | undefined | null): StorageHealth {
  const normalized = String(rawHealth ?? "").trim().toLowerCase();

  if (["1", "normal", "healthy", "ok"].includes(normalized)) {
    return "healthy";
  }

  if (["2", "warning", "minor", "attention"].includes(normalized)) {
    return "warning";
  }

  if (["3", "4", "critical", "major", "alarm"].includes(normalized)) {
    return "critical";
  }

  if (["0", "", "unknown", "offline"].includes(normalized)) {
    return "offline";
  }

  return "warning";
}

export function categoryLabel(category: string): string {
  if (category === "virtualizacao") {
    return "Virtualizacao";
  }

  if (category === "banco_dados") {
    return "Banco de Dados";
  }

  return category
    .replaceAll("_", " ")
    .replace(/\b\w/g, (chunk) => chunk.toUpperCase());
}

export function buildStorageId(category: StorageCategory, storageName: string): string {
  const safeCategory = String(category).trim().toLowerCase();
  const safeStorageName = storageName.trim().toLowerCase();
  return `${safeCategory}::${safeStorageName}`;
}

function mapController(controller: RawControllerPayload): StorageController {
  return {
    id: String(controller.id ?? "N/A"),
    name: String(controller.name ?? controller.id ?? "Controller"),
    model: controller.model,
    location: controller.location,
    cpuUsage: Math.max(0, toNumber(controller.cpu ?? controller.cpu_usage)),
    memoryUsage: Math.max(0, toNumber(controller.memory ?? controller.memory_usage)),
    temperature:
      controller.temp !== undefined || controller.temperature !== undefined
        ? toNumber(controller.temp ?? controller.temperature)
        : undefined,
    health: String(controller.health ?? "0"),
    status: String(controller.status ?? controller.running_status ?? "0"),
    biosVersion: controller.bios_version,
  };
}

function mapLun(pool: RawPoolPayload, lun: NonNullable<RawPoolPayload["luns"]>[number]): StorageLun {
  const capacityTb = lun.capacity_tb ?? toTb(lun.capacity);
  const alloccapacityTb = lun.alloccapacity_tb ?? toTb(lun.alloccapacity);
  const capacityRaw = toNumber(lun.capacity);
  const allocatedRaw = toNumber(lun.alloccapacity);
  const usagePercent = capacityRaw > 0 ? (allocatedRaw / capacityRaw) * 100 : 0;

  return {
    id: String(lun.id),
    name: String(lun.name),
    wwn: String(lun.wwn ?? "N/A"),
    capacityTb,
    alloccapacityTb,
    usagePercent,
    health: String(lun.health ?? "1"),
    healthName: String(lun.health_name ?? "Normal"),
    status: String(lun.status ?? "27"),
    statusName: String(lun.status_name ?? "Online"),
    allocType: String(lun.alloctype ?? "N/A"),
    allocTypeName: String(lun.alloctype_name ?? "Unknown"),
    poolId: pool.id,
    poolName: pool.name,
  };
}

function mapPool(pool: RawPoolPayload): StoragePool {
  const luns = (pool.luns ?? []).map((lun) => mapLun(pool, lun));
  const totalRaw = toNumber(pool.total);
  const usedRaw = toNumber(pool.used);
  const subscribedTotalRaw = toNumber(pool.subscribed_total);
  const subscribedUsedRaw = toNumber(pool.subscribed_used);
  const usagePercent = totalRaw > 0 ? (usedRaw / totalRaw) * 100 : 0;
  const subscriptionPercent = totalRaw > 0 ? (subscribedTotalRaw / totalRaw) * 100 : 0;

  return {
    id: pool.id,
    name: pool.name,
    totalTb: toTb(pool.total),
    usedTb: toTb(pool.used),
    freeTb: toTb(pool.free),
    usagePercent,
    subscribedTotalTb: toTb(pool.subscribed_total),
    subscribedUsedTb: toTb(pool.subscribed_used),
    subscribedFreeTb: toTb(pool.subscribed_free),
    subscriptionPercent,
    health: pool.health,
    status: pool.status,
    compression: pool.compression,
    deduplication: pool.deduplication,
    reduction: pool.reduction,
    lunsCount: Number(pool.luns_count ?? luns.length),
    luns,
  };
}

function pickLatest<T>(items: T[] | undefined | null): T | undefined {
  if (!items || items.length === 0) {
    return undefined;
  }

  return items[items.length - 1];
}

function normalizeHistory(storagePerformance?: RawPerformanceHistoryItem) {
  if (!storagePerformance || !storagePerformance.timestamps?.length) {
    return {
      iops: 0,
      latencyMs: 0,
      throughputMBs: 0,
      history: [],
    };
  }

  const history = storagePerformance.timestamps.map((timestamp, index) => ({
    t: timestamp,
    v: Number(storagePerformance.iops.total[index] ?? 0),
  }));

  return {
    iops: Number(pickLatest(storagePerformance.iops.total) ?? 0),
    latencyMs: Number(pickLatest(storagePerformance.latency.avg) ?? 0),
    throughputMBs: Number(pickLatest(storagePerformance.throughput.total) ?? 0),
    history,
  };
}

export function mapAlarmsByStorage(alarms: RawAlarmPayload[]): Record<string, number> {
  return alarms.reduce<Record<string, number>>((acc, alarm) => {
    const key = `${alarm.category}::${alarm.storage}`.toLowerCase();
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

export function flattenApiData(
  payload: RawApiDataResponse,
  options?: {
    performanceByCategory?: Record<string, Record<string, RawPerformanceHistoryItem>>;
    alarmsByCategory?: Record<string, Record<string, number>>;
  },
): StorageSystem[] {
  const flattened: StorageSystem[] = [];

  for (const [category, categoryData] of Object.entries(payload)) {
    const storages = categoryData?.storages ?? [];
    const categoryPerf = options?.performanceByCategory?.[category] ?? {};
    const categoryAlarms = options?.alarmsByCategory?.[category] ?? {};

    for (const storage of storages) {
      const pools = (storage.pools ?? []).map(mapPool);
      const controllers = (storage.controllers ?? []).map(mapController);
      const capacityTB = pools.reduce((sum, item) => sum + item.totalTb, 0);
      const usedTB = pools.reduce((sum, item) => sum + item.usedTb, 0);
      const freeTB = pools.reduce((sum, item) => sum + item.freeTb, 0);
      const subscribedTotalTB = pools.reduce((sum, item) => sum + item.subscribedTotalTb, 0);
      const subscribedUsedTB = pools.reduce((sum, item) => sum + item.subscribedUsedTb, 0);
      const subscribedFreeTB = pools.reduce((sum, item) => sum + item.subscribedFreeTb, 0);
      const lunsCount = pools.reduce((sum, item) => sum + item.lunsCount, 0);
      const storagePerf = categoryPerf[storage.name] ?? categoryPerf[storage.name.toLowerCase()];
      const performance = normalizeHistory(storagePerf);
      const alarmsKey = `${category}::${storage.name}`.toLowerCase();

      flattened.push({
        id: buildStorageId(category, storage.name),
        name: storage.name,
        esn: storage.esn ?? "N/A",
        model: storage.model ?? "Unknown",
        version: storage.version ?? "Unknown",
        ip: storage.ip ?? "N/A",
        category,
        categoryLabel: categoryLabel(category),
        health: normalizeStorageHealth(storage.health),
        capacityTB,
        usedTB,
        freeTB,
        subscribedTotalTB,
        subscribedUsedTB,
        subscribedFreeTB,
        poolsCount: pools.length,
        lunsCount,
        alerts: categoryAlarms[alarmsKey] ?? 0,
        iops: performance.iops,
        latencyMs: performance.latencyMs,
        throughputMBs: performance.throughputMBs,
        iopsHistory: performance.history,
        pools,
        controllers,
      });
    }
  }

  return flattened.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function normalizeStorageParamId(rawId: string | undefined): string {
  if (!rawId) {
    return "";
  }

  try {
    return decodeURIComponent(rawId);
  } catch {
    return rawId;
  }
}
