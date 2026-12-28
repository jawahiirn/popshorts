import { describe, expect, it } from "vitest";
import { emailListed } from "../src";

describe("emailListed", () => {
  it("matches a listed address whatever its case", () => {
    expect(emailListed("Owner@x.com, other@x.com", "owner@X.com")).toBe(true);
  });
  it("lists nobody when unset, and everyone for *", () => {
    expect(emailListed(undefined, "a@x.com")).toBe(false);
    expect(emailListed("", "")).toBe(false);
    expect(emailListed("*", "a@x.com")).toBe(true);
  });
});
