import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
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

const root = new URL("../", import.meta.url);
const guides = readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && !entry.name.startsWith("."))
  .map(entry => entry.name)
  .filter(name => readdirSync(new URL(name + "/", root)).includes("index.html"));

test("each guide opens the two schedules shown in its examples", () => {
  for (const slug of guides) {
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

const site = "https://crontab.echovalue.dev/";
const read = path => readFileSync(new URL(path, root), "utf8");
const home = read("index.html");

function structuredData(html) {
  return JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
}

test("all guides are discoverable from the home page and sitemap", () => {
  const urls = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  assert.ok(read("toc.html").includes(`rel="canonical" href="${site}toc"`));
  assert.deepEqual(urls.sort(), [site, site + "toc", ...guides.map(slug => site + slug + "/")].sort());
  assert.ok(read("robots.txt").includes("Sitemap: " + site + "sitemap.xml"));
  for (const slug of guides) {
    assert.ok(home.includes(`href="./${slug}/"`), slug);
    const html = read(slug + "/index.html");
    const related = [...html.matchAll(/href="\.\.\/([a-z0-9-]+)\/"/g)].map(match => match[1]);
    assert.ok(related.length > 0 && related.every(target => target !== slug && guides.includes(target)), slug);
  }
});

test("canonical URLs, structured data and social cards agree", () => {
  for (const path of ["", ...guides.map(slug => slug + "/")]) {
    const html = read(path + "index.html");
    const url = site + path;
    const image = url + "og-image.png";
    const data = structuredData(html);
    const page = path ? data : data["@graph"].find(item => item["@type"] === "WebApplication");
    assert.equal(page.url, url);
    assert.equal(page.image, image);
    assert.ok(html.includes(`rel="canonical" href="${url}"`));
    assert.ok(html.includes(`property="og:url" content="${url}"`));
    assert.ok(html.includes(`property="og:image" content="${image}"`));
    assert.ok(html.includes(`name="twitter:image" content="${image}"`));
    const png = readFileSync(new URL(path + "og-image.png", root));
    assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  }
});

test("structured FAQ reflects the visible questions and answers", () => {
  const faq = structuredData(home)["@graph"].find(item => item["@type"] === "FAQPage");
  const visible = [...home.matchAll(/<summary>(.*?)<\/summary>\s*<p>(.*?)<\/p>/g)];
  assert.deepEqual(faq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]), visible.map(m => m.slice(1)));
});
