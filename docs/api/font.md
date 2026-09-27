---
title: 字体系统 API
description: font.ts 管理字体加载与运行时切换。本页为函数索引。
---

# 字体系统（font）

`font.ts` 管理字体加载与运行时切换。下面列出其全部函数。

## 函数

| 函数 | 说明 |
| --- | --- |
| [loadFont](./font/loadFont) | 注入 `@font-face` 与 preload。 |
| [setCustomFont](./font/setCustomFont) | 运行时切换整页字体，返回 className。 |

> 引擎默认附带 HarmonyOS Sans（`engine/font` 或 `src/assets/font`），由 `loadTyranoConfig` 在加载 Tyrano 配置时一并注入。
