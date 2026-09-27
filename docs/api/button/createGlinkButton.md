---
title: createGlinkButton
description: 创建图文按钮，文字居中于图形。
---

# createGlinkButton

::: tip 语法
```ts
function createGlinkButton(ins: object): HTMLElement
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`createGlinkButton` 创建图文按钮（`.glink-button`）：文字居中于图形，支持 `text` / `size` / `font_color` / `bold`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ins.text` | `string` | 按钮文字。 |
| `ins.size` | `number` | 字号。 |
| `ins.font_color` | `string` | 文字颜色。 |
| `ins.bold` | `boolean` | 加粗。 |
| `ins.graphic` | `string` | 背景图形。 |
| `ins.x` / `y` | `number` | 坐标。 |

## 返回值

返回图文按钮 `HTMLElement`。

## 注解

- 适合选项、链接类按钮，文字与图形联动。

## 示例

```js
createGlinkButton({ text: '继续', graphic: 'glink.png', size: 24, font_color: '#fff' })
```

## 另请参阅

- [createButton](./createButton)
