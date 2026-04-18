import type {
  BBU,
  EnclosureDetail,
  Fan,
  InterfaceModule,
  PhysicalDisk,
  PowerModule,
  RawEnclosurePayload,
  RawStorageTopologyResponse,
  RawTopologyBBU,
  RawTopologyController,
  RawTopologyDisk,
  RawTopologyFan,
  RawTopologyIOM,
  RawTopologyPowerModule,
  StorageTopology,
  TopologyController,
  TreeNode,
  TreeNodeDetail,
  ViewerSlot,
} from "@/lib/types";

interface TopologySelectionContext {
  enclosure?: EnclosureDetail;
  disk?: PhysicalDisk;
  controller?: TopologyController;
  iom?: InterfaceModule;
}

function toText(value: unknown, fallback = "") {
  if (value === undefined || value === null) {
    return fallback;
  }
  return String(value);
}

function toNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return parsed;
}

function normalizeTemperature(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return null;
  }
  if (numeric < 0 || numeric > 120) {
    return null;
  }
  return numeric;
}

function mapDisk(raw: RawTopologyDisk): PhysicalDisk {
  return {
    id: toText(raw.id),
    slot: raw.slot === null || raw.slot === undefined ? null : toNumber(raw.slot, 0),
    capacityTb: toNumber(raw.capacity_tb, 0),
    health: toText(raw.health, "Unknown"),
    running: toText(raw.running, "Unknown"),
    model: toText(raw.model),
    serial: toText(raw.serial),
    diskType: toText(raw.disk_type),
    location: toText(raw.location),
    parentId: toText(raw.parent_id),
    enclosureName: toText(raw.enclosure_name),
  };
}

function mapController(raw: RawTopologyController): TopologyController {
  const sideRaw = toText(raw.side).toUpperCase();
  const side = sideRaw === "A" || sideRaw === "B" ? sideRaw : "";

  return {
    id: toText(raw.id),
    name: toText(raw.name || raw.id),
    side,
    health: toText(raw.health, "Unknown"),
    running: toText(raw.running, "Unknown"),
    cpu: toNumber(raw.cpu, 0),
    memory: toNumber(raw.memory, 0),
    temperatureC: normalizeTemperature(raw.temperature_c),
    model: toText(raw.model),
    enclosureName: toText(raw.enclosure_name),
  };
}

function mapIom(raw: RawTopologyIOM): InterfaceModule {
  const sideRaw = toText(raw.side).toUpperCase();
  const side = sideRaw === "A" || sideRaw === "B" ? sideRaw : "";
  const index = raw.index === null || raw.index === undefined ? null : toNumber(raw.index, 0);

  return {
    id: toText(raw.id),
    name: toText(raw.name || raw.id),
    side,
    index,
    health: toText(raw.health, "Unknown"),
    running: toText(raw.running, "Unknown"),
    model: toText(raw.model),
    location: toText(raw.location),
    parentId: toText(raw.parent_id),
    enclosureName: toText(raw.enclosure_name),
  };
}

function mapFan(raw: RawTopologyFan): Fan {
  return {
    id: toText(raw.id),
    location: toText(raw.location),
    health: toText(raw.health, "Unknown"),
    running: toText(raw.running, "Unknown"),
    parentId: toText(raw.parent_id),
    enclosureName: toText(raw.enclosure_name),
  };
}

function mapBbu(raw: RawTopologyBBU): BBU {
  return {
    id: toText(raw.id),
    location: toText(raw.location),
    health: toText(raw.health, "Unknown"),
    running: toText(raw.running, "Unknown"),
    remainLifeDays: raw.remain_life_days === null || raw.remain_life_days === undefined
      ? null
      : toNumber(raw.remain_life_days, 0),
    parentId: toText(raw.parent_id),
    enclosureName: toText(raw.enclosure_name),
  };
}

function mapPower(raw: RawTopologyPowerModule): PowerModule {
  return {
    id: toText(raw.id),
    location: toText(raw.location),
    health: toText(raw.health, "Unknown"),
    running: toText(raw.running, "Unknown"),
    model: toText(raw.model),
    parentId: toText(raw.parent_id),
    enclosureName: toText(raw.enclosure_name),
  };
}

function mapEnclosure(raw: RawEnclosurePayload): EnclosureDetail {
  const children = raw.children ?? {
    disks: [],
    controllers: [],
    iom: [],
    fans: [],
    bbu: [],
    power_modules: [],
  };

  return {
    id: toText(raw.id),
    name: toText(raw.name || raw.id),
    type: raw.type ?? "controller",
    model: toText(raw.model),
    health: toText(raw.health, "Unknown"),
    running: toText(raw.running, "Unknown"),
    temperatureC: normalizeTemperature(raw.temperature_c),
    serial: toText(raw.serial),
    slotCount: Math.max(1, toNumber(raw.slot_count, 24)),
    children: {
      disks: (children.disks ?? []).map(mapDisk).sort((a, b) => (a.slot ?? 9999) - (b.slot ?? 9999)),
      controllers: (children.controllers ?? []).map(mapController),
      iom: (children.iom ?? []).map(mapIom).sort((a, b) => `${a.side}${String(a.index ?? 999)}`.localeCompare(`${b.side}${String(b.index ?? 999)}`)),
      fans: (children.fans ?? []).map(mapFan),
      bbu: (children.bbu ?? []).map(mapBbu),
      powerModules: (children.power_modules ?? []).map(mapPower),
    },
  };
}

export function mapStorageTopology(raw: RawStorageTopologyResponse): StorageTopology {
  return {
    category: raw.category,
    storage: raw.storage,
    enclosures: (raw.enclosures ?? []).map(mapEnclosure),
    orphanDisks: (raw.orphan_disks ?? []).map(mapDisk),
    errors: {
      enclosures: raw.errors?.enclosures ?? null,
      disks: raw.errors?.disks ?? null,
      iom: raw.errors?.iom ?? null,
      fans: raw.errors?.fans ?? null,
      bbu: raw.errors?.bbu ?? null,
      power: raw.errors?.power ?? null,
    },
  };
}

function nodeId(kind: string, ...parts: string[]) {
  return [kind, ...parts].join(":");
}

export function buildTopologyTree(topology: StorageTopology): TreeNode[] {
  const controllerEnclosures = topology.enclosures.filter((item) => item.type === "controller");
  const diskEnclosures = topology.enclosures.filter((item) => item.type !== "controller");

  const root: TreeNode = {
    id: nodeId("root", topology.storage),
    kind: "storage-root",
    label: `${topology.storage} | Visao geral`,
    defaultExpanded: true,
  };

  const controllerGroup: TreeNode = {
    id: nodeId("group", "controller"),
    kind: "group-controller-enclosures",
    label: "Controller Enclosures",
    expandable: true,
    defaultExpanded: true,
    children: controllerEnclosures.map((enclosure, index) => ({
      id: nodeId("enclosure", enclosure.id),
      kind: "enclosure",
      label: enclosure.name,
      expandable: true,
      defaultExpanded: index === 0,
      payload: { enclosureId: enclosure.id },
      children: [
        {
          id: nodeId("enclosure-front", enclosure.id),
          kind: "enclosure-front",
          label: `Frente | ${enclosure.children.disks.length} discos`,
          payload: { enclosureId: enclosure.id, side: "front" },
        },
        {
          id: nodeId("enclosure-rear", enclosure.id),
          kind: "enclosure-rear",
          label: `Traseira | ${enclosure.children.iom.length} IOMs`,
          payload: { enclosureId: enclosure.id, side: "rear" },
        },
        ...enclosure.children.controllers.map((controller) => ({
          id: nodeId("controller", enclosure.id, controller.id),
          kind: "controller" as const,
          label: `Controller ${controller.side || controller.id}`,
          payload: { enclosureId: enclosure.id, itemId: controller.id },
        })),
        ...enclosure.children.iom.map((iom) => ({
          id: nodeId("iom", enclosure.id, iom.id),
          kind: "iom" as const,
          label: iom.name,
          payload: { enclosureId: enclosure.id, itemId: iom.id },
        })),
        {
          id: nodeId("power-group", enclosure.id),
          kind: "power-group",
          label: `Power Modules (${enclosure.children.powerModules.length})`,
          payload: { enclosureId: enclosure.id, groupKind: "power" },
        },
        {
          id: nodeId("bbu-group", enclosure.id),
          kind: "bbu-group",
          label: `BBU (${enclosure.children.bbu.length})`,
          payload: { enclosureId: enclosure.id, groupKind: "bbu" },
        },
        {
          id: nodeId("fan-group", enclosure.id),
          kind: "fan-group",
          label: `Fans (${enclosure.children.fans.length})`,
          payload: { enclosureId: enclosure.id, groupKind: "fans" },
        },
      ],
    })),
  };

  const diskGroup: TreeNode = {
    id: nodeId("group", "disk"),
    kind: "group-disk-enclosures",
    label: "Disk Enclosures (DAE)",
    expandable: true,
    defaultExpanded: true,
    children: diskEnclosures.map((enclosure) => ({
      id: nodeId("disk-enclosure", enclosure.id),
      kind: "enclosure-front",
      label: `${enclosure.name} | ${enclosure.slotCount} discos`,
      payload: { enclosureId: enclosure.id, side: "front" },
    })),
  };

  const nodes: TreeNode[] = [root, controllerGroup, diskGroup];

  if (topology.orphanDisks.length > 0) {
    nodes.push({
      id: nodeId("group", "orphan"),
      kind: "group-orphan-disks",
      label: `Discos sem enclosure (${topology.orphanDisks.length})`,
      expandable: true,
      defaultExpanded: false,
      children: topology.orphanDisks.map((disk) => ({
        id: nodeId("orphan-disk", disk.id),
        kind: "disk",
        label: `Slot ${disk.slot ?? "?"} | ${disk.capacityTb.toFixed(2)} TB`,
        payload: { itemId: disk.id },
      })),
    });
  }

  return nodes;
}

function findEnclosure(topology: StorageTopology, enclosureId?: string) {
  if (!enclosureId) {
    return undefined;
  }
  return topology.enclosures.find((item) => item.id === enclosureId);
}

function findDisk(topology: StorageTopology, enclosureId?: string, diskId?: string) {
  if (!diskId) {
    return undefined;
  }

  if (enclosureId) {
    const enclosure = findEnclosure(topology, enclosureId);
    return enclosure?.children.disks.find((item) => item.id === diskId);
  }

  return topology.orphanDisks.find((item) => item.id === diskId);
}

function slotStatusFromHealth(health: string): ViewerSlot["status"] {
  const normalized = health.toLowerCase();
  if (normalized.includes("critical") || normalized.includes("fault") || normalized.includes("offline")) {
    return "critical";
  }
  if (normalized.includes("warning")) {
    return "warning";
  }
  if (normalized.includes("normal") || normalized.includes("healthy") || normalized.includes("online")) {
    return "healthy";
  }
  return "warning";
}

export function buildFrontSlots(enclosure: EnclosureDetail): ViewerSlot[] {
  // Huawei TOTALSLOTNUM nem sempre bate com o numero real de discos (ex.: Dorado Palm
  // reporta 24 mas carrega 36). Usa o maior entre o reportado e o maior slot ocupado.
  const maxDiskSlot = enclosure.children.disks.reduce(
    (acc, disk) => (disk.slot !== null && disk.slot > acc ? disk.slot : acc),
    -1,
  );
  const slotCount = Math.max(enclosure.slotCount, maxDiskSlot + 1);

  const slots = Array.from({ length: slotCount }, (_, index) => ({
    id: `slot:${enclosure.id}:${index}`,
    label: String(index + 1),
    status: "empty" as const,
  }));

  enclosure.children.disks.forEach((disk) => {
    if (disk.slot === null || disk.slot < 0 || disk.slot >= slotCount) {
      return;
    }

    slots[disk.slot] = {
      id: `slot:${enclosure.id}:${disk.slot}`,
      label: String(disk.slot + 1),
      sublabel: `${disk.capacityTb.toFixed(2)} TB`,
      status: slotStatusFromHealth(disk.health),
      treeNodeId: nodeId("disk", enclosure.id, disk.id),
    };
  });

  return slots;
}

export function buildRearSlots(enclosure: EnclosureDetail): { sideA: ViewerSlot[]; sideB: ViewerSlot[] } {
  const sideA: ViewerSlot[] = [];
  const sideB: ViewerSlot[] = [];

  const pushBySide = (side: string, slot: ViewerSlot) => {
    if (side === "B") {
      sideB.push(slot);
      return;
    }
    sideA.push(slot);
  };

  enclosure.children.controllers.forEach((controller) => {
    pushBySide(controller.side, {
      id: `rear:controller:${enclosure.id}:${controller.id}`,
      label: `CTRL ${controller.side || controller.id}`,
      sublabel: `${controller.cpu.toFixed(0)}% CPU`,
      status: slotStatusFromHealth(controller.health),
      treeNodeId: nodeId("controller", enclosure.id, controller.id),
    });
  });

  enclosure.children.iom.forEach((iom) => {
    pushBySide(iom.side, {
      id: `rear:iom:${enclosure.id}:${iom.id}`,
      label: iom.name,
      sublabel: iom.model || "IOM",
      status: slotStatusFromHealth(iom.health),
      treeNodeId: nodeId("iom", enclosure.id, iom.id),
    });
  });

  enclosure.children.powerModules.forEach((item) => {
    sideB.push({
      id: `rear:power:${enclosure.id}:${item.id}`,
      label: `POWER ${item.id}`,
      sublabel: item.model || "Power",
      status: slotStatusFromHealth(item.health),
      treeNodeId: nodeId("power-group", enclosure.id),
    });
  });

  if (!sideA.length) {
    sideA.push({ id: `rear:${enclosure.id}:a-empty`, label: "Sem modulos", status: "empty" });
  }
  if (!sideB.length) {
    sideB.push({ id: `rear:${enclosure.id}:b-empty`, label: "Sem modulos", status: "empty" });
  }

  return { sideA, sideB };
}

function countHealth(entries: Array<{ health: string }>) {
  const summary = { healthy: 0, warning: 0, critical: 0 };
  for (const entry of entries) {
    const status = slotStatusFromHealth(entry.health);
    if (status === "healthy") {
      summary.healthy += 1;
    } else if (status === "warning") {
      summary.warning += 1;
    } else if (status === "critical") {
      summary.critical += 1;
    }
  }
  return summary;
}

function detailForRoot(topology: StorageTopology): TreeNodeDetail {
  const totalDisks = topology.enclosures.reduce((sum, enclosure) => sum + enclosure.children.disks.length, 0) + topology.orphanDisks.length;
  return {
    title: `Storage: ${topology.storage}`,
    fields: [
      { label: "Categoria", value: topology.category },
      { label: "Enclosures", value: String(topology.enclosures.length) },
      { label: "Discos", value: String(totalDisks) },
      { label: "Discos orfaos", value: String(topology.orphanDisks.length) },
    ],
  };
}

export function selectTreeNode(topology: StorageTopology, selectedNodeId: string): TreeNodeDetail {
  if (!selectedNodeId || selectedNodeId.startsWith("root:")) {
    return detailForRoot(topology);
  }

  const parts = selectedNodeId.split(":");
  const [kind] = parts;

  if (kind === "enclosure") {
    const enclosure = findEnclosure(topology, parts[1]);
    if (!enclosure) {
      return { title: "Enclosure", fields: [{ label: "Status", value: "Nao encontrado" }] };
    }

    return {
      title: `Enclosure: ${enclosure.name}`,
      fields: [
        { label: "Health", value: enclosure.health },
        { label: "Running", value: enclosure.running },
        { label: "Serial", value: enclosure.serial || "N/A" },
        { label: "Model", value: enclosure.model || "N/A" },
        { label: "Temperatura", value: enclosure.temperatureC === null ? "N/A" : `${enclosure.temperatureC.toFixed(0)} C` },
        { label: "Controllers", value: String(enclosure.children.controllers.length) },
        { label: "Interface Modules", value: String(enclosure.children.iom.length) },
        { label: "Power Modules", value: String(enclosure.children.powerModules.length) },
        { label: "BBU", value: String(enclosure.children.bbu.length) },
        { label: "Fans", value: String(enclosure.children.fans.length) },
      ],
    };
  }

  if (kind === "enclosure-front") {
    const enclosure = findEnclosure(topology, parts[1]);
    if (!enclosure) {
      return { title: "Frente", fields: [{ label: "Status", value: "Nao encontrado" }] };
    }

    const capacities = enclosure.children.disks.map((disk) => disk.capacityTb).filter((value) => value > 0);
    const avgCapacity = capacities.length
      ? capacities.reduce((sum, value) => sum + value, 0) / capacities.length
      : 0;

    const healthSummary = countHealth(enclosure.children.disks);

    return {
      title: `Frente: ${enclosure.name}`,
      fields: [
        { label: "Discos", value: String(enclosure.children.disks.length) },
        { label: "Capacidade media", value: `${avgCapacity.toFixed(2)} TB` },
        { label: "Healthy", value: String(healthSummary.healthy) },
        { label: "Warning", value: String(healthSummary.warning) },
        { label: "Critical", value: String(healthSummary.critical) },
      ],
    };
  }

  if (kind === "enclosure-rear") {
    const enclosure = findEnclosure(topology, parts[1]);
    if (!enclosure) {
      return { title: "Traseira", fields: [{ label: "Status", value: "Nao encontrado" }] };
    }

    const iomA = enclosure.children.iom.filter((item) => item.side === "A").length;
    const iomB = enclosure.children.iom.filter((item) => item.side === "B").length;

    return {
      title: `Traseira: ${enclosure.name}`,
      fields: [
        { label: "Controllers", value: String(enclosure.children.controllers.length) },
        { label: "IOM lado A", value: String(iomA) },
        { label: "IOM lado B", value: String(iomB) },
        { label: "Power", value: String(enclosure.children.powerModules.length) },
      ],
    };
  }

  if (kind === "disk" || kind === "orphan-disk") {
    const disk = kind === "orphan-disk"
      ? topology.orphanDisks.find((item) => item.id === parts[1])
      : findDisk(topology, parts[1], parts[2]);

    if (!disk) {
      return { title: "Disco", fields: [{ label: "Status", value: "Nao encontrado" }] };
    }

    return {
      title: `Disco: slot ${disk.slot ?? "?"}`,
      fields: [
        { label: "Capacidade", value: `${disk.capacityTb.toFixed(2)} TB` },
        { label: "Tipo", value: disk.diskType || "N/A" },
        { label: "Health", value: disk.health },
        { label: "Running", value: disk.running },
        { label: "Model", value: disk.model || "N/A" },
        { label: "Serial", value: disk.serial || "N/A" },
        { label: "Parent", value: disk.enclosureName || "N/A" },
      ],
    };
  }

  if (kind === "controller") {
    const enclosure = findEnclosure(topology, parts[1]);
    const controller = enclosure?.children.controllers.find((item) => item.id === parts[2]);
    if (!controller) {
      return { title: "Controller", fields: [{ label: "Status", value: "Nao encontrado" }] };
    }

    return {
      title: `Controller: ${controller.side || controller.id}`,
      fields: [
        { label: "ID", value: controller.id },
        { label: "Health", value: controller.health },
        { label: "Running", value: controller.running },
        { label: "CPU", value: `${controller.cpu.toFixed(0)} %` },
        { label: "Memoria", value: `${controller.memory.toFixed(0)} %` },
        { label: "Temperatura", value: controller.temperatureC === null ? "N/A" : `${controller.temperatureC.toFixed(0)} C` },
        { label: "Model", value: controller.model || "N/A" },
      ],
    };
  }

  if (kind === "iom") {
    const enclosure = findEnclosure(topology, parts[1]);
    const iom = enclosure?.children.iom.find((item) => item.id === parts[2]);
    if (!iom) {
      return { title: "IOM", fields: [{ label: "Status", value: "Nao encontrado" }] };
    }

    return {
      title: `IOM: ${iom.name}`,
      fields: [
        { label: "Side", value: iom.side || "N/A" },
        { label: "Index", value: iom.index === null ? "N/A" : String(iom.index) },
        { label: "Health", value: iom.health },
        { label: "Running", value: iom.running },
        { label: "Model", value: iom.model || "N/A" },
        { label: "Location", value: iom.location || "N/A" },
      ],
    };
  }

  if (kind === "fan-group" || kind === "bbu-group" || kind === "power-group") {
    const enclosure = findEnclosure(topology, parts[1]);
    if (!enclosure) {
      return { title: "Grupo", fields: [{ label: "Status", value: "Nao encontrado" }] };
    }

    const entries = kind === "fan-group"
      ? enclosure.children.fans
      : kind === "bbu-group"
        ? enclosure.children.bbu
        : enclosure.children.powerModules;

    const healthSummary = countHealth(entries);

    const baseFields: Array<{ label: string; value: string }> = [
      { label: "Total", value: String(entries.length) },
      { label: "Healthy", value: String(healthSummary.healthy) },
      { label: "Warning", value: String(healthSummary.warning) },
      { label: "Critical", value: String(healthSummary.critical) },
    ];

    if (kind === "bbu-group") {
      const remain = enclosure.children.bbu
        .map((item) => (item.remainLifeDays === null ? "N/A" : `${item.id}: ${item.remainLifeDays}d`))
        .slice(0, 3)
        .join(" | ");
      baseFields.push({ label: "Vida remanescente", value: remain || "N/A" });
    }

    return {
      title: kind === "fan-group" ? "Fans" : kind === "bbu-group" ? "BBU" : "Power Modules",
      fields: baseFields,
    };
  }

  return detailForRoot(topology);
}

export function resolveSelectionContext(topology: StorageTopology, selectedNodeId: string): TopologySelectionContext {
  if (!selectedNodeId) {
    return {};
  }

  const parts = selectedNodeId.split(":");
  const [kind] = parts;

  if (kind === "enclosure" || kind === "enclosure-front" || kind === "enclosure-rear" || kind === "disk-enclosure") {
    return { enclosure: findEnclosure(topology, parts[1]) };
  }

  if (kind === "disk") {
    return {
      enclosure: findEnclosure(topology, parts[1]),
      disk: findDisk(topology, parts[1], parts[2]),
    };
  }

  if (kind === "orphan-disk") {
    return {
      disk: topology.orphanDisks.find((item) => item.id === parts[1]),
    };
  }

  if (kind === "controller") {
    const enclosure = findEnclosure(topology, parts[1]);
    return {
      enclosure,
      controller: enclosure?.children.controllers.find((item) => item.id === parts[2]),
    };
  }

  if (kind === "iom") {
    const enclosure = findEnclosure(topology, parts[1]);
    return {
      enclosure,
      iom: enclosure?.children.iom.find((item) => item.id === parts[2]),
    };
  }

  return {};
}
