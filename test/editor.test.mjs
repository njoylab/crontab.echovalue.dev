import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readSchedule, scheduleLink } from "../editor.mjs";
import { parseExpression } from "../cron.mjs";

test("shared schedules round-trip in the fragment without query parameters", () => {
  for (const expression of ["@daily", "*/5 * * * *", "5,15 9 * JAN-MAR MON-FRI"]) {
    const timeZone = "America/New_York";
    const url = new URL(scheduleLink("https://example.org/?ref=abc#main", expression, timeZone));
    assert.equal(url.search, "");
    assert.deepEqual(readSchedule(url.hash), { expression, timeZone });
  }
});

test("in-page anchors, missing zones and unrecognized zones are distinct", () => {
  assert.equal(readSchedule("#cron-basics"), null);
  assert.deepEqual(readSchedule("#cron=%40daily"), { expression: "@daily", timeZone: null });
  assert.deepEqual(readSchedule("#cron=%40daily&tz=Unknown"), {
    expression: "@daily", timeZone: "UTC", warning: true,
  });
});

test("each guide opens the two schedules shown in its examples", () => {
  for (const slug of ["every-5-minutes", "every-hour", "every-weekday-at-9am", "first-day-of-month"]) {
    const html = readFileSync(new URL(`../${slug}/index.html`, import.meta.url), "utf8");
    const links = [...html.matchAll(/href="\.\.\/(#cron=[^"]+)"/g)];
    assert.equal(links.length, 2);
    for (const [, hash] of links) {
      const { expression } = readSchedule(hash);
      assert.ok(html.includes(`<code>${expression}</code>`));
      assert.equal(parseExpression(expression).nextRuns.length, 5);
    }
  }
});
