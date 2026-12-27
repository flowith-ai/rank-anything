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

There are two styles. **`power`** (the default) scores up to 50 entries on six axes; the sections below describe it. **`countdown`** runs through up to 100 pictures at about a second each and tells the last ones one by one; it has [its own section](#the-countdown-style).

`node rank.mjs new my-ranking --topic "Greatest castles" --count 10` writes a filled-in starting point; add `--style countdown` for the other one. `node rank.mjs check my-ranking` tells you what is missing, too long or out of order.

## Top level

| Field | What it is |
|---|---|
| `id` | Short name for files: lowercase letters, digits, dashes. |
| `style` | `power` or `countdown`. |
| `size` | `wide` (1920×1080) or `tall` (1080×1920, laid out for phones: nothing important in the bottom tenth). `--tall` and `--wide` on the command line override it, so one episode gives both. |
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
| `theme` | `tiers` (seven grade names), `colors` (seven `[main, second]` pairs), `fonts` (`{ "Display": "/episode/fonts/x.ttf" }`; roles: Display, Loud, Name, Strong, Label, Body, Quote, Brush). |
| `music` | Your own tracks instead of the built-in score: `[{ "file", "from", "to", "offset", "gain" }]`. The film runs at 96 BPM. |
| `voices` | Folder of the narration files, default `voice`. A second file such as `zh.json` next to `episode.json` can use the same pictures with `"voices": "voice-zh"`: `node rank.mjs render my-ranking/zh.json`. |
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

## The countdown style

For lists that are funnier or stranger than they are serious, and for pictures that already exist: fan art, finds, products, museum pieces. The clock runs at 150 BPM. `episodes/worst-animals` is a full example.

```json
{
  "id": "worst-animals", "style": "countdown", "size": "tall", "lang": "en",
  "title": ["ART HISTORY’S", "WORST ANIMALS"], "badge": "TOP 30",
  "told": 10,
  "gauges": [
    { "name": "CONFIDENCE", "from": 1, "to": 9999 },
    { "name": "RESEMBLANCE", "from": 88, "to": 0, "unit": "%" }
  ],
  "open": { "lines": [
    { "text": "Thirty animals, made by people who were very, very sure of themselves." },
    { "rank": 24, "text": "This is an ostrich.", "big": "AN OSTRICH" }
  ] },
  "gate": { "text": "TOP 10", "say": "From here on, nobody was supervising." },
  "entries": [ … ],
  "say": { "end": "…" },
  "text": { "end": "WHICH ONE ARE YOU ON MONDAY?", "next": "Tell us in the comments." }
}
```

| Field | What it is |
|---|---|
| `told` | How many of the last entries get a scene of their own. Default 10. The rest pass in the fast part. |
| `gauges` | Exactly two readings. The first climbs, the second runs out. They move by themselves from the last rank to the first; `"values": [a, b]` on an entry sets its own (numbers or words). A range wider than 1:20 grows by multiplying; `"curve": "grow"` forces that. |
| `open.lines` | Said over the title. A line with a `rank` shows that picture, with `big` as its lettering. `open.show` lists the ranks that flash behind the title. |
| `gate` | The door between the fast part and the told part. |
| `pace` | Shortest time per entry in the fast part, in seconds. Default 0.8. |
| `theme` | `accent` (yellow), `pour` (the colour of the paint that runs over the frame between scenes), `fonts`. |
| `credits` | `false` leaves out the picture list at the end. |

### An entry

```json
{
  "rank": 5, "name": "Owl", "tag": "England, 1230s",
  "image": { "file": "images/05.jpg", "focus": [0.6, 0.25, 0.12], "eyes": [[0.565, 0.218, 0.026, 0.024], [0.642, 0.212, 0.026, 0.024]] },
  "move": "look",
  "say": "This is an owl. The other birds are bullying it.",
  "punch": "It has a mortgage.",
  "stamp": "Seen too much",
  "sound": "trombone",
  "credit": "Owl mobbed by smaller birds, Harley MS 4751, 1230s. British Library, CC0"
}
```

- `say` works in both parts. In the fast part keep it to a name and one joke. `punch` and `stamp` only exist for told entries: the music stops, the camera goes in, the line lands, the stamp follows.
- `image.focus` is the part that matters: centre x, centre y and radius, as fractions of the picture (the radius of its height). `image.start` is where a told picture begins, when that is somewhere else. `image.eyes` are `[x, y, half width, half height]`.
- `image.cut: true` for a picture with a transparent background: it stands on a loud ground (`"ground"`: rays, dots, rings, stripes, floor, ink; `"color"`: blue, red, violet, green, pink, black, teal, wine). `image.depth` is an optional depth map (white = near) that gives the camera real parallax. `image.full: true` or `false` decides whether the picture fills the frame or hangs in it.
- `move`, one or several: whole picture `breathe bounce swing shake float jelly run stretch spin loom`; the focus `nod whirl swell shrink chew`; the eyes `blink look stare dizzy`; the paint itself `melt flow cloth heat wave slice`. Each does one thing before the punch line and another on it.
- `camera`: `out` (starts close, shows the whole), `in`, `hold`.
- `sound` on the punch line: pop, boing, wobble, squeak, slide, honk, trombone, splat, gulp, knock, stamp, ding, or any of the sounds above.
- Narration files: `c24.mp3` for `say`, `p5.mp3` for `punch`, `open-1.mp3`, `gate.mp3`, `end.mp3`. Without them every line gets a reading time.
- `music` and `mix` work as above. The built-in score is Grieg's *In the Hall of the Mountain King* (1875, public domain), played by the engine: one plucked bass at the bottom of the list, everything at the top.
