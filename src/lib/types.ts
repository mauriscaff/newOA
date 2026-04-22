export type StorageHealth = "healthy" | "warning" | "critical" | "offline";

export type ApiHealthStatus = "online" | "offline" | "checking";

export type StorageCategory = "virtualizacao" | "banco_dados" | string;
export type HardwareKind = "enclosures" | "controllers" | "disks" | "iom";
export type HardwareDataSource = "backend" | "derived" | "fallback" | "local";
export type TopologyErrorKind = "enclosures" | "disks" | "iom" | "fans" | "bbu" | "power";

export interface StorageHistoryPoint {
  t: string;
  v: number;
}

export interface StorageLun {
  id: string;
  name: string;
  wwn: string;
  capacityTb: number;
  alloccapacityTb: number;
  usagePercent: number;
  health: string;
  healthName: string;
  status: string;
  statusName: string;
  allocType: string;
  allocTypeName: string;
  poolId: string;
  poolName: string;
}

export interface StoragePool {
  id: string;
  name: string;
  totalTb: number;
  usedTb: number;
  freeTb: number;
  usagePercent: number;
  subscribedTotalTb: number;
  subscribedUsedTb: number;
  subscribedFreeTb: number;
  subscriptionPercent: number;
  health?: string;
  status?: string;
  compression?: number;
  deduplication?: number;
  reduction?: number;
  lunsCount: number;
  luns: StorageLun[];
}

export interface StorageController {
  id: string;
  name: string;
  model?: string;
  location?: string;
  cpuUsage: number;
  memoryUsage: number;
  temperature?: number;
  health: string;
  status: string;
  biosVersion?: string;
}

export interface StorageSystem {
  id: string;
  name: string;
  esn: string;
  model: string;
  version: string;
  ip: string;
  category: StorageCategory;
  categoryLabel: string;
  health: StorageHealth;
  capacityTB: number;
  usedTB: number;
  freeTB: number;
  subscribedTotalTB: number;
  subscribedUsedTB: number;
  subscribedFreeTB: number;
  poolsCount: number;
  lunsCount: number;
  alerts: number;
  iops: number;
  latencyMs: number;
  throughputMBs: number;
  iopsHistory: StorageHistoryPoint[];
  pools: StoragePool[];
  controllers: StorageController[];
}

export interface ApiHealth {
  status: ApiHealthStatus;
  checkedAt: string;
  latencyMs?: number;
  source: string;
  detail?: string;
}

export interface BackendAvailability<T> {
  available: boolean;
  status?: number;
  data?: T;
}

export interface ApiErrorPayload {
  error?: string;
  [key: string]: unknown;
}

export interface RawApiDataResponse {
  [category: string]: RawCategoryPayload;
}

export interface RawCategoryPayload {
  storages: RawStoragePayload[];
  totals: RawCategoryTotalsPayload;
}

export interface RawCategoryTotalsPayload {
  capacity: number;
  used: number;
  free: number;
  pools: number;
  luns: number;
  subscribed_total: number;
  subscribed_used: number;
  subscribed_free: number;
  available_to_allocate?: number;
}

export interface RawStoragePayload {
  name: string;
  esn?: string;
  model?: string;
  version?: string;
  health?: string;
  ip?: string;
  pools?: RawPoolPayload[];
  controllers?: RawControllerPayload[];
}

export interface RawPoolPayload {
  id: string;
  name: string;
  total: number;
  used: number;
  free: number;
  percent: number;
  subscribed_total: number;
  subscribed_used: number;
  subscribed_free: number;
  subscription_percent: number;
  health?: string;
  status?: string;
  compression?: number;
  deduplication?: number;
  reduction?: number;
  luns?: RawLunPayload[];
  luns_count?: number;
}

export interface RawLunPayload {
  id: string;
  name: string;
  wwn?: string;
  capacity?: number;
  alloccapacity?: number;
  capacity_tb?: number;
  alloccapacity_tb?: number;
  percent?: number;
  health?: string;
  health_name?: string;
  status?: string;
  status_name?: string;
  alloctype?: string;
  alloctype_name?: string;
  host_ids?: string[];
  host_names?: string[];
  host_count?: number;
}

export type HostConnectivity = "fc" | "iscsi" | "mixed" | "none";

export interface RawStorageHostPayload {
  id: string;
  name: string;
  os_type: string;
  running_status: string;
  connectivity: HostConnectivity;
  fc_initiators: string[];
  iscsi_initiators: string[];
  lun_ids: string[];
  lun_count: number;
}

export interface RawStorageHostsResponse {
  category: string;
  storage: string;
  hosts: RawStorageHostPayload[];
  lun_to_hosts: Record<string, string[]>;
  host_count: number;
  errors?: Record<string, string>;
  error?: string;
}

export interface RawControllerPayload {
  id?: string;
  name?: string;
  storage?: string;
  category?: string;
  model?: string;
  location?: string;
  cpu?: number;
  cpu_usage?: number | string;
  cpu_info?: string;
  memory?: number;
  memory_usage?: number | string;
  memory_total_gb?: number;
  temp?: number;
  temperature?: number | string;
  health?: string;
  status?: string;
  running_status?: string;
  bios_version?: string;
  bmc_version?: string;
  software_version?: string;
  logic_version?: string;
  pcb_version?: string;
  ses_version?: string;
  board_model?: string;
  sn?: string;
  serial?: string;
  barcode?: string;
  is_master?: boolean;
  role?: string;
  voltage?: string;
  dirty_data_rate?: string | number;
  parent_id?: string;
}

export interface RawAlarmsResponse {
  alarms: RawAlarmPayload[];
  count: number;
  error?: string;
}

export interface RawAlarmPayload {
  storage: string | number;
  category: string | number;
  alarm_id: string | number;
  alarm_name: string;
  level: string | number;
  level_name: string;
  location: string;
  description: string;
  suggestion: string;
  start_time: string | number;
  sequence: string | number;
}

export interface RawControllersResponse {
  controllers: RawControllerPayload[];
  count: number;
  error?: string;
}

export interface RawLunsResponse {
  storages: Array<{
    name: string;
    pools: RawPoolPayload[];
  }>;
  error?: string;
}

export interface RawPerformanceResponse {
  category: string;
  storages: Array<{
    name: string;
    controllers: RawControllerPayload[];
    totals: {
      cpu_avg: number;
      memory_avg: number;
    };
  }>;
  totals: {
    cpu_avg: number;
    memory_avg: number;
    controller_count: number;
  };
  error?: string;
}

export interface RawPerformanceHistoryItem {
  name: string;
  timestamps: string[];
  iops: {
    read: number[];
    write: number[];
    total: number[];
  };
  throughput: {
    read: number[];
    write: number[];
    total: number[];
  };
  latency: {
    read: number[];
    write: number[];
    avg: number[];
  };
}

export interface RawPerformanceHistoryResponse {
  [storageName: string]: RawPerformanceHistoryItem;
}

export interface RawHardwareHistoryResponse {
  [key: string]: {
    storage: string;
    id: string;
    name: string;
    timestamps: string[];
    cpu: number[];
    memory: number[];
  };
}

export interface RawHardwareInventoryRecord {
  id?: string | number;
  name?: string;
  type?: string;
  kind?: string;
  storage?: string;
  category?: string;
  health?: string | number;
  health_name?: string;
  status?: string | number;
  status_name?: string;
  model?: string;
  temperature?: string | number;
  temp?: string | number;
  serial?: string;
  location?: string;
  [key: string]: unknown;
}

export interface RawHardwareInventoryResponse {
  items?: RawHardwareInventoryRecord[];
  enclosures?: RawHardwareInventoryRecord[];
  controllers?: RawHardwareInventoryRecord[];
  disks?: RawHardwareInventoryRecord[];
  iom?: RawHardwareInventoryRecord[];
  interface_modules?: RawHardwareInventoryRecord[];
  count?: number;
  error?: string;
}

export interface RawHardwareItemsResponse {
  category: string;
  storage: string;
  items: RawHardwareInventoryRecord[];
  count?: number;
  error?: string;
}

export interface RawTopologyDisk {
  id: string;
  slot?: number | null;
  capacity_tb?: number;
  health?: string;
  running?: string;
  model?: string;
  serial?: string;
  disk_type?: string;
  location?: string;
  parent_id?: string;
  enclosure_name?: string;
}

export interface RawTopologyController {
  id: string;
  name?: string;
  side?: string;
  health?: string;
  running?: string;
  cpu?: number;
  memory?: number;
  temperature_c?: number | null;
  model?: string;
  enclosure_name?: string;
}

export interface RawTopologyIOM {
  id: string;
  name?: string;
  side?: string | null;
  index?: number | null;
  health?: string;
  running?: string;
  model?: string;
  location?: string;
  parent_id?: string;
  enclosure_name?: string;
}

export interface RawTopologyFan {
  id: string;
  location?: string;
  health?: string;
  running?: string;
  parent_id?: string;
  enclosure_name?: string;
}

export interface RawTopologyBBU {
  id: string;
  location?: string;
  health?: string;
  running?: string;
  remain_life_days?: number | null;
  parent_id?: string;
  enclosure_name?: string;
}

export interface RawTopologyPowerModule {
  id: string;
  location?: string;
  health?: string;
  running?: string;
  model?: string;
  parent_id?: string;
  enclosure_name?: string;
}

export interface RawEnclosurePayload {
  id: string;
  name: string;
  type: "controller" | "disk" | string;
  model?: string;
  health?: string;
  running?: string;
  temperature_c?: number | null;
  serial?: string;
  slot_count?: number;
  children: {
    disks: RawTopologyDisk[];
    controllers: RawTopologyController[];
    iom: RawTopologyIOM[];
    fans: RawTopologyFan[];
    bbu: RawTopologyBBU[];
    power_modules: RawTopologyPowerModule[];
  };
}

export interface RawStorageTopologyResponse {
  category: string;
  storage: string;
  enclosures: RawEnclosurePayload[];
  orphan_disks: RawTopologyDisk[];
  errors: Record<TopologyErrorKind, string | null>;
  error?: string;
}

export interface RawHardwareDocPayload {
  id?: string | number;
  title?: string;
  name?: string;
  description?: string;
  url?: string;
  path?: string;
  size?: number | string;
  size_bytes?: number | string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface RawHardwareDocsResponse {
  docs?: RawHardwareDocPayload[];
  items?: RawHardwareDocPayload[];
  count?: number;
  error?: string;
}

export interface HardwareInventoryItem {
  id: string;
  kind: HardwareKind;
  storage: string;
  category: string;
  name: string;
  type: string;
  healthLabel: string;
  healthCode?: string;
  runningLabel?: string;
  runningCode?: string;
  model?: string;
  temperatureC?: number;
  serial?: string;
  location?: string;
  isFaulty: boolean;
  source: HardwareDataSource;
  details?: Record<string, unknown>;
}

export interface HardwareStorageOption {
  storage: string;
  category: string;
  model?: string;
  esn?: string;
}

export interface HardwareKpi {
  kind: HardwareKind;
  label: string;
  total: number;
  healthy: number;
  faulty: number;
}

export interface HardwareSlotItem {
  slot: number;
  label: string;
  status: "healthy" | "faulty" | "empty";
  inventoryId?: string;
}

export interface PhysicalDisk {
  id: string;
  slot: number | null;
  capacityTb: number;
  health: string;
  running: string;
  model: string;
  serial: string;
  diskType: string;
  location: string;
  parentId: string;
  enclosureName: string;
}

export interface TopologyController {
  id: string;
  name: string;
  side: "A" | "B" | "";
  health: string;
  running: string;
  cpu: number;
  memory: number;
  temperatureC: number | null;
  model: string;
  enclosureName: string;
}

export interface InterfaceModule {
  id: string;
  name: string;
  side: "A" | "B" | "";
  index: number | null;
  health: string;
  running: string;
  model: string;
  location: string;
  parentId: string;
  enclosureName: string;
}

export interface Fan {
  id: string;
  location: string;
  health: string;
  running: string;
  parentId: string;
  enclosureName: string;
}

export interface BBU {
  id: string;
  location: string;
  health: string;
  running: string;
  remainLifeDays: number | null;
  parentId: string;
  enclosureName: string;
}

export interface PowerModule {
  id: string;
  location: string;
  health: string;
  running: string;
  model: string;
  parentId: string;
  enclosureName: string;
}

export interface EnclosureDetail {
  id: string;
  name: string;
  type: "controller" | "disk" | string;
  model: string;
  health: string;
  running: string;
  temperatureC: number | null;
  serial: string;
  slotCount: number;
  children: {
    disks: PhysicalDisk[];
    controllers: TopologyController[];
    iom: InterfaceModule[];
    fans: Fan[];
    bbu: BBU[];
    powerModules: PowerModule[];
  };
}

export interface StorageTopology {
  category: string;
  storage: string;
  enclosures: EnclosureDetail[];
  orphanDisks: PhysicalDisk[];
  errors: Record<TopologyErrorKind, string | null>;
}

export type TreeNodeKind =
  | "storage-root"
  | "group-controller-enclosures"
  | "group-disk-enclosures"
  | "group-orphan-disks"
  | "enclosure"
  | "enclosure-front"
  | "enclosure-rear"
  | "controller"
  | "iom"
  | "fan-group"
  | "bbu-group"
  | "power-group"
  | "disk";

export interface TreeNode {
  id: string;
  kind: TreeNodeKind;
  label: string;
  badge?: string;
  expandable?: boolean;
  defaultExpanded?: boolean;
  children?: TreeNode[];
  payload?: {
    enclosureId?: string;
    side?: "front" | "rear";
    itemId?: string;
    groupKind?: "fans" | "bbu" | "power";
  };
}

export interface ViewerSlot {
  id: string;
  label: string;
  sublabel?: string;
  status: "healthy" | "warning" | "critical" | "empty";
  treeNodeId?: string;
}

export interface TreeNodeDetail {
  title: string;
  fields: Array<{ label: string; value: string }>;
}

export interface HardwareDocItem {
  id: string;
  title: string;
  description: string;
  url: string;
  sizeLabel?: string;
  updatedAt?: string;
  source: HardwareDataSource;
}

export interface HardwareEndpointAvailability {
  enclosures: BackendAvailability<RawHardwareItemsResponse> & { endpoint?: string };
  disks: BackendAvailability<RawHardwareItemsResponse> & { endpoint?: string };
  iom: BackendAvailability<RawHardwareItemsResponse> & { endpoint?: string };
  controllers: BackendAvailability<RawControllersResponse> & { endpoint?: string };
  topology: BackendAvailability<RawStorageTopologyResponse> & { endpoint?: string };
  docs: BackendAvailability<RawHardwareDocsResponse> & { endpoint?: string };
}

export interface RawHistoryStatsResponse {
  total_records: number;
  oldest_record: string | null;
  newest_record: string | null;
  categories: Record<
    string,
    {
      records: number;
      oldest: string;
      newest: string;
    }
  >;
  database_size_bytes: number;
  database_size_mb: number;
  error?: string;
}

export interface PerformancePoint {
  timestamp: string;
  label: string;
  // Valor medio do bucket (ou amostra bruta quando nao ha downsample).
  iops: number;
  latency: number;
  throughput: number;
  cpu: number;
  // Envelope min/max do bucket — usado para renderizar a faixa de variacao.
  iopsMin: number;
  iopsMax: number;
  latencyMin: number;
  latencyMax: number;
  throughputMin: number;
  throughputMax: number;
  cpuMin: number;
  cpuMax: number;
  // Quantidade de amostras agregadas neste ponto.
  samples: number;
}

export const storageHealthLabel: Record<StorageHealth, string> = {
  healthy: "Saudavel",
  warning: "Atencao",
  critical: "Critico",
  offline: "Offline",
};
