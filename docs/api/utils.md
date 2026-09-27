---
title: 工具函数 API
description: utils.ts 提供资源解析、坐标换算、表达式求值、动态引用、资源加载与音频解锁等通用工具。本页为函数索引。
---

# 工具函数（utils）

`utils.ts` 提供资源解析、坐标换算、表达式求值、动态引用、资源加载与音频解锁等通用工具。下面按类别列出其全部函数，逐一点击查看详细说明。

## 资源与坐标

| 函数 | 说明 |
| --- | --- |
| [resolveResourceUrl](./utils/resolveResourceUrl) | 拼接资源前缀（处理绝对/相对 URL）。 |
| [resolveFolderUrl](./utils/resolveFolderUrl) | 按文件夹类别映射资源前缀。 |
| [scaleCoord](./utils/scaleCoord) | 设计分辨率坐标换算。 |
| [convertColor](./utils/convertColor) | Tyrano `0xRRGGBB` → CSS `#RRGGBB`。 |
| [cleanLabelName](./utils/cleanLabelName) | 去除标签名前缀 `*`。 |

> 常量 `UI_OFFSET_X = 49.5` / `UI_OFFSET_Y = 30` 用于把引擎内部坐标对齐到主题 UI 的视觉偏移；引擎在挂载主题组件时自动应用。

## 表达式与条件

| 函数 | 说明 |
| --- | --- |
| [evalExpr](./utils/evalExpr) | 求值脚本表达式（基于 `sf/f/tf`）。 |
| [evalCondition](./utils/evalCondition) | 条件求值（比较 + 逻辑）。 |
| [parseTjsConfig](./utils/parseTjsConfig) | 解析 `;key=value` TJS 配置。 |

## 动态引用

| 函数 | 说明 |
| --- | --- |
| [resolveDynamic](./utils/resolveDynamic) | 递归解析 `{ __dyn: 表达式 }` 动态引用。 |

## 资源加载

| 函数 | 说明 |
| --- | --- |
| [loadCSS](./utils/loadCSS) | 注入 `<link>`（防缓存）。 |
| [loadScript](./utils/loadScript) | 注入 `<script>`（防缓存 + onload）。 |
| [fadeSwapElement](./utils/fadeSwapElement) | 半透明交叉淡入换图。 |
| [preloadAsset](./utils/preloadAsset) | 预加载单张图片。 |
| [startPreload](./utils/startPreload) | 批量预加载。 |

## 音频解锁

| 函数 | 说明 |
| --- | --- |
| [safePlay](./utils/safePlay) | 安全 `play()`（失败排队）。 |
| [unlockAudio](./utils/unlockAudio) | 首次交互解锁音频并播放排队音频。 |
