import { describe, expect, it } from "vitest";
import { formatDateTime, fromClubInput, toClubInput } from "./time";

describe("club time (Ann Arbor)", () => {
  it("reads a winter input as Eastern Standard Time", () => {
    expect(fromClubInput("2027-01-13T19:00")).toBe("2027-01-14T00:00:00.000Z");
  });

  it("reads a summer input as Eastern Daylight Time", () => {
    expect(fromClubInput("2027-07-01T09:30")).toBe("2027-07-01T13:30:00.000Z");
  });

  it("handles the day clocks change", () => {
    // DST starts Mar 14, 2027 at 2 AM; noon that day is EDT.
    expect(fromClubInput("2027-03-14T12:00")).toBe("2027-03-14T16:00:00.000Z");
    // DST ends Nov 7, 2027; noon that day is EST.
    expect(fromClubInput("2027-11-07T12:00")).toBe("2027-11-07T17:00:00.000Z");
  });

  it("returns null for blank or malformed input", () => {
    expect(fromClubInput("")).toBeNull();
    expect(fromClubInput(null)).toBeNull();
    expect(fromClubInput("next tuesday")).toBeNull();
  });

  it("round-trips through the input format", () => {
    for (const v of ["2027-01-13T19:00", "2027-06-30T23:59", "2027-03-14T12:00"]) {
      expect(toClubInput(fromClubInput(v))).toBe(v);
    }
    expect(toClubInput(null)).toBe("");
  });

  it("formats in Ann Arbor time", () => {
    expect(formatDateTime("2027-01-14T00:00:00.000Z")).toBe("Wed, Jan 13, 7:00 PM");
    expect(formatDateTime(null)).toBe("—");
  });
});
