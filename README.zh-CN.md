[English →](README.md)

# 万物排行：一个 JSON，一条燃片

六个维度打分，评级从 B 一路涨到 EX+；头像跟着评级换；前 20、前 10、前 5、前三各有一段转场；最后三名每人一段小短片；配乐随分数加层；片尾列出处。每一帧都是代码画的，1080p、60 帧。

[**漫威战力排行 TOP 30** · 11:25](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-power-ranking-en.mp4) · [90 秒精华](https://github.com/flowith-ai/rank-anything/releases/latest/download/marvel-highlights.mp4) · [太阳系危险排行 TOP 12 · 5:17](https://github.com/flowith-ai/rank-anything/releases/latest/download/solar-system-danger-ranking.mp4)

| ![评级往上爬](docs/media/card.jpg) | ![最后一级](docs/media/explus.jpg) |
|:--:|:--:|

**不想装环境：**[在 Flowith 上直接做一条](https://flowith.io/community/rank-anything-marvel-power-ranking-film?utm_source=github&utm_medium=readme-zh&utm_campaign=rank-anything)

## 先跑起来

需要 Node 20.11 以上、FFmpeg、Chrome。

```sh
git clone https://github.com/flowith-ai/rank-anything && cd rank-anything
npm install
node rank.mjs render episodes/worlds --draft      # 小尺寸看一遍演示片
node rank.mjs render episodes/worlds              # 1080p60 正式版
```

## 排你自己的

把 [SKILL.md](SKILL.md) 交给 Agent，再说一句话：「排一下史上最危险的 20 种动物，人类不算。」

手动做也行：

```sh
node rank.mjs fonts zh                                   # 做中文片先下一次字体
node rank.mjs new my-ranking --topic "中国名关" --count 10
node rank.mjs check  my-ranking      # 缺什么、哪里超长、名次和分数对不对、哪条没出处
node rank.mjs stills my-ranking      # 每个场景一张图，加一张总览
node rank.mjs render my-ranking      # 成片和字幕在 out/
```

中文片把 `episode.json` 里的 `lang` 写成 `zh`，金句会竖排，字体也会换。

## 怎么做才会有人看

完整方法在 [docs/METHOD.md](docs/METHOD.md)（英文），要点是这几条：

1. **选大家本来就有立场的题。** 多数人能报出五个名字，两个朋友会为第一名吵起来，而且查得到证据。
2. **先定名次，再定总分，最后才拆六项分。** 每条理由都是查得到的事实，不写「很强」。
3. **开头用一句最气人的真话。** 某个大热门没进前多少名。
4. **评级一级一级往上爬。** 观众等的不是分数，是它停在哪。
5. **越往后越大。** 卡片变长，转场升级，前三名每人一段短片。
6. **金句逐字抄，附链接。** 片尾把出处列全。

每个字段怎么填，看 [docs/FORMAT.md](docs/FORMAT.md)。

## 授权

代码、演示片和文档用 [MIT](LICENSE)，字体用 SIL OFL。**漫威那条是非官方评论作品，与漫威无关，不在 MIT 范围内**，里面的图片也没有放进这个仓库。用别人的图做片子再公开之前，先看 [docs/RIGHTS.md](docs/RIGHTS.md)。
