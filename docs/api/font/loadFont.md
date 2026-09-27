---
title: loadFont
description: 注入 @font-face 与 preload，使指定字体可用。
---

# loadFont

::: tip 语法
```ts
function loadFont(family: string, url: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadFont` 注入 `@font-face`（truetype）与 `<link rel="preload">`，让指定 `family` 可用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `family` | `string` | 字体族名。 |
| `url` | `string` | 字体文件 URL。 |

## 返回值

无返回值 (`void`)。

## 注解

- 引擎默认附带 HarmonyOS Sans（`engine/font` 或 `src/assets/font`），由 `loadTyranoConfig` 在加载 Tyrano 配置时一并注入。
- 适合加载自定义/商用字体。

## 示例

```js
loadFont('MyFont', 'fonts/myfont.ttf')
```

## 另请参阅

- [setCustomFont](./setCustomFont)
- [loadTyranoConfig](../core/loadTyranoConfig)
