---
title: appendToLayer
description: 把按钮加入 ui/fix 层，恢复指针事件。
---

# appendToLayer

::: tip 语法
```ts
function appendToLayer(el: HTMLElement, layerName: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`appendToLayer` 把元素加入 `ui` / `fix` 层，并将子元素恢复 `pointer-events:auto`，确保可点击。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `el` | `HTMLElement` | 要加入的按钮元素。 |
| `layerName` | `string` | 层名（`ui` / `fix`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 世界层默认可能禁用指针事件，本函数保证按钮可交互。

## 示例

```js
appendToLayer(myButton, 'ui')
```

## 另请参阅

- [getOrCreateLayer](./getOrCreateLayer)
- [createButton](./createButton)
