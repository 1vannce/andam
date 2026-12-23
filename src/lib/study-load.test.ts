import { expect, test } from "vitest";
import { itemsToLines } from "./page-lines";
import {
  describeMeeting,
  looksLikeSubject,
  meetingSchema,
  parseStudyLoad,
  readSchedule,
  readStudyLoad,
  titleCase,
} from "./study-load";

const load = `Cebu Sample University
Name: SAMPLE, STUDENT    ID No.: 0000000
Subject Code Description Units Days Time Room
IT 316 Signal Routing and Design 3 MW 7:30-9:00 AM NGE 301
IT 316L Signal Routing Lab 1 F 1:00-4:00 PM CL 2
GE 101 Understanding the Self 3 TTh 10:30-12:00 PM RM 204
2. PE 3 Physical Activities 2.0 S 8:00-10:00 AM GYM
Total Units 9
Tuition Fee 12,000.00`;

test("reads each subject's name and when and where it meets", () => {
  const subjects = parseStudyLoad(load);
  expect(subjects.map(({ code, name, units }) => [code, name, units])).toEqual([
    ["IT 316", "Signal Routing and Design", "3"],
    ["GE 101", "Understanding the Self", "3"],
    ["PE 3", "Physical Activities", "2.0"],
  ]);
  expect(subjects[1].meetings).toEqual([{ days: "TTh", time: "10:30-12:00 PM", room: "RM 204" }]);
});

test("a lab row joins its lecture as another meeting", () => {
  const [it] = parseStudyLoad(load);
  expect(it.meetings).toEqual([
    { days: "MW", time: "7:30-9:00 AM", room: "NGE 301" },
    { days: "F", time: "1:00-4:00 PM", room: "CL 2" },
  ]);
});

test("skips the name, ID, totals and fees", () => {
  const text = JSON.stringify(parseStudyLoad(load));
  expect(text).not.toContain("SAMPLE");
  expect(text).not.toContain("0000000");
  expect(text).not.toContain("12,000");
});

test("a subject with no schedule is still read", () => {
  expect(parseStudyLoad("CC 381 Interface Building 3")).toEqual([
    { code: "CC 381", name: "Interface Building", units: "3", meetings: [] },
  ]);
});

test("text with no subject lines gives nothing", () => {
  expect(parseStudyLoad("")).toEqual([]);
  expect(parseStudyLoad("Hello\nThis is not a study load")).toEqual([]);
});

test("a stored schedule reads safely, and a meeting reads as one line", () => {
  expect(readSchedule(null)).toEqual([]);
  expect(readSchedule("nope")).toEqual([]);
  expect(describeMeeting({ days: "MW", time: "7:30-9:00 AM", room: "NGE 301" })).toBe(
    "MW 7:30-9:00 AM, NGE 301",
  );
  expect(describeMeeting({ days: "", time: "", room: "GYM" })).toBe("GYM");
});

test("reads more code shapes, times and day styles", () => {
  const subjects = parseStudyLoad(
    [
      "PATHFit 1 Movement Competency Training 2 S 0730-0930 GYM",
      "NSTP-CWTS 1 National Service Training Program 3 Sa 1:00 - 4:00 PM RM 101",
      "GE ELEC 2 Living in the IT Era 3 M/W 07:30AM-09:00AM NGE 301",
      "CpE 101 Programming Logic 3 TTh 1:00-2:30 PM CL 2",
    ].join("\n"),
  );
  expect(subjects.map(({ code, name }) => [code, name])).toEqual([
    ["PATHFIT 1", "Movement Competency Training"],
    ["NSTP-CWTS 1", "National Service Training Program"],
    ["GE ELEC 2", "Living in the IT Era"],
    ["CPE 101", "Programming Logic"],
  ]);
  expect(subjects.map(({ meetings }) => meetings[0])).toEqual([
    { days: "S", time: "0730-0930", room: "GYM" },
    { days: "Sa", time: "1:00 - 4:00 PM", room: "RM 101" },
    { days: "M/W", time: "07:30AM-09:00AM", room: "NGE 301" },
    { days: "TTh", time: "1:00-2:30 PM", room: "CL 2" },
  ]);
});

test("a name ending in IT keeps its last word", () => {
  const [subject] = parseStudyLoad("IT 291 Physics for IT 3 MW 7:30-9:00 AM NGE 301");
  expect(subject.name).toBe("Physics for IT");
  expect(subject.meetings[0].days).toBe("MW");
});

test("an instructor after the room is left out, and two meetings on one line are split", () => {
  const [subject] = parseStudyLoad(
    "IT 316 Signal Routing 3 MW 7:30-9:00 AM NGE 301 / F 1:00-4:00 PM CL 2 DELA CRUZ, J.",
  );
  expect(subject.meetings).toEqual([
    { days: "MW", time: "7:30-9:00 AM", room: "NGE 301" },
    { days: "F", time: "1:00-4:00 PM", room: "CL 2" },
  ]);
  const [other] = parseStudyLoad(
    "IT 316 Signal Routing 3 MW 7:30-9:00 AM NGE 301 Juan Dela Cruz",
  );
  expect(other.meetings[0].room).toBe("NGE 301");
});

test("fees, totals and section lines are not subjects", () => {
  expect(
    parseStudyLoad(
      [
        "LAB 101 Laboratory Fee 500.00",
        "BSIT 3-1 First Semester",
        "Total Units 21",
        "TOTAL 21",
        "MISC 2 Fees Assessed",
        "STUDENT 1 Signatures",
      ].join("\n"),
    ),
  ).toEqual([]);
});

test("a lab before its lecture still joins it, and a repeated line adds nothing", () => {
  const subjects = parseStudyLoad(
    [
      "IT 316L Signal Routing Lab 1 F 1:00-4:00 PM CL 2",
      "IT 316 Signal Routing 3 MW 7:30-9:00 AM NGE 301",
      "IT 316 Signal Routing 3 MW 7:30-9:00 AM NGE 301",
    ].join("\n"),
  );
  expect(subjects).toHaveLength(1);
  expect(subjects[0]).toMatchObject({ code: "IT 316", name: "Signal Routing" });
  expect(subjects[0].meetings).toHaveLength(2);
});

test("a description that wraps joins the name above it", () => {
  const [subject] = parseStudyLoad(
    "IT 316 Signal Routing and 3 MW 7:30-9:00 AM NGE 301\nFundamentals 1\nTotal Units 3",
  );
  expect(subject.name).toBe("Signal Routing and Fundamentals 1");
});

test("rows with no schedule and no units do not look like subjects", () => {
  const [row] = parseStudyLoad("ID 2023 Name: SAMPLE");
  expect(looksLikeSubject(row)).toBe(false);
  const [subject] = parseStudyLoad("CC 381 Interface Building 3");
  expect(looksLikeSubject(subject)).toBe(true);
});

test("pieces of a PDF page are put back into lines by where they sit", () => {
  const item = (str: string, x: number, y: number) => ({ str, x, y, fontSize: 10 });
  // Drawn one column at a time, as some portals do.
  const text = itemsToLines([
    [
      item("IT 316", 30, 700),
      item("GE 101", 30, 682),
      item("Signal Routing", 100, 700),
      item("Understanding the Self", 100, 682.5),
      item("3", 300, 700),
      item("3", 300, 682),
      item("MW 7:30-9:00 AM", 340, 700),
      item("TTh 10:30-12:00 PM", 340, 682),
    ],
  ]);
  expect(text).toBe(
    "IT 316 Signal Routing 3 MW 7:30-9:00 AM\nGE 101 Understanding the Self 3 TTh 10:30-12:00 PM",
  );
});

// Section, code, name, units, time, days, room, then a fee table on the same lines.
const columns = `SECTION SUBJECT DESCRIPTION UNIT TIME DAY ROOM FEE AMOUNT
AB101 GE-ABC PURPOSIVE WRITING 3.00 5:00-8:00pm T HALL12 Tuition 3000.00
CD102 IT 210 TREE STRUCTURES 2 (LEC) 2.00 3:00-5:00pm T CL 201 Athletics Fee 210.00
CD103 IT 210L TREE STRUCTURES 2 (LAB) 3.00 2:00-7:00pm/2:00-6:0 Th/F CL 201 Computer Fee 420.00
CD104 IT 211 HUMAN AND ROBOT 3.00 5:30-6:30pm/9-12nn W/Sat CL 102 Cultural Fee 160.00
INTERACTION
CD105 CC 287 MOBILE PROGRAMMING 3.00 2-5pm/8-10am Sat/Sun CL 103 Library Fee 375.00
CD106 IT 213 CAPSTONE 3.00 Guidance Fee 85.00`;

test("reads a table with the section first and the days after the time", () => {
  const subjects = parseStudyLoad(columns);
  expect(subjects.map(({ code, name, units }) => [code, name, units])).toEqual([
    ["GE-ABC", "PURPOSIVE WRITING", "3.00"],
    ["IT 210", "TREE STRUCTURES 2", "2.00"],
    ["IT 211", "HUMAN AND ROBOT INTERACTION", "3.00"],
    ["CC 287", "MOBILE PROGRAMMING", "3.00"],
  ]);
  expect(subjects.map(({ meetings }) => meetings)).toEqual([
    [{ days: "T", time: "5:00-8:00pm", room: "HALL12" }],
    [
      { days: "T", time: "3:00-5:00pm", room: "CL 201" },
      { days: "Th", time: "2:00-7:00pm", room: "CL 201" },
      // Cut off by the column: kept as written for the user to fix.
      { days: "F", time: "2:00-6:0", room: "CL 201" },
    ],
    [
      { days: "W", time: "5:30-6:30pm", room: "CL 102" },
      { days: "Sat", time: "9:00-12:00nn", room: "CL 102" },
    ],
    [
      { days: "Sat", time: "2:00-5:00pm", room: "CL 103" },
      { days: "Sun", time: "8:00-10:00am", room: "CL 103" },
    ],
  ]);
});

test("reads times with AM or PM on both ends, or cut off after a slash", () => {
  const read = (times: string) =>
    parseStudyLoad(`IT 210 Tree Structures 3 M/W ${times} CL 2`)[0].meetings.map((m) => m.time);
  expect(read("10am-12nn")).toEqual(["10:00am-12:00nn"]);
  expect(read("8:00am-5pm")).toEqual(["8:00am-5:00pm"]);
  expect(read("8-11am/1-3")).toEqual(["8:00-11:00am", "1:00-3:00"]);
});

test("leaves out a fee table beside the subjects", () => {
  const item = (str: string, x: number, y: number) => ({ str, x, y, fontSize: 7 });
  const text = itemsToLines([
    [
      ...["SECTION", "SUBJECT", "DESCRIPTION", "UNIT", "TIME", "DAY", "ROOM", "FEE"].map((str, n) =>
        item(str, n * 60, 700),
      ),
      item("AB101", 0, 685),
      item("IT 214", 60, 685),
      item("HUMAN AND ROBOT", 120, 685),
      item("3.00", 180, 685),
      item("5-6pm", 240, 685),
      item("T", 300, 685),
      item("Tuition 1,000.00", 420, 685),
      item("INTERACTION", 120, 678),
      item("Library Fee 375.00", 420, 678),
      item("AB102", 0, 665),
      item("IT 215", 60, 665),
      item("PRACTICUM", 120, 665),
      item("6.00", 180, 665),
      item("Guidance Fee 85.00", 420, 665),
    ],
  ]);
  expect(parseStudyLoad(text).map(({ name, meetings }) => [name, meetings])).toEqual([
    ["HUMAN AND ROBOT INTERACTION", [{ days: "T", time: "5:00-6:00pm", room: "" }]],
    ["PRACTICUM", []],
  ]);
});

test("a short name line with a number goes on with the name above it", () => {
  const read = (last: string) =>
    parseStudyLoad(`AB 101 Sample Kites and 3 MW 7:30-9:00 AM R1\n${last}`).map(({ name }) => name);
  expect(read("Design 1")).toEqual(["Sample Kites and Design 1"]);
  // These can be subjects with only a code.
  for (const code of ["PATHFit 1", "Math 1", "NSTP 1", "Design 1 Sample Name 3"]) {
    expect(read(code), code).toHaveLength(2);
  }
});

test("reads codes that wrap in their column or have one letter after the dash", () => {
  const item = (str: string, x: number, y: number) => ({ str, x, y, fontSize: 6.5 });
  const row = (y: number, ...cells: string[]) =>
    cells.map((str, n) => item(str, [18, 63, 111, 277, 310][n], y));
  const text = itemsToLines([
    [
      ...row(636, "SECTION", "SUBJECT", "DESCRIPTION", "UNIT", "TIME"),
      ...row(621, "AB101", "GEX-AB", "SAMPLE ENGLISH", "3.00", "AM-AM"),
      ...row(607, "AB102", "ED", "THE SAMPLE KITE AND", "3.00", "AM-AM"),
      item("101/EDUC-A1", 63, 600),
      item("THE STRING", 111, 600),
      ...row(592, "AB103", "BIO-A 2101", "SAMPLE WAVES (LEC)", "3.00", "AM-AM"),
      ...row(578, "AB104", "BIO-A 2101L", "SAMPLE WAVES (LAB)", "1.00", "AM-AM"),
      ...row(563, "AB105", "BIO-A 2102", "SAMPLE SCIENCE", "3.00", "AM-AM"),
      item("Total Units", 63, 556),
      item("13.00", 277, 556),
    ],
  ]);
  expect(parseStudyLoad(text)).toEqual([
    { code: "GEX-AB", name: "SAMPLE ENGLISH", units: "3.00", meetings: [] },
    { code: "ED 101", name: "THE SAMPLE KITE AND THE STRING", units: "3.00", meetings: [] },
    { code: "BIO-A 2101", name: "SAMPLE WAVES", units: "3.00", meetings: [] },
    { code: "BIO-A 2102", name: "SAMPLE SCIENCE", units: "3.00", meetings: [] },
  ]);
});

test("a row whose code cannot be read is not added to the name above it", () => {
  const subjects = parseStudyLoad(
    "SECTION SUBJECT DESCRIPTION UNIT\nZZ901 QRS-TU KITE MAKING 3.00\nZZ902 XY THE PAPER BOAT AM-AM",
  );
  expect(subjects.map(({ name }) => name)).toEqual(["KITE MAKING"]);
});

test("reads days written in capitals, before or after the time", () => {
  const [before, after] = parseStudyLoad(
    "IT 316 Web Systems 3.00 TTH 7:30-9:00 AM NGE 301\nGE 102 Purposive Communication 3.00 1:00-2:30 PM MTH RM 5",
  );
  expect(before.meetings).toEqual([{ days: "TTH", time: "7:30-9:00 AM", room: "NGE 301" }]);
  expect(after.meetings).toEqual([{ days: "MTH", time: "1:00-2:30 PM", room: "RM 5" }]);
  expect(parseStudyLoad("PE 4 Team Sports 2.00 SAT 8:00-10:00 AM GYM")[0].meetings[0].days).toBe(
    "SAT",
  );
});

test("a subject with no class time is kept when its name has a word like fee or assess", () => {
  expect(
    parseStudyLoad(
      ["PED 101 Assessment of Learning 3.00 TBA", "HM 104 Coffee and Tea Service 3"].join("\n"),
    ).map(({ code, name }) => [code, name]),
  ).toEqual([
    ["PED 101", "Assessment of Learning"],
    ["HM 104", "Coffee and Tea Service"],
  ]);
});

test("each day, time and room may be as long as the message says", () => {
  const meeting = { days: "M".repeat(40), time: "7:30-9:00 AM", room: "NGE 301" };
  expect(meetingSchema.safeParse(meeting).success).toBe(true);
  const long = meetingSchema.safeParse({ ...meeting, days: "M".repeat(41) });
  expect(long.error?.issues[0].message).toBe(
    "Use 40 characters or fewer for each day, time and room.",
  );
});

test("a slash between two class times is not read as a room", () => {
  const [math] = parseStudyLoad("MATH 101 Calculus 3.00 M 7:30-9:00 AM / Th 1:00-2:30 PM Rm 5");
  expect(math.meetings).toEqual([
    { days: "M", time: "7:30-9:00 AM", room: "" },
    { days: "Th", time: "1:00-2:30 PM", room: "Rm 5" },
  ]);
});

test("a capital building code after the time is a room, not days", () => {
  const rooms = parseStudyLoad(
    [
      "IT 316 Web Systems 3.00 7:30-9:00 AM SU 201",
      "IT 317 Networks 3.00 1:00-2:30 PM TH 105",
      "IT 318 Databases 3.00 9:00-10:30 AM SA 2",
      "IT 319 Design 3.00 7:30-9:00 AM SU 201B",
      "IT 320 Security 3.00 1:00-2:30 PM TH 105A, Bldg 2",
      "IT 321 Ethics 3.00 9:00-10:30 AM SA 2-01",
    ].join("\n"),
  ).map(({ meetings }) => meetings[0]);
  expect(rooms).toEqual([
    { days: "", time: "7:30-9:00 AM", room: "SU 201" },
    { days: "", time: "1:00-2:30 PM", room: "TH 105" },
    { days: "", time: "9:00-10:30 AM", room: "SA 2" },
    { days: "", time: "7:30-9:00 AM", room: "SU 201B" },
    { days: "", time: "1:00-2:30 PM", room: "TH 105A" },
    { days: "", time: "9:00-10:30 AM", room: "SA 2-01" },
  ]);
  // Days in capitals before a room with no digit in its first word still read.
  const [nge] = parseStudyLoad("IT 316 Web Systems 3.00 7:30-9:00 AM TTH NGE 301");
  expect(nge.meetings[0]).toEqual({ days: "TTH", time: "7:30-9:00 AM", room: "NGE 301" });
});

test("a total with units, and nothing else, is not a subject", () => {
  expect(parseStudyLoad(["Total Units 6.00", "TOTAL 9.00", "TOTAL 21 6.00"].join("\n"))).toEqual(
    [],
  );
});

test("a room word with only accented letters is kept", () => {
  const [row] = parseStudyLoad("IT 316 Web Systems 3.00 MW 7:30-9:00 AM É 4");
  expect(row.meetings[0].room).toBe("É 4");
});

test("capital days before a room with a digit in it are still days", () => {
  const meetings = parseStudyLoad(
    [
      "IT 316 Web Systems 3.00 7:30-9:00 AM TTH RM101",
      "PE 4 Team Sports 2.00 8:00-10:00 AM SAT GYM2",
      "IT 317 Networks 3.00 1:00-2:30 PM TTH NGE-301",
    ].join("\n"),
  ).map(({ meetings }) => meetings[0]);
  expect(meetings).toEqual([
    { days: "TTH", time: "7:30-9:00 AM", room: "RM101" },
    { days: "SAT", time: "8:00-10:00 AM", room: "GYM2" },
    { days: "TTH", time: "1:00-2:30 PM", room: "NGE-301" },
  ]);
});

test("a fee or a subtotal with units is not a subject", () => {
  expect(parseStudyLoad(["SUBTOTAL 21", "LIB 1 Library Fee 5.00"].join("\n"))).toEqual([]);
});

const HEADER = "SECTION SUBJECT DESCRIPTION UNIT TIME DAY ROOM";

test("under a section, subject and description header, a code can have any shape", () => {
  const subjects = parseStudyLoad(
    [
      "MAY 2031",
      HEADER,
      "ZZ901 QRSTU KITE MAKING 3.00",
      "ZZ902 XY THE PAPER BOAT 3.00",
      "ZZ903 XY THE PAPER PLANE 3.00",
      "ZZ904 K MAJOR 2 SAND CASTLES 2 3.00 6-9pm F LAB 77",
    ].join("\n"),
  );
  expect(subjects.map(({ code, name }) => [code, name])).toEqual([
    ["QRSTU", "KITE MAKING"],
    // Only a part of each code was read, so they are not the same subject.
    ["XY", "THE PAPER BOAT"],
    ["XY", "THE PAPER PLANE"],
    ["K MAJOR 2", "SAND CASTLES 2"],
  ]);
});

test("a lab joins its lecture even when a photo misread a letter of either", () => {
  const names = (...lines: string[]) =>
    parseStudyLoad([HEADER, ...lines].join("\n")).map(({ name }) => name);
  expect(names("ZZ1 XYZQ 4507 KITES (LEC) 3.00", "ZZ2 XYZ-Q4507L KITES (LAB) 1.00")).toEqual([
    "KITES",
  ]);
  expect(names("ZZ1 XYZO 4507 KITES (LEC) 3.00", "ZZ2 XYZ-Q 4507L KITEB (LAB) 1.00")).toEqual([
    "KITES",
  ]);
  // Another number, or another name, is another subject.
  expect(
    names(
      "ZZ1 XYZ 4507 KITES (LEC) 3.00",
      "ZZ2 XYZ 4508L KITES (LAB) 1.00",
      "ZZ3 QRS 4507L BOATS (LAB) 1.00",
    ),
  ).toHaveLength(3);
});

test("lists the lines among the subjects that were not read", () => {
  const { subjects, unread, merged } = readStudyLoad(
    [
      "Consultation 1:00-2:00 PM",
      "Code Description Units Days Time Room",
      "XY 4507 Kite Making 3 MW 6:15-7:45 AM LAB 77",
      "and Flying",
      "#? Sample Knitting 2 F 1:15-3:15 PM LAB 78",
      "Sample Baking 300",
      "Library Fee 5.00",
      "Total Units 8.00",
      "Office hours 1:00-2:00 PM",
    ].join("\n"),
  );
  expect(subjects.map(({ name }) => name)).toEqual(["Kite Making and Flying"]);
  expect(unread).toEqual(["#? Sample Knitting 2 F 1:15-3:15 PM LAB 78", "Sample Baking 300"]);
  expect(merged).toBe(false);
  expect(readStudyLoad(load).unread).toEqual([]);
});

test("says when everything ran together into one row", () => {
  const merged = (...lines: string[]) => readStudyLoad(lines.join("\n")).merged;
  expect(merged("XY 4507 KITE MAKING 300 ZZ1 PAPER BOATS 300")).toBe(true);
  expect(merged("XY 4507 KITE MAKING", "PAPER BOATS")).toBe(true);
  expect(merged("XY 4507 KITE MAKING")).toBe(false);
  expect(merged("XY 4507 KITE MAKING 3.00", "AND FLYING")).toBe(false);
  expect(merged("XY 4507 KITE MAKING", "XY 4508 PAPER BOATS")).toBe(false);
  expect(merged("Nothing here")).toBe(false);
});

test("writes a name in capitals as Title Case, but for codes and Roman numerals", () => {
  for (const [name, title] of [
    ["THE BAKER AND THE PAPER BOAT", "The Baker and the Paper Boat"],
    ["KITE MAKING II: THE WINDY DAY", "Kite Making II: The Windy Day"],
    ["KNITTING FOR IT 2A (LEC)", "Knitting for IT 2A (Lec)"],
    ["NSTP 1/CWTS", "NSTP 1/CWTS"],
    ["THE BAKER'S E-GARDEN", "The Baker's E-Garden"],
    ["PAPEL NA PIÑATA", "Papel Na Piñata"],
    ["CIVIL MIX XIV", "Civil Mix XIV"],
    // Not in capitals, or too short to tell.
    ["Kites in the IT Room", "Kites in the IT Room"],
    ["PE 3", "PE 3"],
  ]) {
    expect(titleCase(name), name).toBe(title);
  }
});

test("the lecture wins when its lab comes first", () => {
  for (const lab of ["XY 4507L Kites (LAB) 1.00", "XV 4507L Kites (LAB) 1.00"]) {
    expect(parseStudyLoad([lab, "XY 4507 Kites (LEC) 3.00"].join("\n")), lab).toEqual([
      { code: "XY 4507", name: "Kites", units: "3.00", meetings: [] },
    ]);
  }
});

test("keeps a subject above the first section header, but not a date", () => {
  const subjects = parseStudyLoad(
    ["MAY 2031", "XY 4507 Kite Making 3.00", HEADER, "ZZ901 QRS-TU PAPER BOATS 3.00"].join("\n"),
  );
  expect(subjects.map(({ name }) => name)).toEqual(["Kite Making", "PAPER BOATS"]);
});

test("a code alone on its line is not joined to the subject above when its row goes on below", () => {
  const { subjects, unread } = readStudyLoad(
    [
      "Math 1 Paper Boats 3.00 8:00-9:00 AM MWF R1",
      "Kiting 1",
      "Flying 3.00 9:00-10:00 AM MWF R2",
    ].join("\n"),
  );
  expect(subjects.map(({ code, name }) => [code, name])).toEqual([
    ["MATH 1", "Paper Boats"],
    ["KITING 1", ""],
  ]);
  expect(unread).toHaveLength(1);
  // A total below a wrapped name is not the rest of a row.
  const wrapped = ["AB 101 Sample Kites and 3.00", "Design 1", "Total Units 8.00"].join("\n");
  expect(parseStudyLoad(wrapped).map(({ name }) => name)).toEqual(["Sample Kites and Design 1"]);
  // Nor is a second class time.
  const twice = [
    "AB 101 Sample Kites and 3.00 8:00-9:00 AM MW R1",
    "Design 1",
    "TTh 1:00-2:00 PM R2",
  ].join("\n");
  expect(parseStudyLoad(twice).map(({ name }) => name)).toEqual(["Sample Kites and Design 1"]);
});
