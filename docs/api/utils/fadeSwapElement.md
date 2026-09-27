---
title: fadeSwapElement
description: 半透明交叉淡入换图。
---

# fadeSwapElement

::: tip 语法
```ts
function fadeSwapElement(el: HTMLElement, newSrc: string, time: number): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`fadeSwapElement` 将元素半透明交叉淡入换为新图。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `el` | `HTMLElement` | 图片元素。 |
| `newSrc` | `string` | 新图 URL。 |
| `time` | `number` | 淡入时长 (ms)。 |

## 返回值

无返回值 (`void`)。

## 注解

- 常用于立绘/背景换图，避免硬切闪烁。

## 示例

```js
fadeSwapElement(imgEl, 'new.png', 300)
```
