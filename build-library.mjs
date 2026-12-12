// bun build-library.mjs /path/to/claude-cookbooks
// The import is deliberately limited to notebooks already reviewed and vendored.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
const source = process.argv[2];
const yaml = (name) =>
  Bun.YAML.parse(readFileSync(join(source, name + ".yaml"), "utf8"));
const people = yaml("authors");
const index = new Map(yaml("registry").map((r) => [r.path, r]));
const paths = readdirSync("library", { recursive: true })
  .filter((path) => path.endsWith(".ipynb"))
  .sort();
const entries = paths.map((path) => {
  const bytes = readFileSync("library/" + path);
  const { cells } = JSON.parse(bytes);
  const lead = [cells[0].source].flat().join("");
  const row = index.get(path);
  const extra = path.startsWith("managed_agents/")
    ? "Claude Managed Agents"
    : "Tools";
  const title = row?.title ?? lead.split("\n")[0].replace(/^#+ /, "");
  const description =
    row?.description ??
    lead
      .split("\n\n")
      .find((x) => /^[A-Z]/.test(x))
      ?.split(". ")[0]
      .trim()
      .replace(/\.$/, "") + ".";
  if (!title || !description || !cells.length) throw Error(path);
  return {
    path,
    title,
    description,
    categories: row?.categories ?? [extra],
    authors: (row?.authors ?? []).map((a) => people[a]?.name ?? a),
    date: row?.date ?? null,
    registered: !!row,
    cells: cells.length,
    code: cells.filter((c) => c.cell_type === "code").length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
});
writeFileSync("catalogue.json", JSON.stringify(entries, null, 2) + "\n");
console.log(
  entries.length,
  entries.filter((r) => r.registered).length,
  "registered",
);
