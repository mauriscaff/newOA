import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import { api } from "@/lib/api";
import type { PerformancePoint, RawHardwareHistoryResponse, RawPerformanceHistoryItem } from "@/lib/types";

function formatLabel(timestamp: string) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }

  return `${date.toLocaleDateString("pt-BR", { month: "2-digit", day: "2-digit" })} ${date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function getStorageHistoryEntry(
  history: Record<string, RawPerformanceHistoryItem>,
  storageName: string,
): RawPerformanceHistoryItem | undefined {
  return (
    history[storageName] ??
    history[storageName.toLowerCase()] ??
    Object.values(history).find((item) => item.name.toLowerCase() === storageName.toLowerCase())
  );
}

function aggregateCpuByTimestamp(hardwareHistory: RawHardwareHistoryResponse, storageName: string) {
  const buckets: Record<string, { sum: number; count: number }> = {};

  for (const entry of Object.values(hardwareHistory)) {
    if (entry.storage.toLowerCase() !== storageName.toLowerCase()) {
      continue;
    }

    entry.timestamps.forEach((timestamp, index) => {
      if (!buckets[timestamp]) {
        buckets[timestamp] = { sum: 0, count: 0 };
      }

      buckets[timestamp].sum += Number(entry.cpu[index] ?? 0);
      buckets[timestamp].count += 1;
    });
  }

  return Object.entries(buckets).reduce<Record<string, number>>((acc, [timestamp, bucket]) => {
    acc[timestamp] = bucket.count > 0 ? Number((bucket.sum / bucket.count).toFixed(1)) : 0;
    return acc;
  }, {});
}

// Seleciona um tamanho de bucket para chegar em ~150-250 pontos na tela.
// Amostras brutas vem a cada ~5s; sem downsample, 7 dias = ~120k pontos → virava "parede".
function bucketSizeMs(hours: number): number {
  if (hours <= 6) return 60 * 1000; // 1min → ate 360 pontos
  if (hours <= 24) return 5 * 60 * 1000; // 5min → ate 288 pontos
  if (hours <= 48) return 10 * 60 * 1000; // 10min → ate 288 pontos
  if (hours <= 168) return 60 * 60 * 1000; // 1h → ate 168 pontos (7d)
  if (hours <= 720) return 6 * 60 * 60 * 1000; // 6h → ate 120 pontos (30d)
  if (hours <= 2160) return 12 * 60 * 60 * 1000; // 12h → ate 180 pontos (90d)
  return 24 * 60 * 60 * 1000; // 1d → ate 180 pontos (180d)
}

type RawSample = {
  timestamp: string;
  iops: number;
  latency: number;
  throughput: number;
  cpu: number;
};

function downsampleSamples(samples: RawSample[], bucketMs: number): PerformancePoint[] {
  if (!samples.length) return [];

  type Bucket = {
    bucketStart: number;
    firstTs: string;
    iopsSum: number;
    iopsMin: number;
    iopsMax: number;
    latencySum: number;
    latencyMin: number;
    latencyMax: number;
    throughputSum: number;
    throughputMin: number;
    throughputMax: number;
    cpuSum: number;
    cpuMin: number;
    cpuMax: number;
    count: number;
  };

  const buckets = new Map<number, Bucket>();

  for (const sample of samples) {
    const ts = new Date(sample.timestamp).getTime();
    if (Number.isNaN(ts)) continue;

    const bucketStart = Math.floor(ts / bucketMs) * bucketMs;
    let bucket = buckets.get(bucketStart);
    if (!bucket) {
      bucket = {
        bucketStart,
        firstTs: sample.timestamp,
        iopsSum: 0,
        iopsMin: Infinity,
        iopsMax: -Infinity,
        latencySum: 0,
        latencyMin: Infinity,
        latencyMax: -Infinity,
        throughputSum: 0,
        throughputMin: Infinity,
        throughputMax: -Infinity,
        cpuSum: 0,
        cpuMin: Infinity,
        cpuMax: -Infinity,
        count: 0,
      };
      buckets.set(bucketStart, bucket);
    }

    bucket.iopsSum += sample.iops;
    if (sample.iops < bucket.iopsMin) bucket.iopsMin = sample.iops;
    if (sample.iops > bucket.iopsMax) bucket.iopsMax = sample.iops;
    bucket.latencySum += sample.latency;
    if (sample.latency < bucket.latencyMin) bucket.latencyMin = sample.latency;
    if (sample.latency > bucket.latencyMax) bucket.latencyMax = sample.latency;
    bucket.throughputSum += sample.throughput;
    if (sample.throughput < bucket.throughputMin) bucket.throughputMin = sample.throughput;
    if (sample.throughput > bucket.throughputMax) bucket.throughputMax = sample.throughput;
    bucket.cpuSum += sample.cpu;
    if (sample.cpu < bucket.cpuMin) bucket.cpuMin = sample.cpu;
    if (sample.cpu > bucket.cpuMax) bucket.cpuMax = sample.cpu;
    bucket.count += 1;
  }

  const round = (v: number, d = 2) => Number(v.toFixed(d));

  return Array.from(buckets.values())
    .sort((a, b) => a.bucketStart - b.bucketStart)
    .map((bucket) => {
      const n = bucket.count || 1;
      const bucketIsoTs = new Date(bucket.bucketStart).toISOString();
      return {
        timestamp: bucketIsoTs,
        label: formatLabel(bucketIsoTs),
        iops: round(bucket.iopsSum / n, 0),
        iopsMin: round(bucket.iopsMin, 0),
        iopsMax: round(bucket.iopsMax, 0),
        latency: round(bucket.latencySum / n),
        latencyMin: round(bucket.latencyMin),
        latencyMax: round(bucket.latencyMax),
        throughput: round(bucket.throughputSum / n),
        throughputMin: round(bucket.throughputMin),
        throughputMax: round(bucket.throughputMax),
        cpu: round(bucket.cpuSum / n, 1),
        cpuMin: round(bucket.cpuMin, 1),
        cpuMax: round(bucket.cpuMax, 1),
        samples: bucket.count,
      };
    });
}

async function loadPerformanceSeries(category: string, storageName: string, hours: number): Promise<PerformancePoint[]> {
  const [performanceHistory, hardwareHistory] = await Promise.all([
    api.getPerformanceHistory(category, hours, "storage", storageName),
    api.getHardwareHistory(category, hours).catch(() => ({} as RawHardwareHistoryResponse)),
  ]);

  const storageHistory = getStorageHistoryEntry(performanceHistory, storageName);
  const cpuByTimestamp = aggregateCpuByTimestamp(hardwareHistory, storageName);

  const rawSamples: RawSample[] = storageHistory?.timestamps?.length
    ? storageHistory.timestamps.map((timestamp, index) => ({
        timestamp,
        iops: Number(storageHistory.iops.total[index] ?? 0),
        latency: Number(storageHistory.latency.avg[index] ?? 0),
        throughput: Number(storageHistory.throughput.total[index] ?? 0),
        cpu: Number(cpuByTimestamp[timestamp] ?? 0),
      }))
    : Object.keys(cpuByTimestamp).map((timestamp) => ({
        timestamp,
        iops: 0,
        latency: 0,
        throughput: 0,
        cpu: cpuByTimestamp[timestamp] ?? 0,
      }));

  return downsampleSamples(rawSamples, bucketSizeMs(hours));
}

export function usePerformance(category: string | undefined, storage?: string) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["performance", category, storage],
    enabled: Boolean(category),
    queryFn: () => api.getPerformance(category as string, storage),
    refetchInterval: intervalMs,
  });
}

export function usePerformanceHistory(category: string | undefined, hours = 24, storage?: string) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["performance-history", category, hours, storage],
    enabled: Boolean(category),
    queryFn: () => api.getPerformanceHistory(category as string, hours, "storage", storage),
    refetchInterval: intervalMs,
  });
}

export function useStoragePerformanceSeries(category: string | undefined, storageName: string | undefined, hours = 24) {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["storage-performance-series", category, storageName, hours],
    enabled: Boolean(category && storageName),
    queryFn: () => loadPerformanceSeries(category as string, storageName as string, hours),
    refetchInterval: intervalMs,
  });
}

export function useHistoryStats() {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["history-stats"],
    queryFn: () => api.getHistoryStats(),
    refetchInterval: intervalMs,
    staleTime: 60_000,
  });
}
