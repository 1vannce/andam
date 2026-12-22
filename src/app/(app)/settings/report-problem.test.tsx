import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ReportProblem, reportLink } from "./report-problem";

test("the email link keeps its subject and text whole", () => {
  const link = new URL(reportLink("help@example.com", "Problem: A & B", "What happened:"));
  expect(link.protocol + link.pathname).toBe("mailto:help@example.com");
  expect([...link.searchParams]).toEqual([
    ["subject", "Problem: A & B"],
    ["body", "What happened:\r\n"],
  ]);
});

test("shows the address as text too, for a device with no mail app", () => {
  const html = renderToStaticMarkup(<ReportProblem email="help@example.com" />);
  expect(html).toContain(">help@example.com</p>");
  expect(html).toContain('href="mailto:help@example.com?subject=Problem%20in%20Andam&amp;body=');
});
