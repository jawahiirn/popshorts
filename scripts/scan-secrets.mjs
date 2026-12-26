// Scans built files for key and connection-string patterns. Usage: node scripts/scan-secrets.mjs <dir> [<dir>...]
// Prints the file and pattern name only, never the matched text.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const patterns = [
  ["database URL with password", /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:@/"']+:[^\s@/"']+@/],
  // The header followed by key material, not a library that merely mentions the header.
  ["private key block", /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----(?:\\r|\\n|\s)*[A-Za-z0-9+/]{40,}/],
  ["AWS access key id", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["OpenAI or Anthropic style key", /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}\b/],
  ["Replicate token", /\br8_[A-Za-z0-9]{30,}\b/],
  ["Trigger.dev secret key", /\btr_(?:dev|prod|stg)_[A-Za-z0-9]{16,}\b/],
  ["Neon API key", /\bnapi_[a-z0-9]{40,}\b/],
  ["Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ["secret assignment", /\b(?:[A-Z][A-Z0-9_]*_)?(?:SECRET|PASSWORD|API_KEY|PRIVATE_KEY|TOKEN)\s*[:=]\s*["'][^"'\s]{12,}["']/],
];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const info = statSync(path);
    if (info.isDirectory()) {
      if (name === "cache") continue; // build cache, not shipped
      yield* walk(path);
    } else if (info.size < 20 * 1024 * 1024) {
      yield path;
    }
  }
}

export function scan(dirs) {
  const hits = [];
  let files = 0;
  for (const dir of dirs) {
    for (const file of walk(dir)) {
      files++;
      const text = readFileSync(file, "latin1");
      for (const [name, re] of patterns) if (re.test(text)) hits.push({ file, name });
    }
  }
  return { files, hits };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dirs = process.argv.slice(2);
  if (dirs.length === 0) {
    console.error("usage: node scripts/scan-secrets.mjs <dir> [<dir>...]");
    process.exit(2);
  }
  try {
    for (const d of dirs) statSync(d);
  } catch {
    console.error("scan-secrets: directory not found (build first):", dirs.join(", "));
    process.exit(2);
  }
  const { files, hits } = scan(dirs);
  if (files === 0) {
    console.error("scan-secrets: no files scanned");
    process.exit(2);
  }
  for (const h of hits) console.error(`FOUND ${h.name} in ${h.file}`);
  console.log(`scan-secrets: ${files} files scanned, ${hits.length} finding(s)`);
  process.exit(hits.length ? 1 : 0);
}
