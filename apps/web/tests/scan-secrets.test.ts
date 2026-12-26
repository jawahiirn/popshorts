import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script without types
import { scan } from "../../../scripts/scan-secrets.mjs";

const dirs: string[] = [];
function fixture(content: string) {
  const dir = mkdtempSync(join(tmpdir(), "scan-"));
  dirs.push(dir);
  mkdirSync(join(dir, "static"));
  writeFileSync(join(dir, "static", "app.js"), content);
  return dir;
}
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe("secret scan", () => {
  it("ignores code that only mentions a key header", () => {
    const { hits } = scan([fixture('if (k.indexOf("-----BEGIN ' + 'PRIVATE KEY-----") !== 0) throw 1')]);
    expect(hits).toEqual([]);
  });

  it("passes ordinary built code", () => {
    const { hits, files } = scan([fixture('const a="hello";console.log(process.env.NODE_ENV)')]);
    expect(files).toBe(1);
    expect(hits).toEqual([]);
  });

  // Fake values assembled at run time so this file holds no real-looking secret.
  it.each([
    ["database URL", "postgres" + "ql://user:hunter2pw@host.example/db"],
    ["AWS key", "AK" + "IA" + "ABCDEFGHIJKLMNOP"],
    ["private key", "-----BEGIN " + "PRIVATE KEY-----\\n" + "A".repeat(60)],
    ["secret assignment", 'BETTER_AUTH_SECRET="' + "x".repeat(24) + '"'],
    ["Trigger key", "tr_" + "prod_" + "a".repeat(24)],
  ])("finds a %s", (_name, value) => {
    const { hits } = scan([fixture(`var x="${value}";`.replace('=""', "=").replace(/^var x="(BETTER.*)";$/, "$1"))]);
    expect(hits.length).toBeGreaterThan(0);
  });
});
