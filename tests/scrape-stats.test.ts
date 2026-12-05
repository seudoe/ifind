import assert from "node:assert/strict";
import test from "node:test";
import { isCounted, summarize } from "../lib/scrapeStats";
import type { ScrapeSource } from "../types/scrape";

const src = (id: string, scraped: number, saved: number, extra: Partial<ScrapeSource> = {}) => ({ id, scraped, saved, duplicate: scraped - saved, ...extra }) as ScrapeSource;

const runs = [
  { startedAt: new Date("2026-03-02T10:00:00Z"), sources: [src("github", 10, 6), src("unstop", 4, 4)] },
  { startedAt: "2026-03-01T10:00:00Z", sources: [src("github", 5, 5)] },
  { startedAt: "2026-03-02T22:00:00Z", sources: [src("unstop", 2, 0, { emptyResult: true })] },
  { startedAt: "2026-03-03T10:00:00Z" },
];

test("summary totals every run and groups days oldest first", () => {
  const s = summarize(runs);
  assert.deepEqual(s.sourceIds, ["github", "unstop"]);
  assert.equal(s.sel.scraped, 21);
  assert.deepEqual(s.daily.map((d) => [d.day, d.scraped, d.saved]), [["03-01", 5, 5], ["03-02", 16, 10]]);
});

test("a source filter narrows the selection but not the comparison across sources", () => {
  const s = summarize(runs, "github");
  assert.equal(s.sel.scraped, 15);
  assert.equal(s.all.scraped, 21);
  assert.deepEqual(s.board.map((b) => [b.id, b.failRate]), [["github", 0], ["unstop", 50]]);
});

test("only runs with the current counting rules are counted", () => {
  assert.deepEqual([isCounted({}), isCounted({ counting: 1 }), isCounted({ counting: 2 })], [false, false, true]);
});

test("already seen listings are totalled apart from duplicates", () => {
  const s = summarize([{ startedAt: "2026-03-01T10:00:00Z", sources: [src("github", 10, 1, { duplicate: 2, seen: 7 }), src("unstop", 3, 3)] }]);
  assert.deepEqual([s.sel.duplicate, s.sel.seen], [2, 7]);
});

test("no runs gives empty statistics", () => {
  const s = summarize([]);
  assert.deepEqual([s.sourceIds, s.daily, s.board, s.sel.scraped], [[], [], [], 0]);
});
