import { describe, expect, it } from "vitest";
import {
  buildFrontSlots,
  buildRearSlots,
  buildTopologyTree,
  mapStorageTopology,
} from "@/lib/topology-adapters";
import type { RawStorageTopologyResponse } from "@/lib/types";

const rawTopology: RawStorageTopologyResponse = {
  category: "virtualizacao",
  storage: "s1570",
  enclosures: [
    {
      id: "0",
      name: "CTE0",
      type: "controller",
      model: "113",
      health: "Normal",
      running: "Online",
      temperature_c: 18,
      serial: "2102XYZ",
      slot_count: 24,
      children: {
        disks: [
          {
            id: "d1",
            slot: 1,
            capacity_tb: 3.49,
            health: "Normal",
            running: "Online",
            model: "DiskModel",
            serial: "disk-serial-1",
            disk_type: "SSD",
            location: "CTE0.1",
            parent_id: "0",
            enclosure_name: "CTE0",
          },
        ],
        controllers: [
          {
            id: "A",
            name: "Controller A",
            side: "A",
            health: "Normal",
            running: "Online",
            cpu: 55,
            memory: 63,
            temperature_c: 20,
            model: "113",
            enclosure_name: "CTE0",
          },
        ],
        iom: [
          {
            id: "iom-a0",
            name: "A.IOM0",
            side: "A",
            index: 0,
            health: "Normal",
            running: "Online",
            model: "IOM-X",
            location: "CTE0.A.IOM0",
            parent_id: "0",
            enclosure_name: "CTE0",
          },
        ],
        fans: [],
        bbu: [],
        power_modules: [
          {
            id: "pw1",
            location: "CTE0.PW1",
            health: "Normal",
            running: "Online",
            model: "PW-M",
            parent_id: "0",
            enclosure_name: "CTE0",
          },
        ],
      },
    },
  ],
  orphan_disks: [],
  errors: {
    enclosures: null,
    disks: null,
    iom: null,
    fans: null,
    bbu: null,
    power: null,
  },
};

describe("topology adapters", () => {
  it("maps raw topology to domain model", () => {
    const mapped = mapStorageTopology(rawTopology);

    expect(mapped.storage).toBe("s1570");
    expect(mapped.enclosures).toHaveLength(1);
    expect(mapped.enclosures[0].children.disks[0].capacityTb).toBeCloseTo(3.49, 2);
  });

  it("builds topology tree with expected groups", () => {
    const mapped = mapStorageTopology(rawTopology);
    const tree = buildTopologyTree(mapped);

    expect(tree[0].kind).toBe("storage-root");
    expect(tree.some((node) => node.kind === "group-controller-enclosures")).toBe(true);
    expect(tree.some((node) => node.kind === "group-disk-enclosures")).toBe(true);
  });

  it("builds front slots with enclosure slot count", () => {
    const mapped = mapStorageTopology(rawTopology);
    const slots = buildFrontSlots(mapped.enclosures[0]);

    expect(slots).toHaveLength(24);
    expect(slots[0].status).toBe("healthy");
    expect(slots[0].sublabel).toContain("TB");
    expect(slots[1].status).toBe("empty");
  });

  it("builds rear slots grouped by side", () => {
    const mapped = mapStorageTopology(rawTopology);
    const rear = buildRearSlots(mapped.enclosures[0]);

    expect(rear.sideA.length).toBeGreaterThan(0);
    expect(rear.sideB.length).toBeGreaterThan(0);
    expect(rear.sideA.some((slot) => slot.label.includes("CTRL"))).toBe(true);
  });
});
