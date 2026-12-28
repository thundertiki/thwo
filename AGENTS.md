# thwo: sound laws as a machine

Free, open-source (GPL-3.0) web page; public repo, so no personal paths, names, data or secrets in it, and commits carry the GitHub noreply address.
Website: https://thundertiki.github.io/thwo/, published by `.github/workflows/pages.yml` on every push to `main`. The same `page/` is a tool on
Beacon, a private server that hosts pages and keeps their data; Beacon finds `tools/thwo/` by itself and publishes it from `main` too.

A shell: general content is in `rooms.js`, a person's progress and text come from wherever the page kit keeps them. It knows nothing about who plays or what
else they study; another program points at a room by its address.

## Layout
- `tools/thwo/page/engine.js`: words, laws, orders and the proof; no page in it. `rooms.js`: every word, law, story and note. The notation is in their heads.
- `app.js` draws. The bar, the addresses, saving and the settings sheet are the page kit's (`BeaconPage`): on Beacon its own, on the website the copy in `site/kit/`, whose `local.js` answers from the browser's storage.
- `site/kit/`, `scripts/site_build.py`, `scripts/check_site.py`: a copy made in Beacon (`site/kit/COPY.json` says from which commit, and the check fails when one was changed here). To refresh it, from this repo's folder:
  `~/venvs/beacon-dev/bin/python ../beacon/scripts/kit_copy.py .`. How the kit works: `../beacon/docs/kit.md`.
- `style.css`: petrol enamel, brass, paper, type coloured by where a sound began; dark first. The bar Beacon draws takes its colours from `:root`.
- `fonts/`: Besley, and Works Text, a subset of Gentium Book Plus under another name (its licence reserves "Gentium" for unchanged files).
- `site/`: icons, link picture, manifest, and `site.json`, the site's words and address. `scripts/site_build.py` puts the website together. `site/icon.html` and `site/card.html` are what the
  pictures were drawn from (a screenshot at their size).
- `docs/sources.md`: what was checked and where. A new word or claim is checked the same way before it goes in.

## Addresses
A room is `#works/<room>` (`grimm`, `verner`, `latin`, `greek`, `german`), then `#rebuild`, `#words`, `#notes`. On the website a room was `#grimm` until 2026-12-23; those links still open it.

## What is kept
- `progress`: `{"v": 1, "rooms": {"<room>": {"day", "found": ["<law ids in order>"]}}, "rebuild": {"guess": {"<row>": "<sound>"}, "lid": bool} or null}`. An order
  that no longer works is dropped on reading; two devices, two tabs or a loaded file are merged.
- `words`: `{"v": 1, "text", "runs": ["<law id of the bench in rooms.js>"]}`. A text two devices changed before either saw the other holds both, one under the other (`bothWords` in `engine.js`).
In the browser they are `thwo.progress` and `thwo.words` (`thwo._v` holds their versions); on Beacon they are the tool's documents. The gear saves both to a file and loads one, on either side.

## Checks
- `node --test tools/thwo/tests/engine.test.js` runs every order of every room: a new word must keep at least one order that works, every law needed, and
  the number of working orders is written there on purpose. `python3 scripts/check_site.py`.
- For the Beacon side: `../beacon/scripts/page_check.py`, `../beacon/scripts/page_look.mjs` (on the made-up household, its part in `tools/thwo/tests/household.py`) and `../beacon/scripts/page_walk.mjs`, each given `tools/thwo`
