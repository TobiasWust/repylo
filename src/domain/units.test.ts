import { describe, expect, it } from "vitest";
import { parseDuration } from "./units";

describe("parseDuration", () => {
  it("reads m:ss and h:mm:ss", () => {
    expect(parseDuration("1:30")).toBe(90);
    expect(parseDuration("1:02:00")).toBe(3720);
  });

  it("reads a bare number as seconds, or as minutes when asked", () => {
    expect(parseDuration("45")).toBe(45);
    expect(parseDuration("20", true)).toBe(1200);
    expect(parseDuration("20:00", true)).toBe(1200);
  });
});
