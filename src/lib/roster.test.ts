import { describe, expect, it } from "vitest";
import { parseEmails } from "./roster";

describe("parseEmails", () => {
  it("reads one address per line", () => {
    expect(parseEmails("a@umich.edu\nb@umich.edu\n").valid).toEqual([
      "a@umich.edu",
      "b@umich.edu",
    ]);
  });

  it("reads comma-separated and CSV rows with other columns", () => {
    const csv = "name,email\nAvery Test,Avery@UMICH.edu\nJordan Test,jordan@umich.edu";
    expect(parseEmails(csv).valid).toEqual(["avery@umich.edu", "jordan@umich.edu"]);
  });

  it("lowercases and drops duplicates", () => {
    expect(parseEmails("A@umich.edu, a@umich.edu").valid).toEqual(["a@umich.edu"]);
  });

  it("rejects addresses outside umich.edu", () => {
    const result = parseEmails("a@gmail.com b@umich.edu c@med.umich.edu");
    expect(result.valid).toEqual(["b@umich.edu"]);
    expect(result.rejected).toEqual(["a@gmail.com", "c@med.umich.edu"]);
  });

  it("returns nothing for empty input", () => {
    expect(parseEmails("   ")).toEqual({ valid: [], rejected: [] });
  });
});
