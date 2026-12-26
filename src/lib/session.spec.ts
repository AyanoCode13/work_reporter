import { describe, expect, it } from "vitest";
import { safePath } from "./session";

describe("safePath", () => {
  it("defaults missing and root callbacks to the dashboard", () => {
    expect(safePath(undefined)).toBe("/dashboard");
    expect(safePath(null)).toBe("/dashboard");
    expect(safePath("")).toBe("/dashboard");
    expect(safePath("/")).toBe("/dashboard");
  });

  it("keeps a private page path so sign-in can return there", () => {
    expect(safePath("/week")).toBe("/week");
    expect(safePath("/settings")).toBe("/settings");
    expect(safePath("/dashboard")).toBe("/dashboard");
    expect(safePath("/dashboard?day=2026-12-15")).toBe("/dashboard?day=2026-12-15");
  });

  it("rejects open redirects and falls back to the dashboard", () => {
    expect(safePath("https://example.com")).toBe("/dashboard");
    expect(safePath("//evil.example")).toBe("/dashboard");
    expect(safePath("/\\evil")).toBe("/dashboard");
  });
});
