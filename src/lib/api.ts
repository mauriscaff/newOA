import type {
  ApiErrorPayload,
  ApiHealth,
  BackendAvailability,
  RawAlarmsResponse,
  RawApiDataResponse,
  RawControllersResponse,
  RawHardwareHistoryResponse,
  RawHardwareDocsResponse,
  RawHardwareItemsResponse,
  RawHistoryStatsResponse,
  RawLunsResponse,
  RawPerformanceHistoryResponse,
  RawPerformanceResponse,
  RawStorageHostsResponse,
  RawStorageTopologyResponse,
} from "@/lib/types";

const DEFAULT_API_BASE_URL = import.meta.env.DEV ? "" : "http://localhost:5000";
export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? DEFAULT_API_BASE_URL).trim();

const DEFAULT_HEADERS = {
  "Content-Type": "application/json",
};

export class ApiError extends Error {
  status: number;
  statusText: string;
  url: string;
  payload?: ApiErrorPayload | string;

  constructor(message: string, args: { status: number; statusText: string; url: string; payload?: ApiErrorPayload | string }) {
    super(message);
    this.name = "ApiError";
    this.status = args.status;
    this.statusText = args.statusText;
    this.url = args.url;
    this.payload = args.payload;
  }
}

function isAbsoluteUrl(url: string) {
  return /^https?:\/\//i.test(url);
}

function buildUrl(path: string, query?: Record<string, string | number | undefined | null>) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = API_BASE_URL.replace(/\/+$/, "");
  const relativeBase = base ? `/${base.replace(/^\/+/, "")}` : "";

  const url = isAbsoluteUrl(base)
    ? new URL(normalizedPath, base.endsWith("/") ? base : `${base}/`)
    : new URL(`${relativeBase}${normalizedPath}`, typeof window !== "undefined" ? window.location.origin : "http://localhost");

  if (!query) {
    return url.toString();
  }

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }

    url.searchParams.set(key, String(value));
  }

  if (isAbsoluteUrl(base)) {
    return url.toString();
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

async function readPayload(response: Response): Promise<ApiErrorPayload | string | undefined> {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return (await response.json()) as ApiErrorPayload;
  }

  const text = await response.text();
  return text || undefined;
}

async function request<T>(
  path: string,
  init?: RequestInit,
  query?: Record<string, string | number | undefined | null>,
): Promise<T> {
  const url = buildUrl(path, query);

  const response = await fetch(url, {
    ...init,
    headers: {
      ...DEFAULT_HEADERS,
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const payload = await readPayload(response);
    throw new ApiError(`Request failed: ${response.status} ${response.statusText}`, {
      status: response.status,
      statusText: response.statusText,
      url,
      payload,
    });
  }

  if (response.status === 204) {
    return {} as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return (await response.text()) as T;
  }

  return (await response.json()) as T;
}

async function requestOptional<T>(
  path: string,
  init?: RequestInit,
  query?: Record<string, string | number | undefined | null>,
): Promise<BackendAvailability<T>> {
  try {
    const data = await request<T>(path, init, query);
    return {
      available: true,
      status: 200,
      data,
    };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 501)) {
      return {
        available: false,
        status: error.status,
      };
    }

    throw error;
  }
}

async function getHealth(): Promise<ApiHealth> {
  const startedAt = Date.now();

  try {
    const directHealth = await requestOptional<{ status?: string; message?: string }>("/api/health");

    if (directHealth.available) {
      return {
        status: "online",
        checkedAt: new Date().toISOString(),
        latencyMs: Date.now() - startedAt,
        source: "/api/health",
        detail: directHealth.data?.status ?? directHealth.data?.message,
      };
    }

    await request<RawHistoryStatsResponse>("/api/history/stats");

    return {
      status: "online",
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      source: "/api/history/stats",
      detail: "Health endpoint unavailable; fallback alive",
    };
  } catch (error) {
    const detail =
      error instanceof ApiError
        ? `${error.status} ${error.statusText}`
        : error instanceof Error
          ? error.message
          : "Unknown error";

    return {
      status: "offline",
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      source: "/api/health",
      detail,
    };
  }
}

export const api = {
  getData: () => request<RawApiDataResponse>("/api/data"),
  getHealth,
  getAlarms: (category?: string, storage?: string) =>
    request<RawAlarmsResponse>("/api/alarms", undefined, {
      category,
      storage,
    }),
  getControllers: (category?: string, storage?: string) =>
    request<RawControllersResponse>("/api/hardware/controllers", undefined, {
      category,
      storage,
    }),
  getLuns: (category: string) =>
    request<RawLunsResponse>("/api/luns", undefined, {
      category,
    }),
  getPerformance: (category: string, storage?: string) =>
    request<RawPerformanceResponse>("/api/performance", undefined, {
      category,
      storage,
    }),
  getPerformanceHistory: (category: string, hours = 24, type = "storage", storage?: string) =>
    request<RawPerformanceHistoryResponse>("/api/performance/history", undefined, {
      category,
      hours,
      type,
      storage,
    }),
  getHardwareHistory: (category: string, hours = 24) =>
    request<RawHardwareHistoryResponse>("/api/hardware/history", undefined, {
      category,
      hours,
    }),
  getEnclosures: (category?: string, storage?: string) =>
    request<RawHardwareItemsResponse>("/api/hardware/enclosures", undefined, {
      category,
      storage,
    }),
  getDisks: (category?: string, storage?: string) =>
    request<RawHardwareItemsResponse>("/api/hardware/disks", undefined, {
      category,
      storage,
    }),
  getInterfaceModules: (category?: string, storage?: string) =>
    request<RawHardwareItemsResponse>("/api/hardware/iom", undefined, {
      category,
      storage,
    }),
  getFans: (category?: string, storage?: string) =>
    request<RawHardwareItemsResponse>("/api/hardware/fans", undefined, {
      category,
      storage,
    }),
  getBbus: (category?: string, storage?: string) =>
    request<RawHardwareItemsResponse>("/api/hardware/bbu", undefined, {
      category,
      storage,
    }),
  getPowerModules: (category?: string, storage?: string) =>
    request<RawHardwareItemsResponse>("/api/hardware/power", undefined, {
      category,
      storage,
    }),
  getStorageTopology: (category?: string, storage?: string) =>
    request<RawStorageTopologyResponse>("/api/hardware/topology", undefined, {
      category,
      storage,
    }),
  getStorageHosts: (category: string, storage: string) =>
    request<RawStorageHostsResponse>("/api/storage/hosts", undefined, {
      category,
      storage,
    }),
  getHardwareDocsOptional: () =>
    requestOptional<RawHardwareDocsResponse>("/api/hardware/docs"),
  getHistoryStats: () => request<RawHistoryStatsResponse>("/api/history/stats"),
  collectNow: () => request<{ status: string; message: string }>("/api/collect", { method: "POST" }),
  getReportsOptional: () => requestOptional<unknown[]>("/api/reports"),
  getConfigOptional: () => requestOptional<Record<string, unknown>>("/api/config"),
};

export { request as apiRequest, requestOptional as apiRequestOptional };
