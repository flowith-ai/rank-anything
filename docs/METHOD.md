# How to make a ranking film

This is the production method behind the engine: how to pick a topic, score it so people argue about the order instead of the maths, and pace ten minutes so nobody leaves before number one.

## 1 · Pick a topic people already have an opinion on

A ranking works when the viewer has a favourite before you start. Test the topic with three questions:

1. **Can most viewers name five entries?** If not, they have nobody to wait for.
2. **Would two friends disagree about number one?** If not, there is no film.
3. **Is there evidence?** Issue numbers, measurements, records, primary texts. Without it you are only listing opinions.

Good shapes: characters in one universe, places, weapons, buildings, animals, inventions, historical figures judged on one ability. Say out loud what does not count: leaving out the unbeatable entries on purpose is a better fight than forgetting them.

## 2 · Score before you write

- **Six axes, native to the topic.** Not "coolness". For a universe of heroes: power, reach, toughness, speed, skill, wins. For planets: temperature, pressure, radiation, gravity, air, way out.
- **Fix the order first, then the totals.** Totals climb slowly at the bottom and faster at the top, and only the last three go above 100.
- **Give every entry a shape.** A specialist has one spike and two holes. If two polygons look alike, one of the entries is not understood yet.
- **Every reason is a fact with a source.** "Shattered a hammer", not "very strong". Six reasons per card, each under 28 characters, each with a link in `why_src`.
- **Plan two or three arguments.** A favourite placed lower than expected, an unknown placed higher. Each needs the strongest evidence on the list, because it will get the most comments.

## 3 · Quotes nobody can take apart

- Copy quotes from a page you opened, character by character, and save the link next to them. Mark cuts with "…". Never finish a line from memory.
- The verdict comes from somebody with standing: the author, a scientist who worked on it, a witness, a reference work. Not a fan, not you.
- When two good sources disagree, use the more careful one and keep a note. End the film with the list of sources.

## 4 · The first ten seconds

Open with the most annoying true sentence you have: a favourite who does not make it. Say it over fast cuts, one per beat, with the grades counting up. Then the title, then one screen of rules. The first card is on screen before second thirteen.

## 5 · The card

| Beat | What happens |
|---|---|
| 0 | The rank number lands and flies to its corner. Four entrances take turns. |
| 1–2 | Portrait, name, dial. |
| 4, 6, 8, 10, 12 | The score climbs one grade at a time. Every grade changes the colour, shakes the camera harder and plays a higher note. |
| on a grade change | The portrait changes: first picture to second, for the big ones to a third. |
| after the climb | Reasons lock in one by one, the quote writes itself, tags slam down. |
| the last two grades | A held breath: the frame cracks, sound drops out, then the frame is blown apart. |
| last third | The verdict. Then a whip into the next card. |

People do not wait for the number, they wait to see where it stops. So never show the final grade early, and keep the next step of the ladder as a question mark.

## 6 · Bigger every time

- Cards get longer toward the top. Transitions at 20, 10, 5 and 3 reset attention, each with its own idea: faces lit by lightning, one cut of a blade, three silhouettes.
- In the top five transition show two faces and hide three.
- **The last three get a short film each**, 20 to 60 seconds. Not a summary: one story with a turn, told in short spoken lines, ending on the name. What did they want? What did it cost? Real footage, stills or scenes drawn by code, in one grade per scene.

## 7 · Pictures

Two pictures that say different things beat two similar ones: old and new, far and near, the drawing and the film. Measure the face in each file so every crop sits at the same height. One clear subject, dark background, no lettering across the face. **Use pictures you may use:** your own, public domain, licensed, or drawn for the film. See [RIGHTS.md](RIGHTS.md).

## 8 · Sound

- Everything sits on one grid: 96 BPM, scene lengths in multiples of four beats. That is why cuts and drums never drift apart.
- The music gains a layer with every grade and goes almost silent before the last two.
- Narration: one voice, one or two sentences per card, a fact and a turn ("He can lift Thor's hammer. He is still a man, and men break."). Record one file per card. The engine lowers the music under it and stretches the card if needed.
- Master at −14 LUFS with the peak under −1 dB.

## 9 · Check before you publish

- `node rank.mjs check` has no errors, and you have read every note.
- `node rank.mjs stills` for every scene; `--card 1` for the climb of a card, grade by grade. Look for text running out of its box and faces cut off.
- Watch a `--draft` once with sound and once on mute. It should work both ways.
- Look at the first frame, the frame of every transition and the last frame.
- Read the source list as if you wanted to prove the film wrong.

---

# The other shape: a hundred things in five minutes

The power ranking earns its length with evidence. The countdown earns it with speed and one straight face. Use it when the pictures are the joke: strange, badly drawn, badly named, badly thought through.

## 1 · Two readings, one straight face

Pick two values that belong together and say the opposite of each other: *confidence* climbs while *resemblance* runs out; *absurdity* climbs while *excuses left* run out. Nobody has to be told what the list measures. The narrator never laughs and never says that something is funny.

## 2 · Collect three times as many, cut on difference

Forty pictures of the same kind of strange are one joke told forty times. Sort what you have into families (wrong material, wrong size, wrong face, wrong job) and spread the families over the list. Two neighbours never share a family. Real pictures with a maker and a date beat anything you could make up: "drawn from life" is only funny because he really wrote it.

## 3 · The fast part: a name and three words

About one second each. The name first, flat; then the joke, no more than five words. The picture must be readable before the joke arrives, so start close on the part that matters and pull back, or the other way round. Sort by strangeness, not by quality: the list has to feel like it is getting out of hand.

## 4 · The told part: set up, silence, punch

| Second | What happens |
|---|---|
| 0 | The number hits. The picture is there at once, close on one detail. |
| 0.3–4 | Two or three short true sentences. The camera shows the whole. One small thing in the picture moves. |
| then | **The music stops.** 0.1 s of nothing. The camera goes to the detail that gives it away. |
| | The punch line, big. One small silly sound, never a big one. |
| +0.3 s | The stamp. The music comes back on the beat. |

The punch line says what the viewer has just seen, one step to the side. It never explains. If it needs a comma, it is two punch lines: cut one.

## 5 · One move per picture

Pick the move from the joke, not from the list of moves. Eyes that glance sideways for the owl with worries, a head that keeps nodding for the elephant nobody asked, paint that runs for the camel in the sun. A picture where everything moves is a screensaver.

## 6 · Number one is the calmest

The top of the list is not the loudest picture, it is the one with the least excuse. Give it the shortest punch line and the longest pause.

## 7 · Say whose pictures they are

Every entry carries its maker, date and licence on screen, and the film ends with the whole list. Museums with open collections (The Met, Cleveland, Chicago, Rijksmuseum, the British Library on Wikimedia Commons) are the best quarry there is. For other people's art, ask first; for somebody's trademark character, expect that commercial use needs a licence.
