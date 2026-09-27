# Tyrano 兼容

本文说明 Valita 如何通过 `plugins/tyranoCompat.js` 与 `plugins/ksConverter.js` 提供 TyranoScript
兼容层，使既有 `.ks` 剧本可不经改写直接运行。Valita 的标签语义、`.ks` 解析行为与部分动画/特效设计
参考了 TyranoScript 的公开行为（第三方声明见 [NOTICE](../NOTICE)）。

## 本文内容

- [兼容范围](#兼容范围)
- [使用方式](#使用方式)
- [已支持的指令](#已支持的指令)
- [已知限制](#已知限制)

## 兼容范围

- 解析 TyranoScript 的 `.ks` 剧本文本；
- 将常见 Tyrano 指令映射为 Valita 内部指令（对话、背景、立绘、音频、跳转等）；
- 支持 `loadTyranoConfig()` 加载 Tyrano 风格配置（`system/Config.tjs`）、
  `loadTyranoKeyConfig()` 加载按键配置（`system/KeyConfig.js`）、
  `loadTyranoPluginMacros(name)` 加载插件宏（`others/plugin/<name>/init.ks`）。

## 使用方式

在 `userscripts/main.js` 中：

```js
(async function () {
  // 加载 Tyrano 配置（如 data/tyrano_config.json）
  await loadTyranoConfig();

  // 读取 .ks 并转换
  var resp = await fetch('data/scenario/first.ks');
  var result = KSConverter.toInstructions(await resp.text());
  defineScript('game', result.instructions);

  // 启动
  goScript('game');
})();
```

`KSConverter.toInstructions(text)` 返回的 `result.instructions` 即为标准 Valita 指令数组，
后续流程与 [脚本系统](./script.md) 完全一致。你也可以在转换后打印 `result.instructions` 调试映射结果。

## 已支持的指令

- **跨文件控制流**：`call` / `jump` / `return` 与宏展开（含跨文件宏）。
- **对话**：`#说话人`、正文文本、`[p]`（等待点击）/`[l]`（换行）/`[r]`（回车）。
- **角色**：注册与切换 `chara_new` / `chara_show` / `chara_mod` / `chara_move`。
- **背景**：`bg` / `bgmovie` / `stop_bgmovie`；图片与图层 `image` / `freeimage`；遮罩 `mask` / `mask_off`。
- **音频**：`playbgm` / `stopbgm` / `fadeoutbgm` / `xchgbgm` / `playse` / `stopse` / `playvoice`。
- **视频**：`movie` / `video`；通过 `sleepgame` / `awakegame` 实现自定义页面。
- **菜单动作**：内置 `showload` / `showsave` / `showmenu` 与按钮 `role`。
- **条件与变量**：`if` / `elsif` / `else` / `endif`；`eval` / `iscript`、`&expr` 运行时求值、`mp.*` 宏参数。

## 已知限制

- 部分 Tyrano 专有 UI 组件若默认主题未提供对应结构，会通过引擎内置实现兜底；
- 复杂的宏 / 插件系统需通过 Valita 的 [插件系统](../api/plugin.md) 自行映射；
- Valita 不 bundled 或再分发 TyranoScript 源码；加载由 TyranoScript/TyranoBuilder 创作的 `.ks`
  剧本时，用户需自行遵守相应工具的许可条款。

## 后续步骤

- 了解完整脚本指令：[脚本系统](./script.md)
- 自定义界面外观：[主题系统](./theme.md)
