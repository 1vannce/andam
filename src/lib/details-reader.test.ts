import { describe, expect, test } from "vitest";
import { findDetails, kindOf, type Found } from "./details-reader";
import type { Piece } from "./page-lines";

// A page from its lines. A tab starts a new column, and a line is 14 points under the
// one above, or as far down as `[gap]` says.
type Row = string | [gap: number, text: string];
function page(...rows: Row[]): Piece[] {
  let y = 800;
  return rows.flatMap((row) => {
    const [gap, text] = typeof row === "string" ? [14, row] : row;
    y -= gap;
    let x = 30;
    return text.split("\t").map((str) => {
      const piece = { str, x, y, fontSize: 10, width: str.length * 5 };
      x += str.length * 5 + 40;
      return piece;
    });
  });
}
const LABELS = [
  "Name",
  "Name of Student",
  "Section",
  "Year & Section",
  "Program",
  "A.Y.",
  "Sem",
  "Letterhead",
  "Footer",
  "Subject",
  "Teacher",
  "Course",
  "Members",
];
const asObject = (found: Found[]) =>
  Object.fromEntries(found.map(({ label, value }) => [label, value]));
const load = (...rows: Row[]) => asObject(findDetails([page(...rows)], "load", LABELS));
const work = (...rows: Row[]) => asObject(findDetails([page(...rows)], "work", LABELS));
const checked = (found: Found[]) => found.filter(({ check }) => check).map(({ label }) => label);

const SUBJECTS = [
  "SUBJECT CODE\tDESCRIPTION\tUNITS\tDAYS\tTIME\tROOM",
  "IT 316\tSystems Integration\t3\tMW\t7:30-9:00 AM\tNGE 301",
  "GE 101\tUnderstanding the Self\t3\tTTh\t10:30-12:00 PM\tRM 204",
];

describe("a study load", () => {
  const rows = [
    "Sample State University",
    "CERTIFICATE OF REGISTRATION",
    "Student No.: 2020-12345\tName: DELA CRUZ, SAMPLE A.",
    "Course: BS in Sample Technology\tYear & Section: BSIT 3-1",
    "Email: sample@example.com\tFirst Semester, A.Y. 2026-2027",
    ...SUBJECTS,
    "Tuition Fee\t12,000.00",
    "Total Assessment\t18,500.00",
  ];

  test("gives the name, program, section, year and semester", () => {
    expect(kindOf([page(...rows)])).toBe("load");
    expect(load(...rows)).toEqual({
      Name: "DELA CRUZ, SAMPLE A.",
      Program: "BS in Sample Technology",
      "Year & Section": "BSIT 3-1",
      "A.Y.": "2026-2027",
      Sem: "1st Semester",
    });
  });

  test("never gives the student ID, an email or a fee", () => {
    const text = JSON.stringify(findDetails([page(...rows)], "load", [...LABELS, "Student No."]));
    for (const part of ["2020-12345", "12345", "@", "12,000", "18,500"]) {
      expect(text).not.toContain(part);
    }
    // An ID typed in the place of a name, or run together with it, is not a name.
    expect(load("Name: 2020-12345", ...SUBJECTS).Name).toBeUndefined();
    expect(load("Name: SAMPLE PERSON 2012345", ...SUBJECTS).Name).toBeUndefined();
    expect(load("Name: SAMPLE PERSON ID No.: 2012345", ...SUBJECTS).Name).toBe("SAMPLE PERSON");
    expect(load("Name: SAMPLE PERSON ID 2012345", ...SUBJECTS).Name).toBe("SAMPLE PERSON");
  });

  test("leaves out what it does not show", () => {
    expect(load(...SUBJECTS)).toEqual({});
    expect(load("Name:\tProgram:\tSection:", ...SUBJECTS)).toEqual({});
    // Someone else's name.
    expect(load("Guardian Name: OTHER PERSON", "Registrar: ONE MORE", ...SUBJECTS)).toEqual({});
  });

  test("reads labels and values in columns of their own", () => {
    expect(
      load("Student Name\tSAMPLE, PERSON\tProgram\tBSIT", "Section\tA", ...SUBJECTS),
    ).toEqual({ Name: "SAMPLE, PERSON", Program: "BSIT", Section: "A" });
  });

  test("a section for each subject is not the student's", () => {
    expect(
      load(
        "SECTION\tSUBJECT\tDESCRIPTION\tUNIT\tTIME\tDAY\tROOM",
        "AB101\tIT 210\tDATA STRUCTURES\t3.00\t3:00-5:00pm\tT\tCL 201",
        "AB101\tIT 211\tNETWORKS\t3.00\t1:00-3:00pm\tW\tCL 201",
      ),
    ).toEqual({});
  });

  test("the year and semester are read only when they are clear", () => {
    const read = (line: string) => {
      const { "A.Y.": year, Sem: sem } = load(line, ...SUBJECTS);
      return [year, sem];
    };
    expect(read("2ND SEMESTER SY 2026-27")).toEqual(["2026-2027", "2nd Semester"]);
    expect(read("Semester: 2\tSchool Year: 2026 - 2027")).toEqual(["2026-2027", "2nd Semester"]);
    expect(read("Term: Summer")).toEqual([undefined, "Summer"]);
    expect(read("Curriculum 2022-2023\tA.Y. 2026-2027")).toEqual(["2026-2027", undefined]);
    expect(read("2022-2023\t2026-2027")).toEqual([undefined, undefined]);
    // Not a school year.
    expect(read("2020-2027")).toEqual([undefined, undefined]);
  });

  test("a value with another label close behind starts as one to check", () => {
    const found = findDetails([page("Name: SAMPLE PERSON Gender: F", ...SUBJECTS)], "load", LABELS);
    expect(found).toEqual([{ label: "Name", value: "SAMPLE PERSON", check: true }]);
    // A label Andam knows ends it cleanly.
    expect(
      findDetails([page("Program: BS Samples Year & Section: 3-A", ...SUBJECTS)], "load", LABELS),
    ).toEqual([{ label: "Program", value: "BS Samples" }]);
  });
});

describe("an old worksheet or lesson plan", () => {
  const plan = [
    "Republic of Samples",
    "Sample College",
    "Sample City, sample@example.edu",
    "SEMI-DETAILED LESSON PLAN",
    "Name: Sample Teacher\tSection: 10-A",
    "Subject: Biology\tTeacher: Other Teacher",
    "I. Objectives",
    "At the end of the lesson the students can name the parts of a cell.",
    "Members: Sample One",
    "Sample Two",
    "3. Sample Three",
    "II. Subject Matter",
    [300, "Sample College, excellence in samples"] as Row,
  ];

  test("gives what is beside each label, and the top and bottom lines to check", () => {
    const pages = [page(...plan)];
    expect(kindOf(pages)).toBe("work");
    const found = findDetails(pages, "work", LABELS);
    expect(asObject(found)).toEqual({
      Name: "Sample Teacher",
      Section: "10-A",
      Subject: "Biology",
      Teacher: "Other Teacher",
      Members: "Sample One\nSample Two\nSample Three",
      Letterhead: "Republic of Samples\nSample College\nSample City, sample@example.edu",
      Footer: "Sample College, excellence in samples",
    });
    expect(checked(found)).toEqual(["Members", "Letterhead", "Footer"]);
  });

  test("leaves out lines to write on, marked blanks and lone values", () => {
    expect(
      work(
        "ACTIVITY 3",
        "Name: ____________ Section: ______",
        "Program: [BLANK: Program]\tCourse: -",
        "The name of the game",
      ),
    ).toEqual({});
    expect(work("Name: ___Sample Person___ Section: __B__")).toEqual({
      Name: "Sample Person",
      Section: "B",
    });
  });

  test("top lines that name no school, or that nothing ends, are not a letterhead", () => {
    expect(work("My notes", "Name: Sample Person")).toEqual({ Name: "Sample Person" });
    expect(work("Sample College", "A page with only text", "More text")).toEqual({});
  });

  test("a line at the bottom of every page is the footer, without its page number", () => {
    const pages = [1, 2].map((n) =>
      page("WORKSHEET", "Some text", `Sample College | Page ${n} of 2`),
    );
    expect(asObject(findDetails(pages, "work", LABELS))).toEqual({ Footer: "Sample College" });
    expect(work("WORKSHEET", "Some text", "The last line of the text")).toEqual({});
  });

  test("a label of the user's own is read too", () => {
    const pages = [page("Cooperating school: Sample High School", "Name: Sample Person")];
    expect(asObject(findDetails(pages, "work", ["Cooperating school"]))).toEqual({
      "Cooperating school": "Sample High School",
      Name: "Sample Person",
    });
  });
});

test("keeps a school year beside another detail, but never an ID", () => {
  expect(work("WORKSHEET", "Sem: 1st Semester 2026-2027", "Subject: Biology")).toMatchObject({
    Sem: "1st Semester 2026-2027",
  });
  for (const id of ["2020-12345", "2020-2026", "2020-2021-2022", "0917 123 4567"]) {
    expect(work("WORKSHEET", `Course: Samples ${id}`, "Subject: Biology"), id).not.toHaveProperty(
      "Course",
    );
  }
});

test("a file that could be either, or neither, is for the user to say", () => {
  expect(kindOf([page("Hello", "Just some text")])).toBeUndefined();
  expect(kindOf([page("Activity 1: read your study load", "Some text")])).toBeUndefined();
  // Labels alone do not make a study load a worksheet.
  expect(kindOf([page("Name: SAMPLE PERSON", ...SUBJECTS)])).toBe("load");
});

test("a much smaller word after a name is one to check, and a lone small letter goes", () => {
  const read = (...words: [text: string, fontSize: number][]) => {
    let x = 30;
    const pieces = words.map(([str, fontSize]) => {
      const piece = { str, x, y: 800, fontSize, width: str.length * 10 };
      x += piece.width + 8;
      return piece;
    });
    return findDetails([pieces], "load", LABELS);
  };
  const name: [string, number][] = [
    ["Name:", 40],
    ["SAMPLE,", 40],
    ["PERSON", 40],
  ];
  // Nothing after the label.
  expect(read(["Name:", 40])).toEqual([]);
  expect(read(...name, ["BAKER", 36])).toEqual([{ label: "Name", value: "SAMPLE, PERSON BAKER" }]);
  // It can be the end of the name, read apart from the rest.
  expect(read(...name, ["KiTE", 20])).toEqual([
    { label: "Name", value: "SAMPLE, PERSON KiTE", check: true },
  ]);
  expect(read(...name, ["a", 20])).toEqual([
    { label: "Name", value: "SAMPLE, PERSON", check: true },
  ]);
});
