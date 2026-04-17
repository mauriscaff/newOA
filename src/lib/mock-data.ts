// Mock data for dev — will be replaced by API calls in fase 4
export type StorageHealth = "healthy" | "warning" | "critical" | "offline";

export interface StorageSystem {
  id: string;
  name: string;
  model: string;
  ip: string;
  health: StorageHealth;
  capacityTB: number;
  usedTB: number;
  iops: number;
  latencyMs: number;
  throughputMBs: number;
  alerts: number;
  iopsHistory: { t: string; v: number }[];
}

const makeHistory = (base: number, variance: number) =>
  Array.from({ length: 24 }, (_, i) => ({
    t: `${String(i).padStart(2, "0")}:00`,
    v: Math.max(0, Math.round(base + (Math.sin(i / 2) + Math.random() - 0.5) * variance)),
  }));

export const MOCK_STORAGES: StorageSystem[] = [
  {
    id: "stg-001",
    name: "OCEANSTOR-PROD-01",
    model: "Dorado 5000 V6",
    ip: "10.10.20.11",
    health: "healthy",
    capacityTB: 184,
    usedTB: 112,
    iops: 48230,
    latencyMs: 0.42,
    throughputMBs: 2840,
    alerts: 0,
    iopsHistory: makeHistory(45000, 9000),
  },
  {
    id: "stg-002",
    name: "OCEANSTOR-PROD-02",
    model: "Dorado 5000 V6",
    ip: "10.10.20.12",
    health: "warning",
    capacityTB: 184,
    usedTB: 158,
    iops: 62100,
    latencyMs: 0.81,
    throughputMBs: 3120,
    alerts: 3,
    iopsHistory: makeHistory(60000, 12000),
  },
  {
    id: "stg-003",
    name: "OCEANSTOR-DR-01",
    model: "Dorado 3000 V6",
    ip: "10.20.30.11",
    health: "healthy",
    capacityTB: 96,
    usedTB: 41,
    iops: 12400,
    latencyMs: 0.55,
    throughputMBs: 980,
    alerts: 0,
    iopsHistory: makeHistory(12000, 3000),
  },
  {
    id: "stg-004",
    name: "OCEANSTOR-LAB-01",
    model: "Dorado 3000 V6",
    ip: "10.30.40.11",
    health: "critical",
    capacityTB: 48,
    usedTB: 46,
    iops: 8800,
    latencyMs: 2.4,
    throughputMBs: 410,
    alerts: 7,
    iopsHistory: makeHistory(9000, 4000),
  },
  {
    id: "stg-005",
    name: "OCEANSTOR-ARCH-01",
    model: "OceanStor 5300 V5",
    ip: "10.40.50.11",
    health: "offline",
    capacityTB: 240,
    usedTB: 0,
    iops: 0,
    latencyMs: 0,
    throughputMBs: 0,
    alerts: 1,
    iopsHistory: makeHistory(0, 0),
  },
];

export const healthLabel: Record<StorageHealth, string> = {
  healthy: "Saudável",
  warning: "Atenção",
  critical: "Crítico",
  offline: "Offline",
};
