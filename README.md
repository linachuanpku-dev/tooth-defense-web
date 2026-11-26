# Tooth Defense (牙齿保卫战)

> Zero-dependency HTML5 Canvas oral health education mini-game for kids — dodge bacteria, auto-brush with upgrades, and unlock revives/items by answering dental hygiene quizzes.

# 牙齿保卫战

儿童向口腔科普小游戏（类幸存者玩法）：拖动小牙齿走位，牙刷自动攻击，收集星星升级选护牙法宝，坚持 120 秒打败蛀牙菌大王。

纯网页实现（HTML5 Canvas，零依赖、无需安装），手机触屏和电脑键盘都能玩。

## 怎么玩 / 怎么打开

- 最简单：双击 `index.html` 直接在浏览器里玩。
- 本地服务方式（开发预览用）：

```bash
cd 牙齿保卫战
python3 -m http.server 8642
```

然后打开 http://localhost:8642

- 发给别人玩：把整个文件夹部署到任意静态托管（如 Cloudflare Pages），链接可直接在微信里打开。

## 换美术

见 `美术素材清单.md`。生成的 PNG 放进 `assets/` 文件夹按名对号入座即可，缺图自动退回表情符号占位。

## 科普视频答题（护牙小课堂）

看科普视频 + 答对护牙知识题可以赢奖励：

- **战败后**：看视频答题可以复活一次（满血、清场、3 秒无敌，每局限一次）。
- **诊所商店里**：看视频答题免费得一件随机遗物（每局限一次）。

视频目前是占位画面（3 秒倒计时）。**把真实科普视频命名为 `quiz.mp4` 放进 `assets/` 文件夹即自动替换**，播完自动出题，不用改代码。

## 测试参数

- `?autostart=1`：跳过开始界面直接开局（自动化截图用）。
- `?quiz=1`：直接打开答题界面；`?quiz=q` 跳过视频直接出题；再加 `&qa=right` / `&qa=wrong` 自动作答。
