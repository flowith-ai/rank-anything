# Episode format

An episode is a folder with one `episode.json`. Everything else is optional.

```
my-ranking/
  episode.json     all facts, scores, words and timings
  images/          pictures of the entries
  voice/           narration, one file per line: c12.mp3, open-1.mp3, s3-2.mp3, end.mp3
  clips/           footage for the short films
  scenes.js        pictures drawn by code instead of loaded
```

`node rank.mjs new my-ranking --topic "Greatest castles" --count 10` writes a filled-in starting point. `node rank.mjs check my-ranking` tells you what is missing, too long or out of order.

## Top level

| Field | What it is |
|---|---|
| `id` | Short name for files: lowercase letters, digits, dashes. |
| `lang` | `en`, or any language in Latin script. `zh` and `ja` switch to vertical quotes and CJK fonts (`node rank.mjs fonts zh` once). |
| `title` | Two lines. The second is red. |
| `badge` | Small label under the title. Default `TOP n`. |
| `rules` | Two lines shown before the list: what counts, and what is left out. |
| `axes` | Exactly six `{ "name", "rule" }`, clockwise from the top. |
| `entries` | 5 to 50 cards. |
| `open.lines` | The hook: `[{ "at": 0.25, "text": "…" }]`. Lines before 4.75 s play over the flashing faces, later ones over the title. |
| `beats` | Card lengths in beats (0.625 s): `{ "card": 16, "top10": 24, "top5": 28, "top3": 36, "first": 44 }`. Multiples of 4. A card grows by itself when its narration is longer. |
| `shorts` | `{ "3": …, "2": …, "1": … }`, a short film before each of the last three cards. |
| `sources` | `[{ "title", "who", "where" }]`, listed at the end. |
| `text` | Words of the interface: `ten`, `five`, `three` (transition lines), `ring` (engraved around the dial), `end`, `next`, `legal`, `sources`, `sourcesNote`. |
| `theme` | `tiers` (seven grade names), `colors` (seven `[main, second]` pairs), `fonts` (`{ "Display": "/episode/fonts/x.ttf" }`; roles: Display, Name, Strong, Label, Body, Quote, Brush). |
| `music` | Your own tracks instead of the built-in score: `[{ "file", "from", "to", "offset", "gain" }]`. The film runs at 96 BPM. |
| `mix` | Levels in dB: `{ "music": -7, "effects": -3, "voice": 3 }`. |

## An entry

```json
{
  "rank": 3,
  "name": "Venus",
  "alias": "Earth's Evil Twin",
  "side": "Rocky planet",
  "trait": "Second planet from the Sun",
  "scores": [118, 116, 44, 81, 120, 107],
  "why": ["467 °C, melts lead", "92 bar at the surface", "…"],
  "why_src": ["https://…", "https://…", "…"],
  "tags": ["Acid clouds", "Hottest planet", "Crushing air"],
  "quote": { "text": "exact words", "src": "NASA, Venus: Facts", "url": "https://…" },
  "verdict": { "text": "exact words", "by": "who said it", "src": "where", "url": "https://…" },
  "fact": "Its day is longer than its year.",
  "images": [
    { "file": "images/03-a.jpg", "label": "FROM ORBIT", "face": [0.5, 0.4, 0.25] },
    { "file": "images/03-b.jpg", "label": "ON THE GROUND", "face": [0.5, 0.42, 0.3] }
  ],
  "say": "What the narrator says (also becomes the subtitle)."
}
```

- `scores` follow the order of `axes`. The total is their mean; you never type it. Totals must rise from the last rank to the first.
- Grades by score: under 72 B, 82 A, 89 S, 94 SS, 97 SSS, 100 EX, then EX+. Above 100 the polygon breaks out of its frame, so keep that for the top three.
- `images`: one to three. The picture changes on a grade change. `face` is the centre x, centre y and height of the face (or the subject), as fractions of the picture. `style: "line"` for ink drawings, `style: "white"` for cut-outs on white. `cover: 0` on the entry picks which picture the transitions use.
- Best lengths in English: name 24, reason 28, tag 16, quote 90, verdict 135, fact 62. `check` counts them.

## A short film

```json
{
  "beats": 32,
  "score": { "chords": ["Dm", "Bb", "Gm", "A"], "level": [0.6, 1.1], "pulse": true },
  "shots": [
    { "at": 0, "for": 3.4, "clip": "clips/storm.mp4", "in": 12, "grade": "night", "zoom": [1.05, 1.2], "exposure": [0.6, 1], "fadeIn": 0.6 },
    { "at": 3.4, "for": 4, "image": "images/map.jpg", "grade": "gold", "zoom": [1, 1.2] },
    { "at": 7.4, "for": 12.6, "scene": "descent", "world": "venus" }
  ],
  "lines": [{ "at": 0.5, "text": "It was built to last 32 minutes." }],
  "slams": [{ "at": 7.4, "for": 1.2, "text": "GONE", "size": 300 }],
  "credits": [{ "at": 0.4, "for": 6, "text": "Where this comes from" }],
  "title": { "at": 17, "text": "VENUS", "sub": "VENERA 13, 1982", "color": "#ffb24a" },
  "cues": [[0, "boomlow", 0.8], [7.4, "exboom", 1]]
}
```

- Times are seconds from the start of the short. Its length is `beats` × 0.625 s, a multiple of 4 beats. Shots must cover it without gaps.
- A shot shows a `clip` (`in` = start point, `speed`), an `image` or a `scene`. Grades: `cold`, `night`, `ember`, `gold`, `mono`, `blood`; change single values with `look`.
- `cues` are `[second, sound, gain, pitch]`. Sounds: slam0–3, hit1–3, exboom, plusboom, boomlow, subdrop, drumhit, drumbig, heart, charge, tick, lock, riser, suck, open, glass, swap, brush, type, page, tag, whip, sword, bell, choirhit, thunder, wind, hiss, crush, beep. All of them are synthesised in `audio/sounds.mjs`.

## Drawing instead of loading

`scenes.js` is a normal module. It can export `setup(X, episode)`, `portrait(X, name, key, entry)` for entries with `{ "paint": "name" }`, and any number of scenes `name(X, t, shot, fx)`.

```js
import { W, H, orb } from '/engine/util.js';
export function setup(X) {
  X.gpu.define('mine', 'uniform float t; void main(){ o = vec4(uv, .5 + .5 * sin(t), 1.); }');
}
export function wave(X, t, shot, fx) {
  X.gpu.pass('mine', X.gpu.scene, { t });   // a shader pass, in HDR
  orb(X.G.c, W / 2, H / 2, 200, '#ffb24a'); // light, on the glow layer
  X.T.font(80, 'Display').txt('TEXT', 100, 200);
  fx.zb += 0.1;                             // camera: sh, zb, ca, flash, zoom, rot, rays, glit, vig, fadeb
}
```

One rule: a frame depends only on `t`. No `Math.random()`, no `Date`, no state between frames. That is what lets the film render in parts and come out the same every time. `episodes/worlds/scenes.js` is a full example: twelve planets, twelve landscapes and three descents.
