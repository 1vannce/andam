import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { requireSsl } from "./require-ssl";

// Reads the setting the driver ends up with. Creating a client does not connect.
const driverSsl = (url: string) => postgres(requireSsl(url)).options.ssl;

describe("requireSsl", () => {
  it("makes the driver encrypt when the URL says nothing", () => {
    expect(driverSsl("postgresql://user:pass@db.example:6543/postgres")).toBe("require");
  });

  it("keeps other options in the URL", () => {
    const url = "postgresql://user:pass@db.example:6543/postgres?application_name=andam";
    expect(driverSsl(url)).toBe("require");
    expect(requireSsl(url)).toContain("application_name=andam");
  });

  it("leaves a mode that is already set", () => {
    expect(driverSsl("postgresql://user:pass@127.0.0.1:5432/postgres?sslmode=disable")).toBe(false);
    expect(driverSsl("postgresql://user:pass@db.example:6543/postgres?sslmode=verify-full")).toBe("verify-full");
  });
});
