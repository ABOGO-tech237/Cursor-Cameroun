import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { LINKS } from "./links";

const ROOT = process.cwd();
const SKIP_DIRS = new Set(["node_modules", ".next", ".git"]);
/** Le filtre des cartes cite les mots interdits pour les refuser. */
const ALLOW_FILES = new Set([path.normalize("src/lib/cards/text.ts")]);

function filesUnder(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) filesUnder(full, found);
    else if (/\.(ts|tsx|json|md|html)$/.test(entry) && !entry.endsWith(".test.ts")) found.push(full);
  }
  return found;
}

function hits(source: string): string[] {
  const text = source.replace(/luma\.com\/spacexai-b7hw/gi, "");
  const found: string[] = [];
  if (/officiel/i.test(text)) found.push("officiel");
  if (/official/i.test(text)) found.push("official");
  if (/spacexai/i.test(text)) found.push("spacexai");
  if (/spacex(?!si)/i.test(text)) found.push("spacex");
  return found;
}

describe("mots interdits dans le contenu du site", () => {
  it("ne laisse ni « officiel », ni « official », ni SpaceXAI, ni SpaceX seul", () => {
    const files = [
      ...filesUnder(path.join(ROOT, "src")),
      ...filesUnder(path.join(ROOT, "messages")),
      ...filesUnder(path.join(ROOT, "public")),
      path.join(ROOT, "README.md"),
      path.join(ROOT, "AGENT.md"),
    ].filter((file) => !ALLOW_FILES.has(path.relative(ROOT, file)));

    const problems = files.flatMap((file) => {
      const found = hits(readFileSync(file, "utf8"));
      return found.length ? [`${path.relative(ROOT, file)}: ${found.join(", ")}`] : [];
    });
    assert.deepEqual(problems, []);
  });

  it("pointe le calendrier Luma vers l'adresse cursor-yaounde-cameroon", () => {
    assert.equal(LINKS.luma, "https://luma.com/cursor-yaounde-cameroon");
    assert.equal(/spacexai/i.test(LINKS.luma), false);
  });
});
