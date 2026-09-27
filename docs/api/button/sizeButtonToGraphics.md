---
title: sizeButtonToGraphics
description: 内部工具，按图形原始尺寸对齐按钮盒。
---

# sizeButtonToGraphics

::: tip 语法
```ts
function sizeButtonToGraphics(btn: HTMLElement, urls: string[], o: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`sizeButtonToGraphics` 内部工具：按图形原始尺寸对齐按钮盒，使点击区域与图形一致。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `btn` | `HTMLElement` | 按钮元素。 |
| `urls` | `string[]` | 各状态图形 URL。 |
| `o` | `object` | 尺寸/坐标选项。 |

## 返回值

无返回值 (`void`)。

## 注解

- 由 `createButton` 内部调用，业务代码一般不需直接使用。

## 示例

```js
sizeButtonToGraphics(btn, ['btn.png'], { width: 200, height: 60 })
```

## 另请参阅

- [createButton](./createButton)
