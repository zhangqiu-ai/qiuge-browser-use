import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSearchableDocument,
  findSearchHighlightRanges,
  matchSearchValues,
  searchItems,
} from "../shared/search";

test("pinyin search matches full pinyin and initials", () => {
  const fields = [{ value: "秋割助手", weight: 2 }];

  assert.equal(matchSearchValues(fields, "qiuge").matched, true);
  assert.equal(matchSearchValues(fields, "qgzs").matched, true);
  assert.equal(matchSearchValues(fields, "qiu ge").matched, true);
  assert.equal(matchSearchValues(fields, "秋割").matched, true);
});

test("pinyin search keeps mixed Chinese, English, and numbers searchable", () => {
  const fields = [{ value: "模具 A-2026 秋割样件" }];

  assert.equal(matchSearchValues(fields, "A-2026").matched, true);
  assert.equal(matchSearchValues(fields, "moju 2026").matched, true);
  assert.equal(matchSearchValues(fields, "qg yangjian").matched, true);
});

test("pinyin search requires every token to match", () => {
  const fields = [{ value: "客户 秋割科技" }];

  assert.equal(matchSearchValues(fields, "keji qiuge").matched, true);
  assert.equal(matchSearchValues(fields, "keji missing").matched, false);
});

test("pinyin search ranks exact and original text matches ahead of pinyin matches", () => {
  const rows = [
    { id: "pinyin", name: "秋割助手", code: "A-001" },
    { id: "exact", name: "qiuge helper", code: "B-001" },
    { id: "code", name: "普通客户", code: "qiuge" },
  ];

  const result = searchItems(rows, "qiuge", (row) => [
    { value: row.code, weight: 3 },
    { value: row.name, weight: 2 },
  ]);

  assert.deepEqual(
    result.map((row) => row.id),
    ["code", "exact", "pinyin"],
  );
});

test("pinyin search returns highlight ranges for Chinese text", () => {
  assert.deepEqual(findSearchHighlightRanges("秋割助手", "qiuge"), [
    { start: 0, end: 2 },
  ]);
  assert.deepEqual(findSearchHighlightRanges("秋割助手", "qgzs"), [
    { start: 0, end: 4 },
  ]);
});

test("searchable document exposes normalized text and pinyin fields", () => {
  const doc = buildSearchableDocument(["秋割助手 A-2026"]);

  assert.equal(doc.text.includes("秋割助手"), true);
  assert.equal(doc.compactPinyinText.includes("qiugezhushou"), true);
  assert.equal(doc.initialsText.includes("qgzs"), true);
});
