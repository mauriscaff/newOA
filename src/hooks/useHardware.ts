import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/context/AutoRefreshContext";
import {
  buildFallbackHardwareDocs,
  buildHardwareKpis,
  buildLocalHardwareDocs,
  buildStorageOptionsFromData,
  mapBackendHardwareDocs,
  mapGranularHardwareInventory,
} from "@/lib/hardware-adapters";
import { API_BASE_URL, ApiError, api, apiRequestOptional } from "@/lib/api";
import type {
  BackendAvailability,
  HardwareDocItem,
  HardwareEndpointAvailability,
  HardwareInventoryItem,
  HardwareStorageOption,
  RawControllersResponse,
  RawHardwareDocsResponse,
  RawHardwareItemsResponse,
  RawStorageTopologyResponse,
} from "@/lib/types";

type AvailabilityWithEndpoint<T> = BackendAvailability<T> & { endpoint?: string };

interface HardwareDataResult {
  inventory: HardwareInventoryItem[];
  storages: HardwareStorageOption[];
  docs: HardwareDocItem[];
  endpointAvailability: HardwareEndpointAvailability;
  refreshedAt: string;
}

async function requestOptionalFromPaths<T>(
  paths: string[],
  query?: Record<string, string | number | undefined | null>,
): Promise<AvailabilityWithEndpoint<T>> {
  let lastUnavailable: AvailabilityWithEndpoint<T> = {
    available: false,
    status: 404,
  };

  for (const path of paths) {
    try {
      const result = await apiRequestOptional<T>(path, undefined, query);
      if (result.available) {
        return {
          ...result,
          endpoint: path,
        };
      }

      lastUnavailable = {
        ...result,
        endpoint: path,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        lastUnavailable = {
          available: false,
          status: error.status,
          endpoint: path,
        };
        continue;
      }

      throw error;
    }
  }

  return lastUnavailable;
}

function mergeAvailability<T>(
  current: AvailabilityWithEndpoint<T>,
  next: AvailabilityWithEndpoint<T>,
): AvailabilityWithEndpoint<T> {
  if (current.available) {
    return current;
  }

  if (next.available) {
    return next;
  }

  if (!current.endpoint && next.endpoint) {
    return next;
  }

  return current;
}

async function fetchControllersOptional(category: string, storage: string): Promise<AvailabilityWithEndpoint<RawControllersResponse>> {
  try {
    const data = await api.getControllers(category, storage);
    return {
      available: true,
      status: 200,
      endpoint: "/api/hardware/controllers",
      data,
    };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 501)) {
      return {
        available: false,
        status: error.status,
        endpoint: "/api/hardware/controllers",
      };
    }

    return {
      available: false,
      status: error instanceof ApiError ? error.status : 500,
      endpoint: "/api/hardware/controllers",
    };
  }
}

async function loadHardwareData(): Promise<HardwareDataResult> {
  const rawData = await api.getData();
  const categories = Object.keys(rawData);
  const storages = buildStorageOptionsFromData(rawData);

  let enclosuresAvailability: AvailabilityWithEndpoint<RawHardwareItemsResponse> = { available: false };
  let disksAvailability: AvailabilityWithEndpoint<RawHardwareItemsResponse> = { available: false };
  let iomAvailability: AvailabilityWithEndpoint<RawHardwareItemsResponse> = { available: false };
  let controllersAvailability: AvailabilityWithEndpoint<RawControllersResponse> = { available: false };

  const inventory: HardwareInventoryItem[] = [];

  for (const storage of storages) {
    const query = { category: storage.category, storage: storage.storage };

    const [enclosuresResult, disksResult, iomResult, controllersResult] = await Promise.all([
      requestOptionalFromPaths<RawHardwareItemsResponse>(["/api/hardware/enclosures"], query),
      requestOptionalFromPaths<RawHardwareItemsResponse>(["/api/hardware/disks"], query),
      requestOptionalFromPaths<RawHardwareItemsResponse>(["/api/hardware/iom"], query),
      fetchControllersOptional(storage.category, storage.storage),
    ]);

    enclosuresAvailability = mergeAvailability(enclosuresAvailability, enclosuresResult);
    disksAvailability = mergeAvailability(disksAvailability, disksResult);
    iomAvailability = mergeAvailability(iomAvailability, iomResult);
    controllersAvailability = mergeAvailability(controllersAvailability, controllersResult);

    inventory.push(
      ...mapGranularHardwareInventory({
        category: storage.category,
        storage: storage.storage,
        enclosures: enclosuresResult.available ? enclosuresResult.data?.items ?? [] : [],
        disks: disksResult.available ? disksResult.data?.items ?? [] : [],
        iom: iomResult.available ? iomResult.data?.items ?? [] : [],
        controllers: controllersResult.available
          ? (controllersResult.data?.controllers ?? []).filter((item) =>
              String(item.storage ?? storage.storage).toLowerCase() === storage.storage.toLowerCase(),
            )
          : [],
      }),
    );
  }

  const docsAvailability = await requestOptionalFromPaths<RawHardwareDocsResponse>([
    "/api/hardware/docs",
    "/api/docs/hardware",
  ]);

  const firstStorage = storages[0];
  const topologyAvailability = firstStorage
    ? await requestOptionalFromPaths<RawStorageTopologyResponse>([
        "/api/hardware/topology",
      ], {
        category: firstStorage.category,
        storage: firstStorage.storage,
      })
    : { available: false, status: 404, endpoint: "/api/hardware/topology" };

  const backendDocs = docsAvailability.available
    ? mapBackendHardwareDocs(docsAvailability.data, API_BASE_URL)
    : [];

  const localDocs = buildLocalHardwareDocs(API_BASE_URL);
  const fallbackDocs = buildFallbackHardwareDocs(API_BASE_URL, categories);

  const docs = [
    ...localDocs,
    ...backendDocs,
    ...fallbackDocs,
  ].filter((doc, index, list) => list.findIndex((item) => item.url === doc.url) === index);

  return {
    inventory,
    storages,
    docs,
    endpointAvailability: {
      enclosures: enclosuresAvailability,
      disks: disksAvailability,
      iom: iomAvailability,
      controllers: controllersAvailability,
      topology: topologyAvailability,
      docs: docsAvailability,
    },
    refreshedAt: new Date().toISOString(),
  };
}

export function useHardwareData() {
  const { intervalMs } = useAutoRefresh();

  return useQuery({
    queryKey: ["hardware-data"],
    queryFn: loadHardwareData,
    refetchInterval: intervalMs,
    staleTime: 10_000,
    select: (data) => ({
      ...data,
      kpis: buildHardwareKpis(data.inventory),
    }),
  });
}
