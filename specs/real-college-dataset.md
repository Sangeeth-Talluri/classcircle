---
id: real-college-dataset
title: Real sourced college dataset import
areas: [data, colleges]
acceptance: "data/colleges.json holds 200+ colleges from a named open source (e.g. US Dept of Education College Scorecard) with source + retrieval date recorded per record; cost/acceptance remain bands derived from sourced figures with the derivation documented; filters and tests still pass; sync-data regenerated."
---

# Real sourced college dataset import

## What the change does
Replace the 33-college seed with an import pipeline from an open dataset
(College Scorecard or equivalent), keeping the band model: derive cost and
acceptance bands from sourced numbers, record source + date on every record,
and keep a small curated international set. Ship the importer in tools/ so
anyone can refresh the data.

## How we will know it works
Schema tests pass on the larger file; every record carries source fields;
the explorer still filters correctly; docs state the source and its limits.
