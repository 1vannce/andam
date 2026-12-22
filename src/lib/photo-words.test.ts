import { expect, test } from "vitest";
import { itemsToLines } from "./page-lines";
import { piecesOf, type ReadBlock } from "./photo-words";
import { parseStudyLoad, readStudyLoad } from "./study-load";

// Lines as the reader gives them: words with a wide gap where there is a tab.
const read = (...lines: string[]): ReadBlock[] => [
  {
    paragraphs: lines.map((line, n) => {
      const y = 100 + n * 60;
      let x = 50;
      const words = line.split(/(?=[ \t])/).map((part) => {
        x += part.startsWith("\t") ? 80 : 10;
        const text = part.trim();
        const bbox = { x0: x, y0: y, x1: x + text.length * 18, y1: y + 30 };
        x = bbox.x1;
        return { text, confidence: text === "smudge" ? 12 : 90, bbox };
      });
      const bbox = { x0: 50, y0: y, x1: x, y1: y + 30 };
      return { lines: [{ words, bbox, baseline: { ...bbox, y0: y + 30 } }] };
    }),
  },
];
const linesOf = (...lines: string[]) => itemsToLines([piecesOf(read(...lines))]).split("\n");

test("keeps the lines in order, and leaves out smudges and what is left of table lines", () => {
  expect(linesOf("First line", "|IT\t[Second] smudge | —")).toEqual(["First line", "IT Second"]);
});

test("puts back the dots lost in a class time and in units", () => {
  const time = (line: string) => linesOf(line)[0];
  for (const lost of ["7.30-9.00 AM", "730-900 AM", "7 30-9 00 AM", "730900AM", "7:30 - 9:00 AM"]) {
    expect(time(lost), lost).toBe("7:30-9:00 AM");
  }
  expect(time("1030-1200 PM")).toBe("10:30-12:00 PM");
  expect(time("Networking 30 MW")).toBe("Networking 3.0 MW");
  expect(time("Networking 3 0 TTh")).toBe("Networking 3.0 TTh");
  expect(time("Networking 30 TTH")).toBe("Networking 3.0 TTH");
});

test("leaves other numbers as they were read", () => {
  for (const line of ["IT 316 Grade 30 students", "Room 1030", "2020-98765", "7:30-9:00"]) {
    expect(linesOf(line)).toEqual([line]);
  }
});

test("gives lines the study load reader understands", () => {
  const pieces = piecesOf(
    read("IT 316\tSystems Integration\t30\tMW\t730-9.00 AM\tNGE 301", "GE 101\tEthics\t3.0\tF"),
  );
  expect(parseStudyLoad(itemsToLines([pieces]))[0]).toEqual({
    code: "IT 316",
    name: "Systems Integration",
    units: "3.0",
    meetings: [{ days: "MW", time: "7:30-9:00 AM", room: "NGE 301" }],
  });
});

// A scanned table, each word where its column is. "?" before a word is one the reader was
// not sure of, as it is with most codes.
const X: Record<string, number> = {
  section: 80,
  subject: 240,
  name: 410,
  unit: 985,
  time: 1095,
  day: 1330,
  fee: 1600,
};
type Row = Partial<Record<keyof typeof X, string>>;
// `headings` moves a heading away from where its column starts.
const table = (rows: Row[], header: Row = {}, headings: Partial<typeof X> = {}): ReadBlock[] => [
  {
    paragraphs: [
      {
        lines: [
          {
            section: "SECTION",
            subject: "SUBJECT",
            name: "DESCRIPTION",
            unit: "UNlT",
            time: "TlME",
            day: "DAY",
            fee: "FEE",
            ...header,
          },
          ...rows,
        ].map((row, n) => {
          const y = 100 + n * 54;
          const words = Object.entries(row).flatMap(([column, text]) => {
            let x = (n === 0 && headings[column]) || X[column];
            return text!.split(" ").map((part) => {
              const word = part.replace(/^\?/, "");
              const bbox = { x0: x, y0: y, x1: x + word.length * 14, y1: y + 30 };
              x = bbox.x1 + 8;
              return { text: word, confidence: part.startsWith("?") ? 3 : 90, bbox };
            });
          });
          const bbox = { x0: 80, y0: y, x1: 2000, y1: y + 30 };
          return { words, bbox, baseline: { ...bbox, y0: y + 30 } };
        }),
      },
    ],
  },
];
const SCAN: Row[] = [
  { section: "£Z901", subject: "?QRSTU", name: "KITE MAKING", unit: "300", time: "PMxx" },
  { section: "?ZZ9O2", subject: "?XY", name: "THE PAPER BOAT", unit: "3.00", fee: "Sample 300" },
  { subject: "?45S/QrsT8" },
  { section: "ZZ903", subject: "XY 4507", name: "SAND CASTLES", unit: "3 00", time: "PMxx" },
  { name: "AND MOATS" },
  { section: "?ZZgoa", subject: "?XYZQ ?4508", name: "?CLOUD WATCHING", unit: "ao", time: "?Pxx" },
  { section: "ZZ905", subject: "?KM!", name: "SAMPLE KNITTING", unit: "100", fee: "Total" },
  { section: "ZZ906", name: "SAMPLE BAKING", unit: "300" },
  { subject: "Total", name: "Units", unit: "16.00" },
];

test("reads a scanned table by its columns, even with codes the reader was not sure of", () => {
  const subjects = parseStudyLoad(itemsToLines([piecesOf(table(SCAN))]));
  expect(subjects.map(({ code, name, units }) => [code, name, units])).toEqual([
    ["QRSTU", "KITE MAKING", "3.00"],
    ["XY 45S", "THE PAPER BOAT", "3.00"],
    ["XY 4507", "SAND CASTLES AND MOATS", "3.00"],
    ["XYZQ 4508", "CLOUD WATCHING", "3.0"],
    ["KM1", "SAMPLE KNITTING", "1.00"],
    ["ZZ906", "SAMPLE BAKING", "3.00"],
  ]);
});

test("finds the table when a letter of its header was misread", () => {
  const read = (header: Row) =>
    parseStudyLoad(itemsToLines([piecesOf(table(SCAN, header))])).length;
  expect(read({ subject: "?SUBJEKT", section: "?SECTlON" })).toBe(6);
});

test("mends units in a table with the code first, and leaves the rest of the page", () => {
  const rows = [
    { subject: "XY 4507", name: "Kites 300", unit: "300", day: "MW" },
    { subject: "XY 4508", name: "Boats", unit: "3", day: "F" },
    { subject: "Total", unit: "600" },
    { subject: "Room", unit: "300" },
  ];
  const header = { section: "", subject: "CODE", unit: "UNITS", fee: "ROOM" };
  expect(
    itemsToLines([piecesOf(table(rows, header))])
      .split("\n")
      .slice(1),
  ).toEqual(["XY 4507 Kites 300 3.00 MW", "XY 4508 Boats 3 F", "Total 600", "Room 300"]);
});

test("a row with its own units is a subject, even when its section was not read", () => {
  const rows: Row[] = [
    { subject: "XY 4507", name: "KITE MAKING", unit: "300" },
    { section: "ZZ902", subject: "XY 4508", name: "PAPER BOATS", unit: "300" },
    { section: "Z", subject: "XY 4509", name: "SAND CASTLES", unit: "300" },
  ];
  const subjects = parseStudyLoad(itemsToLines([piecesOf(table(rows))]));
  expect(subjects.map(({ code, name }) => [code, name])).toEqual([
    ["XY 4507", "KITE MAKING"],
    ["XY 4508", "PAPER BOATS"],
    ["XY 4509", "SAND CASTLES"],
  ]);
});

test("leaves what is below the table as it was read, even with no total", () => {
  const footer = { section: "Prepared", subject: "by Sample", name: "Person, Kite Office" };
  const rows: Row[] = [
    { section: "ZZ901", subject: "XY 4507", name: "KITE MAKING", unit: "300" },
    { section: "ZZ902", subject: "XY 4508", name: "PAPER BOATS", unit: "300" },
  ];
  const last = (...more: Row[]) =>
    itemsToLines([piecesOf(table([...rows, ...more]))])
      .split("\n")
      .at(-1);
  // Close under the subjects, and far below them, where units can be anything.
  expect(last(footer)).toBe("Prepared by Sample Person, Kite Office");
  expect(last({}, {}, {}, {}, { ...footer, unit: "300", time: "Room" })).toBe(
    "Prepared by Sample Person, Kite Office 300 Room",
  );
});

test("a total in a subject's name does not end the table", () => {
  const rows: Row[] = [
    { section: "ZZ901", subject: "XY 4507", name: "TOTAL KITE MAKING", unit: "300" },
    { section: "ZZ902", subject: "?QRSTU", name: "PAPER BOATS", unit: "300" },
    { subject: "Total", name: "Units", unit: "600" },
  ];
  const { subjects, unread } = readStudyLoad(itemsToLines([piecesOf(table(rows))]));
  expect(subjects.map(({ code, name }) => [code, name])).toEqual([["QRSTU", "PAPER BOATS"]]);
  // It could be a total, so the user is told of it.
  expect(unread).toEqual(["ZZ901 XY 4507 TOTAL KITE MAKING 3.00"]);
});

test("only a short part of a code, close under a row, goes on with that row's code", () => {
  const read = (...rows: Row[]) => {
    const above = { section: "ZZ901", subject: "XY", name: "KITE MAKING", unit: "300" };
    const { subjects, unread } = readStudyLoad(itemsToLines([piecesOf(table([above, ...rows]))]));
    return [subjects.map(({ code, name }) => `${code} ${name}`), unread];
  };
  expect(read({ subject: "4507/QrsT8" })).toEqual([["XY 4507 KITE MAKING"], []]);
  // A whole code of its own is another subject, though its section and units were not read.
  for (const subject of ["XY 4508", "QRS-VW"]) {
    expect(read({ subject, name: "PAPER BOATS" }), subject).toEqual([
      ["XY KITE MAKING", `${subject} PAPER BOATS`],
      [],
    ]);
  }
  // Far below, or too long.
  expect(read({}, { subject: "4507" })[0][0]).not.toMatch(/^XY 4507/);
  expect(read({ subject: "Signed by Sample Person" })[0][0]).toMatch(/^XY KITE MAKING/);
});

test("keeps the days and AM or PM of a class time, wherever its column is", () => {
  const read = (row: Row, header: Row = {}) => {
    const full = { section: "ZZ901", subject: "XY 4507", name: "KITE MAKING", unit: "300", ...row };
    return parseStudyLoad(itemsToLines([piecesOf(table([full], header))]))[0];
  };
  const afternoon = [{ days: "MW", time: "1:00-4:00 PM", room: "" }];
  expect(read({ time: "1-4 PM", day: "MW" }).meetings).toEqual(afternoon);
  expect(read({ time: "MW", day: "1-4 PM" }, { time: "DAYS", day: "TIME" }).meetings).toEqual(
    afternoon,
  );
  expect(read({ time: "730-9 00 AM", day: "TTH" }).meetings).toEqual([
    { days: "TTH", time: "7:30-9:00 AM", room: "" },
  ]);
  expect(read({ time: "9-12 NN", day: "Sat" }).meetings).toEqual([
    { days: "Sat", time: "9:00-12:00 NN", room: "" },
  ]);
  // What is left of an empty time is not a part of the name, even with no units.
  expect(read({ unit: "", time: "PMxx" }).name).toBe("KITE MAKING");
});

test("reads a row whole when its columns do not start under their headings", () => {
  const rows: Row[] = [
    { section: "ZZ901", subject: "XY 4507", name: "KITE MAKING", unit: "300" },
    { section: "ZZ902", subject: "QRS-TU", name: "PAPER BOATS", unit: "300" },
    { name: "AND RIVERS" },
    { section: "ZZ903", subject: "K MAJOR 2", name: "SAND CASTLES", unit: "300" },
  ];
  const read = (headings: Partial<typeof X>) =>
    parseStudyLoad(itemsToLines([piecesOf(table(rows, {}, headings))])).map(
      ({ code, name }) => `${code}: ${name}`,
    );
  const subjects = [
    "XY 4507: KITE MAKING",
    "QRS-TU: PAPER BOATS AND RIVERS",
    "K MAJOR 2: SAND CASTLES",
  ];
  expect(read({})).toEqual(subjects);
  expect(read({ name: 620 })).toEqual(subjects);
  expect(read({ subject: 290 })).toEqual(subjects);
});

test("keeps every word of a name under a heading with TITLE in it", () => {
  const rows: Row[] = [
    { section: "ZZ901", subject: "XY 4507", name: "KITE MAKING AND ?FLYING", unit: "300" },
  ];
  for (const name of ["TITLE", "DESCRIPTIVE TITLE", "Descriptive Title"]) {
    // "TITLE" on its own, and over the second half of the names.
    const subjects = parseStudyLoad(itemsToLines([piecesOf(table(rows, { name }))]));
    expect(subjects.map(({ code, name }) => [code, name]), name).toEqual([
      ["XY 4507", "KITE MAKING AND FLYING"],
    ]);
  }
  // The time's own heading can be misread, and what is left of an empty time still goes.
  for (const time of ["TIME", "TlME", "T1ME", "THE", "TINE"]) {
    const row = { ...rows[0], unit: "", time: "PMxx" };
    const [subject] = parseStudyLoad(itemsToLines([piecesOf(table([row], { time }))]));
    expect(subject.name, time).toBe("KITE MAKING AND FLYING");
  }
});

test("joins the number of a code of two words that wraps before it", () => {
  // The line with the number is `aside` from its column, as it can be in a photo.
  const read = (aside: number, ...rows: Row[]) => {
    const blocks = table(rows);
    for (const { words } of blocks[0].paragraphs.flatMap(({ lines }) => lines)) {
      for (const { text, bbox } of words) if (/^(?:2|4507\/.+)$/.test(text)) bbox.x0 += aside;
    }
    return parseStudyLoad(itemsToLines([piecesOf(blocks)])).map(({ code, name }) => [code, name]);
  };
  const boats = { section: "ZZ902", subject: "XY 4508", name: "PAPER BOATS", unit: "300" };
  for (const letters of ["QR STUV", "K MAJOR"]) {
    const kites = { section: "ZZ901", subject: letters, name: "KITE MAKING", unit: "300" };
    for (const aside of [0, 6]) {
      expect(read(aside, kites, { subject: "2" }, boats), `${letters}, ${aside}`).toEqual([
        [`${letters} 2`, "KITE MAKING"],
        ["XY 4508", "PAPER BOATS"],
      ]);
      const second = { subject: "2", name: "AND FLYING" };
      expect(read(aside, kites, second, boats), `${letters}, ${aside}`).toEqual([
        [`${letters} 2`, "KITE MAKING AND FLYING"],
        ["XY 4508", "PAPER BOATS"],
      ]);
    }
  }
  // With a second code after a slash, which is left out.
  for (const letters of ["XY", "QR STUV"]) {
    const kites = { section: "ZZ901", subject: letters, name: "KITE MAKING", unit: "300" };
    for (const subject of ["4507/QrsT8", "4507/QRS-A1"]) {
      for (const aside of [0, 6]) {
        const message = `${letters}, ${subject}, ${aside}`;
        expect(read(aside, kites, { subject }, boats), message).toEqual([
          [`${letters} 4507`, "KITE MAKING"],
          ["XY 4508", "PAPER BOATS"],
        ]);
        const second = { subject, name: "AND FLYING" };
        expect(read(aside, kites, second, boats), message).toEqual([
          [`${letters} 4507`, "KITE MAKING AND FLYING"],
          ["XY 4508", "PAPER BOATS"],
        ]);
      }
    }
  }
});
