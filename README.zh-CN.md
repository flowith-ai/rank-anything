[English →](README.md)

# 万物排行：一个 JSON，一条排行片

**用它做的漫威战力排行（中文竖版），抖音 37 万播放、1.4 万赞、涨粉 400，发之前几乎是个新号。** 引擎、方法、示例全在这里。1.1 起能做两种片：

| | `power` 燃的 | `countdown` 抽象的 |
|---|---|---|
| | 谁更强，凭什么 | 这东西是怎么做出来的 |
| | 5–50 名，六项打分，条条有出处 | 最多 100 张现成的图，一张一个包袱 |
| | 漫威战力 TOP 30 | 艺术史上最离谱的动物 TOP 30 |

横版竖版都能出，中文英文都能做。每一帧、每一个声音都是代码生成的，不用 AE，不用视频模型。

## 抽象排行

[![艺术史上最离谱的动物 TOP 30](docs/media/countdown.jpg)](https://github.com/flowith-ai/rank-anything/releases/latest/download/worst-animals-top30.mp4)

[**看成片** · 2 分 32 秒，竖版](https://github.com/flowith-ai/rank-anything/releases/latest/download/worst-animals-top30.mp4)

前面每名一秒左右快放，最后十名逐个讲：两句大实话，音乐突然停，包袱落地，盖章。静图不用视频模型也会动：眼睛会瞟、脑袋会点、颜料会化，镜头会自己找到最露馅的地方。两个读数贯穿全片，一个往上涨，一个往下掉。配乐是格里格的《山妖大厅》，由引擎自己演奏，名次越高乐器越多。

## 战力排行

六个维度打分，评级从 B 一路涨到 EX+；头像跟着评级换；前 20、前 10、前 5、前三各有一段转场；最后三名每人一段小短片；配乐随分数加层；片尾列出处。

[**漫威战力排行 TOP 30，中文竖版** · 11:27](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-power-ranking-zh-vertical.mp4) · [英文横版](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-power-ranking-en.mp4) · [90 秒精华](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-highlights.mp4) · [太阳系危险排行 TOP 12 · 5:17](https://github.com/flowith-ai/rank-anything/releases/latest/download/solar-system-danger-ranking.mp4)

| ![评级往上爬](docs/media/card.jpg) | ![最后一级](docs/media/explus.jpg) |
|:--:|:--:|

**不想装环境：** 在 Flowith 上直接做一条，[战力排行](https://flowith.io/community/rank-anything-marvel-power-ranking-film?utm_source=github&utm_medium=readme-zh&utm_campaign=rank-anything)或[抽象排行](https://flowith.io/community/rank-anything-absurd-countdown-film?utm_source=github&utm_medium=readme-zh&utm_campaign=rank-anything)

## 先跑起来

需要 Node 20.11 以上、FFmpeg、Chrome。

```sh
git clone https://github.com/flowith-ai/rank-anything && cd rank-anything
npm install
node rank.mjs render episodes/worst-animals --draft   # 小尺寸看一遍抽象排行
node rank.mjs render episodes/worst-animals           # 1080×1920、60 帧，M4 上约两分钟
node rank.mjs render episodes/worlds                  # 战力排行示例，横版
node rank.mjs render episodes/worlds --tall           # 同一条，出竖版
```

## 排你自己的

把 [SKILL.md](SKILL.md) 交给 Agent，再说一句话：「排一下史上最危险的 20 种动物，人类不算。」或者：「给我倒数 50 把博物馆里最离谱的椅子，竖版，一本正经地讲。」

手动做也行：

```sh
node rank.mjs fonts zh                                   # 做中文片先下一次字体
node rank.mjs new my-ranking --topic "中国名关" --count 10   # 抽象排行加 --style countdown
node rank.mjs check  my-ranking      # 缺什么、哪里超长、名次和分数对不对、哪条没出处
node rank.mjs stills my-ranking      # 每个场景一张图，加一张总览
node rank.mjs render my-ranking      # 成片和字幕在 out/
```

中文片把 `episode.json` 里的 `lang` 写成 `zh`，字体和断行都会换；`"size": "tall"` 出竖版。`episodes/worst-animals/zh.json` 是一份写好的中文示例。

## 怎么做才会有人看

完整方法在 [docs/METHOD.md](docs/METHOD.md)（英文），要点是这几条：

1. **选大家本来就有立场的题。** 多数人能报出五个名字，两个朋友会为第一名吵起来，而且查得到证据。
2. **先定名次，再定总分，最后才拆六项分。** 每条理由都是查得到的事实，不写「很强」。
3. **开头用一句最气人的真话。** 某个大热门没进前多少名。
4. **评级一级一级往上爬。** 观众等的不是分数，是它停在哪。
5. **越往后越大。** 卡片变长，转场升级，前三名每人一段短片。
6. **金句逐字抄，附链接。** 片尾把出处列全。

抽象排行另有一套：

1. **两个读数，一张死人脸。** 比如「自信」往上涨、「相似度」往下掉。旁白从头到尾不笑，也不说「好好笑」。
2. **素材收三倍，按差异砍。** 同一种怪放四十张，等于一个笑话讲四十遍。
3. **快放段只说名字加五个字。** 图先看懂，包袱再到。
4. **逐个讲的那几名：铺垫、静音、包袱。** 包袱落地前音乐全停，配一个小而蠢的音效，不要大爆炸。
5. **一张图只动一个地方**，动哪里由包袱决定。
6. **第一名最安静。** 它不是最吵的，是最没有借口的。

每个字段怎么填，看 [docs/FORMAT.md](docs/FORMAT.md)。

## 授权

代码、演示片和文档用 [MIT](LICENSE)，字体用 SIL OFL。抽象排行示例里的 30 张图都是公版或 CC0，出处在片中逐条标出。**漫威那条是非官方评论作品，与漫威无关，不在 MIT 范围内**，里面的图片也没有放进这个仓库。用别人的图做片子再公开之前，先看 [docs/RIGHTS.md](docs/RIGHTS.md)。
