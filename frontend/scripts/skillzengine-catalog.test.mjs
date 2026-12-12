// Run with `npm test`. Needs the content index, which `npm test` builds first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildKataCatalog, buildLearningPathMetadata, HOSTED_URL } from "./skillzengine-catalog.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const { katas } = read("../src/data/katas-index.json");
const categories = read("../src/lib/categories.json");
const catalog = buildKataCatalog(katas, categories);
const path = buildLearningPathMetadata(katas, categories);
const ids = catalog.katas.map((k) => k.id);

test("the catalog lists every kata exactly once", () => {
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort(), katas.map((k) => k.id).sort());
});

test("the catalog is in the sidebar's reading order", () => {
  const expected = categories.flatMap((c) =>
    katas.filter((k) => k.category === c.slug).sort((a, b) => a.sequence - b.sequence).map((k) => k.id),
  );
  assert.deepEqual(ids, expected);
});

test("every entry has the fields SkillzEngine reads", () => {
  assert.equal(catalog.version, 1);
  assert.equal(catalog.capabilities.needs_token, false);
  const tracks = new Set(catalog.tracks.map((t) => t.key));
  for (const k of catalog.katas) {
    assert.ok(k.title && k.track_name, k.id);
    assert.ok(tracks.has(k.track), k.id);
    assert.match(k.section, /^\d+\. \S/);
    assert.equal(k.path, `#/kata/${k.id}`);
  }
});

test("the path template covers every kata once, in catalog order", () => {
  assert.deepEqual(path.phases.flatMap((p) => p.kata_ids), ids);
  assert.deepEqual(path.phases.map((p) => p.order), path.phases.map((_, i) => i + 1));
  assert.equal(new Set(path.phases.map((p) => p.id)).size, path.phases.length);
  assert.ok(path.phases.every((p) => p.kata_ids.length > 0 && p.description));
});

test("the path template points at the hosted site unless told otherwise", () => {
  assert.equal(path.kata_app_url, HOSTED_URL);
  assert.equal(buildLearningPathMetadata(katas, categories, "http://localhost:4175/").kata_app_url, "http://localhost:4175/");
});
