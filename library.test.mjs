import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

const recipes = JSON.parse(readFileSync(new URL("./catalogue.json", import.meta.url)));
const library = new URL("./library/", import.meta.url);

test("the catalogue covers the reviewed snapshot exactly once", () => {
  assert.equal(recipes.length, 105);
  assert.equal(recipes.filter(r => r.registered).length, 101);
  const paths = readdirSync(library, { recursive: true })
    .filter(p => p.endsWith(".ipynb")).map(p => p.replaceAll("\\", "/")).sort();
  assert.deepEqual(recipes.map(r => r.path), paths);
  assert.match(readFileSync(new URL("LICENSE", library), "utf8"), /Anthropic/i);
});

test("downloads match their hash, metadata and cell counts", () => {
  for (const recipe of recipes) {
    const bytes = readFileSync(new URL(recipe.path, library));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), recipe.sha256, recipe.path);
    const { cells } = JSON.parse(bytes);
    assert.equal(cells.length, recipe.cells);
    assert.equal(cells.filter(c => c.cell_type === "code").length, recipe.code);
    assert.ok(recipe.title && recipe.description && recipe.categories.length);
  }
});
