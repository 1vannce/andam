import {
  AtomIcon,
  BankIcon,
  BarbellIcon,
  BookIcon,
  BookOpenTextIcon,
  CalculatorIcon,
  ChalkboardTeacherIcon,
  ChartLineUpIcon,
  CodeIcon,
  CookingPotIcon,
  CpuIcon,
  DatabaseIcon,
  DnaIcon,
  FlaskIcon,
  LeafIcon,
  MountainsIcon,
  PaletteIcon,
  WaveSineIcon,
} from "@phosphor-icons/react/ssr";
import { expect, test } from "vitest";
import { subjectIcon } from "./subject-icons";

test.each([
  ["Cell Biology", DnaIcon],
  ["WAVES AND OPTICS", WaveSineIcon],
  ["General Physics 1", AtomIcon],
  ["Environmental Science", LeafIcon],
  ["Earth Science", MountainsIcon],
  ["Science 7", FlaskIcon],
  ["Teaching Science in the Elementary Grades", ChalkboardTeacherIcon],
  ["Computer Science", CpuIcon],
  ["Data Science", CpuIcon],
  ["Political Science", BankIcon],
  ["Home Economics", CookingPotIcon],
  ["Economics", ChartLineUpIcon],
  ["P.E.", BarbellIcon],
  ["DATABASE MANAGEMENT SYSTEMS", DatabaseIcon],
  ["APPLICATIONS DEVELOPMENT AND EMERGING TECHNOLOGIES", CodeIcon],
  ["FUNCTIONAL ENGLISH", BookOpenTextIcon],
  ["Mathematics in the Modern World", CalculatorIcon],
  ["PE 1", BarbellIcon],
  ["Physical Education", BarbellIcon],
  ["Art Appreciation", PaletteIcon],
  ["The Teaching Profession", ChalkboardTeacherIcon],
])("%s has its own icon", (name, icon) => {
  expect(subjectIcon(name)).toBe(icon);
});

test("a name with no known word gets a book, and part of a word does not count", () => {
  expect(subjectIcon("Juan's project")).toBe(BookIcon);
  expect(subjectIcon("Party planning")).toBe(BookIcon);
  expect(subjectIcon("")).toBe(BookIcon);
});
