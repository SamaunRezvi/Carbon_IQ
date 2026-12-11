import { describe, expect, it } from "vitest";
import { placeByPosition } from "./placement";
import type { SiteMap } from "./site-map";

// A strip of coast 10 m to a cell: open water to the north, then 350 m of mangrove, then fields.
const WIDTH = 100;
const HEIGHT = 60;
const cover = new Uint8Array(WIDTH * HEIGHT);
for (let j = 0; j < HEIGHT; j += 1) {
  for (let i = 0; i < WIDTH; i += 1) {
    cover[j * WIDTH + i] = j < 15 ? 80 : j < 50 ? 95 : 40;
  }
}
const cell = 10 / 111_320;
const map: SiteMap = {
  grid: {
    slug: "test",
    west: 90,
    north: 22,
    east: 90 + WIDTH * cell,
    south: 22 - HEIGHT * cell,
    width: WIDTH,
    height: HEIGHT,
    pixelMetres: 10,
  },
  cover,
  surface: new Uint8Array(WIDTH * HEIGHT),
  image: new Uint8ClampedArray(WIDTH * HEIGHT * 4),
} as unknown as SiteMap;

/** Row of the map cell under a latitude. */
const rowOf = (lat: number): number => Math.round((22 - lat) / cell - 0.5);
const at = (row: number): [number, number] => [90 + 50.5 * cell, 22 - (row + 0.5) * cell];

describe("placeByPosition", () => {
  it("brings a seaside plot to the shore of open water", () => {
    const p = placeByPosition(map, at(40), "Seaside");
    expect(p.reason).toBe("seaside");
    expect(rowOf(p.location[1])).toBeGreaterThanOrEqual(15);
    expect(rowOf(p.location[1])).toBeLessThanOrEqual(18);
    expect(p.moved).toBeGreaterThan(200);
  });

  it("takes a middle plot from the shore into the forest", () => {
    const p = placeByPosition(map, at(16), "Middle");
    expect(p.reason).toBe("middle");
    expect(rowOf(p.location[1])).toBeGreaterThanOrEqual(25);
    expect(rowOf(p.location[1])).toBeLessThanOrEqual(40);
  });

  it("takes a landward plot to the forest edge facing the fields", () => {
    const p = placeByPosition(map, at(20), "Landward");
    expect(p.reason).toBe("landward");
    expect(rowOf(p.location[1])).toBeGreaterThanOrEqual(45);
    expect(rowOf(p.location[1])).toBeLessThan(50);
  });

  it("leaves a plot where it was surveyed when the map already fits", () => {
    const sea = placeByPosition(map, at(16), "Seaside");
    expect(sea.moved).toBe(0);
    expect(sea.location).toEqual(at(16));
    expect(placeByPosition(map, at(32), "Middle").moved).toBe(0);
    expect(placeByPosition(map, at(47), "Landward").moved).toBe(0);
    expect(placeByPosition(map, at(40), null).moved).toBe(0);
  });
});
