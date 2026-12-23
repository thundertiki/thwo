# Thwo

A machine for sound change. Each brass plate is a sound law, each row a word. Drag the plates into the right order and every word comes out the way it
was written down; get it wrong and your English has *thwo* in it.

**[Open Thwo in your browser](https://thundertiki.github.io/thwo/)**. On a phone, choose *Add to Home Screen* for a full-screen app that works offline.

- **The works:** Grimm's Law, Verner's Law, the Latin *s* that became *r*, Grassmann's Law in Greek, and the second shift that made German. When a
  room is solved, the page tries every other order and shows which words rule it out.
- **Rebuild:** work out Latin sounds from Italian, Spanish, French and Romanian.
- **Your words:** run any text through any of the laws.

Your progress stays in your own browser. Nothing is sent anywhere. The gear saves it to a file, which another browser can load.

## Facts
The page was written and checked with an AI, Claude, against Wiktionary, Wikipedia and online handbooks and papers.
[What was checked, and what could not be](docs/sources.md). Corrections are welcome as an issue.

## Run it
Plain HTML, CSS and JavaScript, no dependencies. The bar, the settings sheet and the saving in `site/kit/` are a copy from the author's own page kit. `python3 scripts/site_build.py` writes the website to `dist/`; open it with any web server, such as
`python3 -m http.server -d dist`. Tests: `node --test tools/thwo/tests/engine.test.js` and `python3 scripts/check_site.py`.

## Licence
Code and text: GPL-3.0-or-later. Fonts: SIL Open Font License (`tools/thwo/page/fonts/`).
