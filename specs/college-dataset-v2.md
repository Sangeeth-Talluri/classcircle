---
id: college-dataset-v2
title: Real college dataset v2
areas: [colleges, data]
acceptance: "College explorer serves a real sourced dataset (name, location, type, cost band, deadlines where public) as static JSON with source + date labels; filters/search stay instant client-side; no lead-gen, no pay-to-rank."
---

# Real college dataset v2

Replace/extend the 33-college seed with a sourced dataset (public federal data), generated into data/*.json by a script in tools/, sync-tested like existing data.

## Scale note (100k test, docs/SCALE.md)

Static JSON on CDN: zero DB cost at any user count. Keep payload <500KB gzipped via field trimming; lazy-load per route if it grows past that.
