import { describe, expect, it } from "vitest";
import { stateMatches } from "@/lib/auth/pkce";

describe("stateMatches (SSO callback login CSRF check)", () => {
  it("accepts the state stored when sign-in started", () => {
    expect(stateMatches("abc123", "abc123")).toBe(true);
  });

  it("refuses a different state", () => {
    expect(stateMatches("attacker", "abc123")).toBe(false);
  });

  it("refuses when either side is missing", () => {
    expect(stateMatches(null, "abc123")).toBe(false);
    expect(stateMatches("abc123", null)).toBe(false);
    expect(stateMatches(undefined, undefined)).toBe(false);
    expect(stateMatches("", "")).toBe(false);
  });
});
