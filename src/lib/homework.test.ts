import { describe, expect, it } from "vitest";
import {
  contentTypeFor,
  isAllowedSubmission,
  latestByUser,
  memberStatus,
  one,
  parseRubric,
  rubricToText,
  rubricTotal,
  safeFileName,
  scoreFromRubric,
  submitState,
} from "./homework";

describe("parseRubric", () => {
  it("reads one criterion per line with points at the end", () => {
    const { rubric, errors } = parseRubric(
      "Accretion / dilution math, 5\nSources and uses — 3\n\nWritten explanation: 2 pts\nPPA 1.5",
    );
    expect(errors).toEqual([]);
    expect(rubric).toEqual([
      { criterion: "Accretion / dilution math", points: 5 },
      { criterion: "Sources and uses", points: 3 },
      { criterion: "Written explanation", points: 2 },
      { criterion: "PPA", points: 1.5 },
    ]);
    expect(rubricTotal(rubric)).toBe(11.5);
  });

  it("flags lines without points", () => {
    const { rubric, errors } = parseRubric("Math, 5\nPresentation");
    expect(rubric).toHaveLength(1);
    expect(errors[0]).toContain("Presentation");
  });

  it("round-trips through text", () => {
    const rubric = [{ criterion: "Step 1, setup", points: 4 }];
    expect(parseRubric(rubricToText(rubric)).rubric).toEqual(rubric);
  });
});

describe("scoreFromRubric", () => {
  const rubric = [
    { criterion: "Math", points: 5 },
    { criterion: "Writing", points: 3 },
  ];

  it("sums valid scores", () => {
    expect(scoreFromRubric(rubric, ["4.5", "3"])).toEqual({ score: 7.5, rubricScores: [4.5, 3] });
  });

  it("refuses missing, negative or too-high scores", () => {
    expect(scoreFromRubric(rubric, ["4"])).toEqual({ error: "Enter a score for “Writing”." });
    expect(scoreFromRubric(rubric, ["-1", "2"])).toHaveProperty("error");
    expect(scoreFromRubric(rubric, ["6", "2"])).toEqual({ error: "“Math” must be between 0 and 5." });
    expect(scoreFromRubric(rubric, ["abc", "2"])).toHaveProperty("error");
  });

  it("takes one overall score when there is no rubric", () => {
    expect(scoreFromRubric([], ["92"])).toEqual({ score: 92, rubricScores: [92] });
  });
});

describe("submitState", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  const due = "2027-01-13T23:59:00Z";

  it("allows a first submission and one resubmission before the due date", () => {
    expect(submitState(due, 0, now)).toEqual({ canSubmit: true, nextVersion: 1 });
    expect(submitState(due, 1, now)).toEqual({ canSubmit: true, nextVersion: 2 });
    expect(submitState(due, 2, now)).toMatchObject({ canSubmit: false });
  });

  it("closes at the due date", () => {
    expect(submitState("2027-01-10T12:00:00Z", 0, now)).toMatchObject({ canSubmit: false });
  });
});

describe("memberStatus", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  it("shows graded, submitted, missing and due soon", () => {
    expect(memberStatus("2027-01-20T00:00:00Z", { version: 1, score: 8 }, 10, now).label).toBe("Graded 8/10");
    expect(memberStatus("2027-01-20T00:00:00Z", { version: 2 }, 10, now).label).toBe("Resubmitted");
    expect(memberStatus("2027-01-09T00:00:00Z", null, 10, now)).toEqual({ label: "Missing", tone: "danger" });
    expect(memberStatus("2027-01-11T00:00:00Z", null, 10, now)).toEqual({ label: "Due soon", tone: "gold" });
    expect(memberStatus("2027-01-20T00:00:00Z", null, 10, now).label).toBe("Not submitted");
  });
});

describe("latestByUser and one", () => {
  it("keeps each member's highest version", () => {
    const latest = latestByUser([
      { user_id: "a", version: 1 },
      { user_id: "a", version: 2 },
      { user_id: "b", version: 1 },
    ]);
    expect(latest.get("a")?.version).toBe(2);
    expect(latest.size).toBe(2);
  });

  it("unwraps embeds", () => {
    expect(one([{ x: 1 }])).toEqual({ x: 1 });
    expect(one({ x: 1 })).toEqual({ x: 1 });
    expect(one(null)).toBeNull();
    expect(one([])).toBeNull();
  });
});

describe("files", () => {
  it("accepts PDFs only", () => {
    expect(isAllowedSubmission("answers.pdf")).toBe(true);
    expect(isAllowedSubmission("Scan 2027-01-20.PDF")).toBe(true);
    expect(isAllowedSubmission("MA2 homework.xlsx")).toBe(false);
    expect(isAllowedSubmission("notes.docx")).toBe(false);
    expect(isAllowedSubmission("deck.pptx")).toBe(false);
    expect(isAllowedSubmission("noextension")).toBe(false);
  });

  it("sets content types browsers often leave out", () => {
    expect(contentTypeFor("model.xlsx")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(contentTypeFor("weird.zzz")).toBe("application/octet-stream");
  });

  it("makes storage-safe names", () => {
    expect(safeFileName("MA2 Homework (final) #2.xlsx")).toBe("MA2-Homework-final-2.xlsx");
    expect(safeFileName("résumé.pdf")).toBe("resume.pdf");
    expect(safeFileName("../../etc/passwd")).toBe("etc-passwd");
    expect(safeFileName("???.pdf")).toBe("file.pdf");
  });
});
