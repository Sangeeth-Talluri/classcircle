// v1.32 radical declutter budgets: one job per screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const app = read("assets/js/app.js");
const index = read("index.html");
const css = read("assets/css/app.css");
const home = app.slice(app.indexOf("function vHome()"),
                       app.indexOf("function vTour()"));

test("landing: hero + 3 pillars + how + pricing teaser only", () => {
  assert.equal((home.match(/bentoCard\(/g) || []).length, 3,
    "exactly 3 pillar cards");
  for (const gone of ["voiceCard(", "faqItem(", "earn-visual",
                      "Where are you right now?"])
    assert.ok(!home.includes(gone), gone + " cut from landing");
  assert.ok(home.includes("How it works"));
  assert.ok(home.includes("Pricing &amp; questions"),
    "FAQ behind pricing link");
});

test("My Day: five blocks, rest behind More of today", () => {
  const day = app.slice(app.indexOf("function myDayHtml"),
                        app.indexOf("function myDayRecommendationsHtml"));
  for (const keep of ["prioritizedHtml(day)", "progressTimelineHtml(day)",
                      "helpNearbyHtml(day)", "askBarHtml()",
                      "More of today"])
    assert.ok(day.includes(keep), keep);
  assert.ok(day.indexOf("More of today") <
            day.indexOf("myDayFocusHtml(day)"),
    "focus widgets behind disclosure");
  assert.ok(app.includes("items.slice(0, 1)"),
    "one priority visible");
  assert.ok(app.includes("cc-rings--one"), "one ring visible");
});

test("doors: curated list <=6, rest disclosed, no card walls", () => {
  const door = app.slice(app.indexOf("function vDoor"),
                         app.indexOf("function vHome()"));
  assert.ok(door.includes("items.slice(0, 6)"));
  assert.ok(door.includes("door-row"));
  assert.ok(!door.includes("senior-card"));
  assert.ok(!door.includes("banner--info"));
});

test("sidebar: 5 doors visible, all tools behind disclosure", () => {
  const side = index.slice(index.indexOf('<aside class="sidebar"'),
                           index.indexOf("</aside>"));
  const doors = side.slice(0, side.indexOf("side-more"));
  assert.equal((doors.match(/data-door=/g) || []).length, 5);
  assert.ok(side.includes("<summary>All tools</summary>"));
  assert.ok(!side.includes("side-promo"), "promo card gone");
});

test("marketplace: explanations and filters behind disclosure", () => {
  assert.ok(app.includes("How the marketplace works"));
  assert.ok(app.includes("<summary>More filters</summary>"));
  assert.ok(app.includes('id="mp-sell-anchor"'));
  assert.ok(app.includes("items.slice(0, 4)"),
    "browse chips capped at 4");
});

test("declutter CSS: calm page, quiet links, disclosure", () => {
  for (const cls of [".page--calm", ".see-more", ".quiet-link",
                     ".door-row", ".pillars", ".side-doors"])
    assert.ok(css.includes(cls), cls);
});

test("version 1.33.0 in meta and asset refs", () => {
  assert.ok(index.includes('<meta name="version" content="1.33.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 5 && refs.every(r => r === "?v=1.33.0"));
});
