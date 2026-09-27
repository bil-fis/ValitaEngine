---
title: createButton
description: 创建图片按钮（含常态/悬停/按下/激活图）。
---

# createButton

::: tip 语法
```ts
function createButton(ins: object): HTMLElement
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`createButton` 创建图片按钮。支持 `graphic` / `enterimg` / `activeimg` / `clickimg` / `x` / `y` / `width` / `height` / `fix` / `visible` / `hint`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ins.graphic` | `string` | 常态图。 |
| `ins.enterimg` | `string` | 悬停图。 |
| `ins.activeimg` | `string` | 激活图。 |
| `ins.clickimg` | `string` | 按下图。 |
| `ins.x` / `y` | `number` | 坐标。 |
| `ins.width` / `height` | `number` | 尺寸。 |
| `ins.fix` | `boolean` | 是否固定在 `fix` 层。 |
| `ins.visible` | `boolean` | 初始可见。 |
| `ins.hint` | `string` | 提示文本。 |

## 返回值

返回按钮 `HTMLElement`。

## 注解

- 按钮盒尺寸由 `sizeButtonToGraphics` 按图形原始尺寸对齐。
- 悬停/按下切换对应图，提升交互反馈。

## 示例

```js
const btn = createButton({
  graphic: 'btn_start.png',
  enterimg: 'btn_start_hover.png',
  x: 400, y: 500,
  onClick: () => startGame(),
})
```

## 另请参阅

- [sizeButtonToGraphics](./sizeButtonToGraphics)
- [handleButtonAction](./handleButtonAction)
