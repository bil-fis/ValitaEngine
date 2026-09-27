---
title: convertColor
description: Tyrano 0xRRGGBB 转 CSS #RRGGBB。
---

# convertColor

::: tip 语法
```ts
function convertColor(val: string | number): string
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`convertColor` 将 Tyrano 的 `0xRRGGBB` 颜色格式转换为 CSS `#RRGGBB`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `val` | `string \| number` | Tyrano 颜色值（如 `0xff0000` 或 `'0xff0000'`）。 |

## 返回值

返回 CSS 颜色字符串（如 `'#ff0000'`）。

## 注解

- 兼容层常用，便于复用 Tyrano 配置中的颜色写法。

## 示例

```js
convertColor('0xff0000') // => '#ff0000'
```
