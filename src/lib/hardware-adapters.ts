import type {
  HardwareDocItem,
  HardwareInventoryItem,
  HardwareKpi,
  HardwareKind,
  HardwareStorageOption,
  RawApiDataResponse,
  RawControllerPayload,
  RawHardwareDocPayload,
  RawHardwareDocsResponse,
  RawHardwareInventoryRecord,
} from "@/lib/types";
import { LOCAL_HARDWARE_DOCS } from "@/lib/local-docs";

const HARDWARE_KIND_ORDER: HardwareKind[] = ["enclosures", "controllers", "disks", "iom"];

function toText(value: unknown, fallback = "") {
  if (value === undefined || value === null) {
    return fallback;
  }
  return String(value);
}

function toNumber(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return undefined;
  }
  return numeric;
}

function toKindLabel(kind: HardwareKind) {
  if (kind === "enclosures") {
    return "Enclosures";
  }
  if (kind === "controllers") {
    return "Controllers";
  }
  if (kind === "disks") {
    return "Disks";
  }
  return "Interface Modules";
}

function normalizeHealthLabel(rawLabel: unknown, rawCode: unknown) {
  const label = toText(rawLabel).trim();
  if (label) {
    return label;
  }

  const code = toText(rawCode).trim();
  if (code === "1" || code === "27") {
    return "Normal";
  }
  if (code === "2") {
    return "Warning";
  }
  if (code === "3" || code === "4") {
    return "Critical";
  }

  return "Unknown";
}

function normalizeRunningLabel(rawLabel: unknown, rawCode: unknown) {
  const label = toText(rawLabel).trim();
  if (label) {
    return label;
  }

  const code = toText(rawCode).trim();
  if (code === "27" || code === "1") {
    return "Online";
  }
  if (code === "28") {
    return "Offline";
  }

  return "Unknown";
}

function isFaultyHealth(healthLabel: string, rawCode?: unknown) {
  const normalized = healthLabel.trim().toLowerCase();
  const code = toText(rawCode).trim();

  if (code === "1" || code === "27") {
    return false;
  }

  if (
    normalized.includes("normal") ||
    normalized.includes("healthy") ||
    normalized.includes("online") ||
    normalized.includes("ok")
  ) {
    return false;
  }

  if (
    normalized.includes("warning") ||
    normalized.includes("critical") ||
    normalized.includes("fault") ||
    normalized.includes("error") ||
    normalized.includes("alarm") ||
    normalized.includes("offline")
  ) {
    return true;
  }

  return false;
}

function mapRecordToInventoryItem(args: {
  kind: HardwareKind;
  category: string;
  storage: string;
  record: RawHardwareInventoryRecord;
  index: number;
}): HardwareInventoryItem {
  const { kind, category, storage, record, index } = args;

  const healthCode = record.health ?? record.HEALTHSTATUS;
  const runningCode = record.status ?? record.running_status ?? record.RUNNINGSTATUS;
  const healthLabel = normalizeHealthLabel(record.health_name, healthCode);
  const runningLabel = normalizeRunningLabel(record.status_name, runningCode);
  const tempRaw = toNumber(record.temperature ?? record.temp ?? record.TEMPERATURE);

  const temperatureC =
    tempRaw !== undefined && tempRaw >= 0 && tempRaw <= 120
      ? tempRaw
      : undefined;

  const id =
    toText(record.id) ||
    toText(record.ID) ||
    `${kind}:${category}:${storage}:${index}`;

  const model = toText(record.model ?? record.MODEL) || undefined;
  const serial = toText(record.serial ?? record.SN ?? record.SERIALNUMBER) || undefined;

  let type = toText(record.type ?? record.kind);
  if (!type) {
    if (kind === "enclosures") {
      type = "Enclosure";
    } else if (kind === "controllers") {
      type = "Controller";
    } else if (kind === "disks") {
      type = "Disk";
    } else {
      type = "Interface Module";
    }
  }

  return {
    id,
    kind,
    storage,
    category,
    name: toText(record.name ?? record.NAME, id),
    type,
    healthLabel,
    healthCode: toText(healthCode) || undefined,
    runningLabel,
    runningCode: toText(runningCode) || undefined,
    model,
    temperatureC,
    serial,
    location: toText(record.location ?? record.LOCATION) || undefined,
    isFaulty: isFaultyHealth(healthLabel, healthCode),
    source: "backend",
    details: record,
  };
}

export function mapGranularHardwareInventory(args: {
  category: string;
  storage: string;
  enclosures: RawHardwareInventoryRecord[];
  disks: RawHardwareInventoryRecord[];
  iom: RawHardwareInventoryRecord[];
  controllers: RawControllerPayload[];
}) {
  const result: HardwareInventoryItem[] = [];

  args.enclosures.forEach((record, index) => {
    result.push(mapRecordToInventoryItem({ kind: "enclosures", category: args.category, storage: args.storage, record, index }));
  });

  args.controllers.forEach((controller, index) => {
    const record: RawHardwareInventoryRecord = {
      id: controller.id,
      name: controller.name,
      model: controller.model,
      location: controller.location,
      health: controller.health,
      status: controller.running_status ?? controller.status,
      temperature: controller.temperature ?? controller.temp,
      category: args.category,
      storage: args.storage,
      type: "Controller",
      serial: controller.serial,
    };
    result.push(mapRecordToInventoryItem({ kind: "controllers", category: args.category, storage: args.storage, record, index }));
  });

  args.disks.forEach((record, index) => {
    result.push(mapRecordToInventoryItem({ kind: "disks", category: args.category, storage: args.storage, record, index }));
  });

  args.iom.forEach((record, index) => {
    result.push(mapRecordToInventoryItem({ kind: "iom", category: args.category, storage: args.storage, record, index }));
  });

  return result;
}

export function buildHardwareKpis(items: HardwareInventoryItem[]): HardwareKpi[] {
  return HARDWARE_KIND_ORDER.map((kind) => {
    const records = items.filter((item) => item.kind === kind);
    const faulty = records.filter((item) => item.isFaulty).length;
    const healthy = records.length - faulty;

    return {
      kind,
      label: toKindLabel(kind),
      total: records.length,
      healthy,
      faulty,
    };
  });
}

function bytesToLabel(bytesRaw: unknown) {
  const bytes = toNumber(bytesRaw);
  if (bytes === undefined || bytes <= 0) {
    return undefined;
  }

  const mb = bytes / (1024 * 1024);
  if (mb < 1024) {
    return `${mb.toFixed(1)} MB`;
  }

  const gb = mb / 1024;
  if (gb < 1024) {
    return `${gb.toFixed(2)} GB`;
  }

  return `${(gb / 1024).toFixed(2)} TB`;
}

function toAbsoluteUrl(pathOrUrl: string, apiBaseUrl: string) {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }

  if (pathOrUrl.startsWith("/")) {
    const base = apiBaseUrl.replace(/\/+$/, "");
    if (!base) {
      return pathOrUrl;
    }
    return `${base}${pathOrUrl}`;
  }

  return pathOrUrl;
}

export function mapBackendHardwareDocs(
  payload: RawHardwareDocsResponse | undefined,
  apiBaseUrl: string,
): HardwareDocItem[] {
  if (!payload) {
    return [];
  }

  const records: RawHardwareDocPayload[] = Array.isArray(payload.docs)
    ? payload.docs
    : Array.isArray(payload.items)
      ? payload.items
      : [];

  return records
    .map((record, index) => {
      const path = toText(record.url || record.path);
      if (!path) {
        return null;
      }

      return {
        id: toText(record.id, `backend-doc-${index}`),
        title: toText(record.title || record.name, `Documento ${index + 1}`),
        description: toText(record.description, "Documento de hardware"),
        url: toAbsoluteUrl(path, apiBaseUrl),
        sizeLabel: bytesToLabel(record.size_bytes ?? record.size),
        updatedAt: toText(record.updated_at) || undefined,
        source: "backend",
      } as HardwareDocItem;
    })
    .filter((item): item is HardwareDocItem => item !== null);
}

export function buildFallbackHardwareDocs(
  apiBaseUrl: string,
  categories: string[],
): HardwareDocItem[] {
  const docs: HardwareDocItem[] = [];
  const list = categories.length ? categories : ["virtualizacao", "banco_dados"];

  list.forEach((category) => {
    [
      { format: "json", label: "JSON", days: 7 },
      { format: "csv", label: "CSV", days: 30 },
    ].forEach((item) => {
      docs.push({
        id: `fallback-${category}-${item.format}-${item.days}`,
        title: `Export ${item.label} - ${category}`,
        description: `Exportacao historica de ${item.days} dias para ${category}.`,
        url: toAbsoluteUrl(`/api/export/${item.format}?category=${encodeURIComponent(category)}&days=${item.days}`, apiBaseUrl),
        source: "fallback",
      });
    });
  });

  return docs;
}

export function buildLocalHardwareDocs(apiBaseUrl: string): HardwareDocItem[] {
  return LOCAL_HARDWARE_DOCS.map((doc, index) => {
    const encodedFileName = doc.fileName
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");

    return {
      id: `local-doc-${index}`,
      title: doc.title,
      description: doc.description,
      url: toAbsoluteUrl(`/docs/${encodedFileName}`, apiBaseUrl),
      sizeLabel: bytesToLabel(doc.sizeBytes),
      source: "local",
    };
  });
}

export function buildStorageOptionsFromData(rawData: RawApiDataResponse | undefined) {
  if (!rawData) {
    return [];
  }

  const storages: HardwareStorageOption[] = [];

  for (const [category, payload] of Object.entries(rawData)) {
    for (const storage of payload.storages ?? []) {
      storages.push({
        storage: storage.name,
        category,
        model: storage.model,
        esn: storage.esn,
      });
    }
  }

  return storages.sort((left, right) => left.storage.localeCompare(right.storage, "pt-BR"));
}
