[中文说明 →](README.zh-CN.md)

# Rank Anything

**One JSON file in. A ranking film out: wide or vertical, dead serious or completely absurd.**

The vertical Chinese cut of the Marvel ranking below made **370,000 plays, 14,000 likes and 400 new followers** on a Douyin account that had almost none. This is the engine it came from, and since 1.1 it does two kinds of film:

| | `power` | `countdown` |
|---|---|---|
| | who is stronger, and why | how did this get made |
| | 5–50 entries, six scores each, a source behind every one | up to 100 pictures that already exist, one joke each |
| | [Marvel, top 30](#power) | [Art history's worst animals, top 30](#countdown) |

Every frame and every sound is code: no After Effects, no timeline, no video model. 1080p, 60 fps, with subtitles.

## Countdown

[![Art history's worst animals, top 30](docs/media/countdown.jpg)](https://github.com/flowith-ai/rank-anything/releases/latest/download/worst-animals-top30.mp4)

[**Watch it** · 2:32, vertical](https://github.com/flowith-ai/rank-anything/releases/latest/download/worst-animals-top30.mp4)

The first ones pass in about a second each. The last ten get a scene: two true sentences, the music stops, the punch line lands. Still pictures move without a video model: eyes glance, heads nod, paint runs, a camera looks for the detail that gives it away. Two readings run through the whole film, one climbing, one running out. The tune is Grieg's *Mountain King*, played by the engine, gaining an instrument every few ranks.

## Power

Six-axis scores that climb from B to EX+, portraits that change with the grade, a transition for the top 20, 10, 5 and 3, a short film for each of the last three, a score that grows with the numbers, and a source list at the end.

[![Watch: Marvel top 30](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-cover.jpg)](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-power-ranking-en.mp4)

[**Marvel Power Ranking, top 30** · 11:27](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-power-ranking-en.mp4) · [The vertical Chinese cut](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-power-ranking-zh-vertical.mp4) · [The 90-second cut](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-highlights.mp4) · [Solar System Danger Ranking, top 12 · 5:17](https://github.com/flowith-ai/rank-anything/releases/latest/download/solar-system-danger-ranking.mp4)

| ![A card on its way up](docs/media/card.jpg) | ![The last grade](docs/media/explus.jpg) |
|:--:|:--:|
| ![A short film for number three](docs/media/short.jpg) | ![The first ten seconds](docs/media/hook.jpg) |

*Frames from the solar system film. All of it, planets included, is drawn by the code in this repository.*

**No setup:** make yours on Flowith, [the power ranking](https://flowith.io/community/rank-anything-marvel-power-ranking-film?utm_source=github&utm_medium=readme&utm_campaign=rank-anything) or [the countdown](https://flowith.io/community/rank-anything-absurd-countdown-film?utm_source=github&utm_medium=readme&utm_campaign=rank-anything) · Free kit page: [flowith-ai.github.io/rank-anything](https://flowith-ai.github.io/rank-anything/?utm_source=github)

## Try it

Node 20.11+, FFmpeg and Chrome.

```sh
git clone https://github.com/flowith-ai/rank-anything && cd rank-anything
npm install
node rank.mjs render episodes/worst-animals --draft   # the countdown demo, small
node rank.mjs render episodes/worst-animals           # 1080x1920 at 60 fps, about two minutes on an M4
node rank.mjs render episodes/worlds                  # the power demo, wide
node rank.mjs render episodes/worlds --tall           # the same film for phones
```

## Rank your own thing

Give an agent [SKILL.md](SKILL.md) and one sentence:

> Rank the 20 most dangerous animals that ever lived. Leave out humans.

> Count down the 50 strangest chairs in museum collections. Vertical, deadpan.

```sh
npx skills add flowith-ai/rank-anything
```

Or by hand:

```sh
node rank.mjs new my-ranking --topic "Greatest castles" --count 10      # add --style countdown for the other film
node rank.mjs check  my-ranking      # what is missing, too long, out of order or without a source
node rank.mjs stills my-ranking      # one frame per scene and a contact sheet
node rank.mjs render my-ranking      # film + subtitles in out/
```

You write facts, scores, quotes and picture names. Layout, camera, timing, sound effects and music follow from them.

## What is inside

| | |
|---|---|
| [docs/METHOD.md](docs/METHOD.md) | **The production method.** Picking a topic people fight about, scoring it, the first ten seconds, the shape of a card. Then the other shape: a hundred things in five minutes, set up, silence, punch. |
| [docs/FORMAT.md](docs/FORMAT.md) | Every field of `episode.json`, the short films, drawing your own scenes. |
| [SKILL.md](SKILL.md) | The same thing as instructions for an agent, with the exact picture and voice calls on Flowith. |
| `engine/` | The films: WebGL2 light and shaders, canvas type, one clock. `move.js` is the part that makes a still picture act: 25 moves. |
| `audio/` | Every hit, riser and bell, and the whole score, synthesised from numbers. Bring your own music if you like. |
| `episodes/worst-animals/` | The countdown demo, with its thirty public-domain pictures and its voice, in English; `zh.json` is the same film in Chinese. |
| `episodes/worlds/` | The power demo: twelve worlds, 61 sources, three descents, no image files. |

`"size": "tall"` or `"wide"`. Any language in Latin script; Chinese and Japanese get their own fonts and line breaks (`node rank.mjs fonts zh`). Colours, grade names and fonts are settings.

## Rights

Code, demos and documents are [MIT](LICENSE). Fonts are under the SIL Open Font License. The pictures in the countdown demo are public domain or CC0, credited one by one in the film. **The Marvel film is an unofficial commentary, not affiliated with or endorsed by Marvel, and is not covered by the MIT licence**; its pictures are not in this repository. See [docs/RIGHTS.md](docs/RIGHTS.md) before you publish a ranking with other people's pictures.
