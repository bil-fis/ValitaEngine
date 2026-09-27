---
title: showStaticText
description: 在静态文字层显示文本，支持定位、样式与入场动画。
---

# showStaticText

::: tip 语法
```ts
function showStaticText(text: string, option?: object): void | Promise
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`showStaticText` 在 `#text-layer` 显示静态文字（`.static-text`）。`option` 支持 `x,y,size,color,bold,edge,time,in_effect,wait`；`wait = true` 返回动画结束的 Promise，可阻塞脚本。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `text` | `string` | 文本内容。 |
| `option.x` / `y` | `number` | 坐标。 |
| `option.size` | `number` | 字号。 |
| `option.color` | `string` | 颜色。 |
| `option.bold` | `boolean` | 加粗。 |
| `option.edge` | `string` | 描边样式。 |
| `option.time` | `number` | 入场时长。 |
| `option.in_effect` | `string` | 入场效果名。 |
| `option.wait` | `boolean` | 等待动画结束（返回 Promise）。 |

## 返回值

`void`；`wait = true` 时返回 `Promise`。

## 注解

- 静态文字层独立于对话框，适合标题/旁注/系统提示。
- 用 `clearStaticText` 清空。

## 示例

```js
await showStaticText('第一章', { x: 400, y: 300, size: 48, bold: true, wait: true })
```

## 另请参阅

- [clearStaticText](./clearStaticText)
