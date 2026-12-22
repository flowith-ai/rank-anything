[中文说明 →](README.zh-CN.md)

# Rank Anything

**One JSON file in. A cinematic power ranking out.**

Six-axis scores that climb from B to EX+, portraits that change with the grade, a transition for the top 20, 10, 5 and 3, a short film for each of the last three, a score that grows with the numbers, and a source list at the end. Every frame is code: no After Effects, no timeline, no video model. 1080p, 60 fps.

[![Watch: Marvel top 30](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-cover.jpg)](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-power-ranking-en.mp4)

[**Marvel Power Ranking, top 30** · 11:25](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-power-ranking-en.mp4) · [The 90-second cut](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-highlights.mp4) · [Solar System Danger Ranking, top 12 · 5:17](https://github.com/flowith-ai/rank-anything/releases/latest/download/solar-system-danger-ranking.mp4)

| ![A card on its way up](docs/media/card.jpg) | ![The last grade](docs/media/explus.jpg) |
|:--:|:--:|
| ![A short film for number three](docs/media/short.jpg) | ![The first ten seconds](docs/media/hook.jpg) |

*Frames from the solar system film. All of it, planets included, is drawn by the code in this repository.*

**No setup:** [make yours on Flowith](https://flowith.io/community/rank-anything-marvel-power-ranking-film?utm_source=github&utm_medium=readme&utm_campaign=rank-anything) · Free kit page: [flowith-ai.github.io/rank-anything](https://flowith-ai.github.io/rank-anything/?utm_source=github)

## Try it

Node 20.11+, FFmpeg and Chrome.

```sh
git clone https://github.com/flowith-ai/rank-anything && cd rank-anything
npm install
node rank.mjs render episodes/worlds --draft      # the whole demo, small
node rank.mjs render episodes/worlds              # 1080p60, about three minutes on an M4
```

## Rank your own thing

Give an agent [SKILL.md](SKILL.md) and one sentence:

> Rank the 20 most dangerous animals that ever lived. Leave out humans.

```sh
npx skills add flowith-ai/rank-anything
```

Or by hand:

```sh
node rank.mjs new my-ranking --topic "Greatest castles" --count 10
node rank.mjs check  my-ranking      # what is missing, too long, out of order or without a source
node rank.mjs stills my-ranking      # one frame per scene and a contact sheet
node rank.mjs render my-ranking      # film + subtitles in out/
```

You write facts, scores, quotes and picture names. Layout, camera, timing, sound effects and music follow from them.

## What is inside

| | |
|---|---|
| [docs/METHOD.md](docs/METHOD.md) | **The production method.** Picking a topic people fight about, scoring it, the first ten seconds, the shape of a card, why it gets bigger every time. |
| [docs/FORMAT.md](docs/FORMAT.md) | Every field of `episode.json`, the short films, drawing your own scenes. |
| [SKILL.md](SKILL.md) | The same thing as instructions for an agent, with the exact picture and voice calls on Flowith. |
| `engine/` | The film: WebGL2 light and shaders, canvas type, one clock at 96 BPM. |
| `audio/` | Every hit, riser and bell, and the whole score, synthesised from numbers. Bring your own music if you like. |
| `episodes/worlds/` | The demo: twelve worlds, 61 sources, three descents, no image files. |

Up to 50 entries. Any language in Latin script; Chinese and Japanese get vertical quotes and their own fonts (`node rank.mjs fonts zh`). Colours, grade names and fonts are settings.

## Rights

Code, demo and documents are [MIT](LICENSE). Fonts are under the SIL Open Font License. **The Marvel film is an unofficial commentary, not affiliated with or endorsed by Marvel, and is not covered by the MIT licence**; its pictures are not in this repository. See [docs/RIGHTS.md](docs/RIGHTS.md) before you publish a ranking with other people's pictures.
