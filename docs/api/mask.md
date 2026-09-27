---
title: 遮罩与屏幕特效 API
description: mask.ts 提供淡入淡出遮罩、引擎遮罩入口与屏幕震动。本页为函数索引。
---

# 遮罩与屏幕特效（mask）

`mask.ts` 提供全屏遮罩（黑场/白场淡入淡出）、引擎遮罩入口与屏幕震动效果。下列函数均挂载到 `window`，可在用户脚本或主题逻辑中直接调用。

## 遮罩

| 函数 | 说明 |
| --- | --- |
| `showMask(color, time, effect)` | 显示遮罩（默认黑场，`time` 毫秒淡入，`effect` 可选 `fadeIn`）。 |
| `hideMask(time)` | 隐藏遮罩（`time` 毫秒淡出）。 |
| `engineShowMask(color, option)` | 引擎内部遮罩入口（剧本指令 `@mask` 调用）。 |
| `engineHideMask(option)` | 引擎内部遮罩隐藏入口（剧本指令 `@mask_off` 调用）。 |

## 屏幕震动

| 函数 | 说明 |
| --- | --- |
| `quakeScreen(option)` | 屏幕震动（转场/冲击表现），`option` 含强度与方向。 |

> 遮罩与震动常用于场景切换、回忆、冲击演出；`engineShowMask` / `engineHideMask` 由剧本指令驱动，用户脚本通常直接调用 `showMask` / `hideMask` / `quakeScreen`。
