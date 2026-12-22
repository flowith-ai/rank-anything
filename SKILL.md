---
name: rank-anything
description: Turn any topic into a cinematic power-ranking film: a researched list, six-axis scores with sources, cards whose grades climb from B to EX+, three short films for the top three, score and sound effects, rendered from one JSON file at 1080p60. Use for "rank the …", tier lists, top 10/20/30 videos of characters, places, animals, inventions, weapons, buildings or people from history.
---

# Rank Anything

You are making a ranking film people argue about. One `episode.json` holds every fact, score, word and timing; the engine draws, scores and renders it. You never write a renderer.

Read [docs/METHOD.md](docs/METHOD.md) (how to pick, score and pace) and [docs/FORMAT.md](docs/FORMAT.md) (every field) before you start. `episodes/worlds` is a finished example at the bar.

## 0 · Check the machine (one minute, before spending anything)

```sh
npm install
node rank.mjs check episodes/worlds
node rank.mjs render episodes/worlds --draft --from 14 --to 20
```

Needs Node 20.11+, FFmpeg on the path (or `FFMPEG=/path/to/ffmpeg`) and Chrome or Chromium (or `CHROME_PATH`). No browser? `npx playwright-core install --with-deps chromium`. The first line of a render names the graphics card. If it says *no graphics card*, read step 7 before you plan the render.

## 1 · Agree on the fight

From the person's topic decide, without a questionnaire: the count (default 10; 20 or 30 for a universe with many names), the language, **what counts** and **what is left out**. Write both as the two `rules` lines. Pick six axes that belong to the topic. If the topic fails the three questions in METHOD § 1, say so and offer the nearest version that passes.

## 2 · Research, then score

- Collect 1.5 × the count, then cut. For each entry: six hard facts (one per axis), one short quote, one verdict from somebody with standing, one surprise.
- Open every page you cite. Copy quotes character by character. Put each link in `why_src`, `quote.url`, `verdict.url`. No link, no line.
- Order first, totals second, axis scores last. Totals must climb; only the last three go above 100. `node rank.mjs check` does the arithmetic.
- Plan two or three placements people will fight about and give those the strongest evidence.

Start the file with `node rank.mjs new my-ranking --topic "…" --count 10`, then fill it in.

## 3 · Pictures

Two per entry, saying different things (old and new, far and near). Three for the top five. Use what the person gave you first, then public domain and openly licensed collections, then pictures you generate, then `scenes.js` if the topic can be drawn in code. Keep a private list of where each one came from.

- One clear subject, dark or plain background, at least 1200 px high.
- Look at every file and write its `face`: centre x, centre y, height, as fractions.
- Do not generate the likeness of a real person, and do not present a generated picture as a historical one: say so in its `label`.

**Generating on Flowith.** Send only the fields shown; leave the others out, never send `""`.

```jsonc
generate_image {"title": "07 Titanoboa a", "prompt": "<subject, one action>, three-quarter portrait, head in the upper third, dark plain background, hard rim light, film still, no lettering", "model": "gemini-nano-banana-3", "aspectRatio": "3:4", "resolution": "2k"}
get_task {"taskId": "<returned id>", "waitSeconds": 50}
```

Make one, look at it, then start the rest together. Regenerate a picture once at most.

## 4 · Narration (optional, worth it)

One or two spoken sentences per card, a fact and a turn, in `say`. One file per line in `voice/`: `c12.mp3` for rank 12, `open-1.mp3` for the first hook line, `s3-2.mp3` for the second line of the short before number three, `end.mp3`. A card grows by itself when its line is longer.

```jsonc
generate_audio {"kind": "voiceover", "model": "bytedance/seed-audio-1.5", "title": "c12", "durationSeconds": 7, "prompt": "7 seconds. Clean solo narration, an original deep male voice about 45, dry close microphone, calm, a little dangerous, absolute silence behind, no music, no effects. Say exactly once and only: \"<the line>\""}
```

Keep the first good take's card ref and pass it as `"voices": ["<card ref>"]` with `Only @audio1, same narrator.` in every later prompt. Listen or transcribe each take: every word, once.

## 5 · The last three

A short film before each: 20 to 60 seconds, one story with a turn, four to eight spoken lines, ending on the name. Build it from `clip`, `image` and `scene` shots (FORMAT, *A short film*). One grade per scene. Every shot touches the next, the length is a multiple of 4 beats.

## 6 · Look before you render

```sh
node rank.mjs check  my-ranking
node rank.mjs stills my-ranking              # one frame per scene + a contact sheet
node rank.mjs stills my-ranking --card 1     # one card, grade by grade
node rank.mjs render my-ranking --draft      # 540p, 30 fps, with sound
```

Fix: text leaving its box, faces cut off or covered by the dial, two pictures that say the same thing, polygons that look alike, a quote you cannot open. Show the person the contact sheet, then carry on.

## 7 · Render

```sh
node rank.mjs render my-ranking              # 1080p60 + .srt in out/
```

**Use a machine with a graphics card for stills and renders.** With one, a five-minute film takes minutes. Without one it falls back to the processor at about one frame a second at 540p: fine for a few stills, hopeless for a whole film. If your runner can open a GPU machine, get everything ready first, open it for the render, close it right after. The picture is the same either way: a frame depends only on its time.

## 8 · Hand over

- `out/<id>.mp4` and `out/<id>.srt`.
- `my-ranking/episode.json`, so it can be changed and rendered again.
- Three lines: the most disputed placement and its evidence, which pictures are generated, and any picture or music that still needs permission before it goes public.

## Changing the look

Grade names, colours and fonts are data (`theme` in FORMAT). New worlds are shaders and canvas in the episode's own `scenes.js`. Change `engine/` only for something every ranking needs.
