import { describe, expect, it } from "vitest";
import {
  depthRange,
  dropDuplicates,
  keepMapped,
  loiFromWeights,
  readSoilRows,
  sampleDate,
  toSoilFile,
} from "./soil.js";

// Invented rows used only to test the checks. They are not survey data.
const row = (over: Record<string, unknown> = {}) => ({
  date: 43860,
  transect: 1,
  plot: 2,
  subplot: 3,
  sample_id: "ET1P2SP3D1",
  sample_depth_collected: "0-10",
  soil_depth_field: "0-10",
  depth_interval: 10,
  "depth_no.": 1,
  bulk_density: 1.1,
  dry_wt_g_bf: 5,
  wt_g_af: 4.5,
  loss_wt_g: 0.5,
  loi: 10,
  ...over,
});

describe("depthRange", () => {
  it("keeps text ranges", () => {
    expect(depthRange(" 57.5-67.5 ")).toBe("57.5-67.5");
  });
  it("recovers a range Excel stored as month and year", () => {
    expect(depthRange(11232)).toBe("10-30");
  });
  it("refuses a stored date that is not the first of a month", () => {
    expect(depthRange(11240)).toBeNull();
  });
});

describe("sampleDate", () => {
  it("reads Excel day numbers and dates", () => {
    expect(sampleDate(43860)).toBe("2020-01-30");
    expect(sampleDate(new Date("2020-02-11T00:00:00Z"))).toBe("2020-02-11");
    expect(sampleDate("unknown")).toBeNull();
  });
});

describe("readSoilRows", () => {
  it("keeps a consistent row and rounds floating point noise", () => {
    const { samples, setAside, notes } = readSoilRows(
      [row({ loi: 7.309999999999995 })],
      "plantation",
    );
    expect(setAside).toEqual([]);
    expect(notes).toEqual([]);
    expect(samples).toEqual([
      {
        sampleId: "ET1P2SP3D1",
        subplot: "ET1P2SP3",
        stand: "plantation",
        layer: 1,
        sampledAt: "2020-01-30",
        bulkDensity: 1.1,
        dryMass: 5,
        ashMass: 4.5,
        loi: 7.31,
      },
    ]);
  });

  it("reads the reference file's column names", () => {
    const reference = {
      date: 43872,
      transect: 1,
      plot: 2,
      subplot: 3,
      sample_id: "NT1P2SP3D2",
      sample_depth_collected: "15-25",
      soil_depth_field: "10-30",
      depth_interval: "20",
      "depth_no.": 2,
      BD: 0.8,
      wt_bf_g: 5,
      wt_g_af: 4.5,
      "wt-loss": 0.5,
      LOI: 10,
    };
    const { samples } = readSoilRows([reference], "reference");
    expect(samples[0]).toMatchObject({ layer: 2, bulkDensity: 0.8, stand: "reference" });
  });

  it("removes a stray character from the id and records it", () => {
    const { samples, notes } = readSoilRows([row({ sample_id: "ET1P2SP3D1`" })], "plantation");
    expect(samples).toHaveLength(1);
    expect(notes[0]?.reason).toContain("stray character");
  });

  it("sets aside a row whose id names another subplot than its columns", () => {
    const { samples, setAside } = readSoilRows([row({ transect: 2 })], "plantation");
    expect(samples).toEqual([]);
    expect(setAside[0]?.reason).toContain("transect 2");
  });

  it("sets aside a row whose depth columns name different layers", () => {
    const { setAside } = readSoilRows(
      [row({ sample_id: "ET1P2SP3D5", soil_depth_field: "50-75" })],
      "plantation",
    );
    expect(setAside[0]?.reason).toContain("depth columns disagree");
  });

  it("keeps a row whose depth number alone disagrees, with a note", () => {
    const { samples, notes } = readSoilRows([row({ "depth_no.": 3 })], "plantation");
    expect(samples).toHaveLength(1);
    expect(notes[0]?.reason).toContain("depth_no. says 3");
  });

  it("sets aside rows with missing or inconsistent weights", () => {
    const { samples, setAside } = readSoilRows(
      [row({ bulk_density: null }), row({ loss_wt_g: 0.4 }), row({ wt_g_af: 6, loss_wt_g: -1 })],
      "plantation",
    );
    expect(samples).toEqual([]);
    expect(setAside.map((s) => s.reason)).toEqual([
      "a weight, the bulk density or the loss on ignition is missing",
      "the weight lost does not equal the weight before minus the weight after",
      "a weight or the bulk density is out of range",
    ]);
  });
});

describe("dropDuplicates and keepMapped", () => {
  it("sets aside every copy of a repeated id", () => {
    const read = readSoilRows(
      [
        row(),
        row({ bulk_density: 0.9 }),
        row({
          sample_id: "ET1P2SP3D2",
          soil_depth_field: "10-30",
          sample_depth_collected: "15-25",
          depth_interval: 20,
          "depth_no.": 2,
        }),
      ],
      "plantation",
    );
    const result = dropDuplicates(read);
    expect(result.samples.map((s) => s.sampleId)).toEqual(["ET1P2SP3D2"]);
    expect(result.setAside).toHaveLength(2);
  });

  it("sets aside samples whose subplot is not on the map", () => {
    const read = readSoilRows([row()], "plantation");
    expect(keepMapped(read, new Set(["ET1P2SP3"])).samples).toHaveLength(1);
    expect(keepMapped(read, new Set()).setAside[0]?.reason).toContain("no plot on the map");
  });
});

describe("loiFromWeights", () => {
  it("is the weight lost as a percentage of the dry weight", () => {
    expect(loiFromWeights({ dryMass: 5, ashMass: 4.5 })).toBeCloseTo(10, 10);
  });
});

describe("toSoilFile", () => {
  it("groups samples by subplot in layer order", () => {
    const second = row({
      sample_id: "ET1P2SP3D2",
      soil_depth_field: "10-30",
      sample_depth_collected: "15-25",
      depth_interval: 20,
      "depth_no.": 2,
    });
    const file = toSoilFile(readSoilRows([second, row()], "plantation"));
    expect(Object.keys(file.plots)).toEqual(["ET1P2SP3"]);
    expect(file.plots.ET1P2SP3?.map((r) => r[0])).toEqual([1, 2]);
    expect(file.plots.ET1P2SP3?.[0]).toEqual([1, "2020-01-30", 1.1, 5, 4.5, 10]);
    expect(file.columns).toHaveLength(file.plots.ET1P2SP3?.[0]?.length ?? 0);
  });
});
