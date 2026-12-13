import { describe, expect, it } from "vitest";
import { HEIGHT_SCALE, heightColour, recordText, stemRecordsCsv } from "./evidence";

describe("evidence view helpers", () => {
  it("runs the height colours along the scale", () => {
    expect(heightColour(0)).toBe(HEIGHT_SCALE[0]);
    expect(heightColour(1)).toBe(HEIGHT_SCALE[3]);
    expect(heightColour(1 / 3)).toBe(HEIGHT_SCALE[1]);
    expect(heightColour(-2)).toBe(HEIGHT_SCALE[0]);
    expect(heightColour(Number.NaN)).toBe(HEIGHT_SCALE[0]);
    // Half way between the first two stops.
    expect(heightColour(1 / 6)).toBe("#2e728c");
  });

  it("writes each stem with its source record", () => {
    const csv = stemRecordsCsv(
      "ET1P1SP1",
      [
        {
          species: "Sonneratia apetala",
          dbh: 32.5,
          height: 20.5,
          record: { file: "plantations_trees_raw_data.xlsx", row: 2, fieldNo: 1 },
        },
      ],
      [{ species: "Name, with comma", dbh: 1.1, height: 2 }],
      { title: "Data", url: "https://doi.org/10.6084/m9.figshare.22226563", version: "v1" },
    );
    const lines = csv.trimEnd().split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe(
      'ET1P1SP1,T1,tree,Sonneratia apetala,32.5,20.5,plantations_trees_raw_data.xlsx,2,1,"drawn, not surveyed",https://doi.org/10.6084/m9.figshare.22226563,v1',
    );
    expect(lines[2]?.startsWith('ET1P1SP1,S1,sapling,"Name, with comma",1.1,2,,,,')).toBe(true);
  });

  it("says where a record is", () => {
    expect(recordText({ file: "a.xlsx", row: 7, fieldNo: 3 })).toBe("a.xlsx, row 7, field no. 3");
    expect(recordText({ file: "a.xlsx", row: 7, fieldNo: null })).toBe("a.xlsx, row 7");
    expect(recordText(undefined)).toBeNull();
  });
});
