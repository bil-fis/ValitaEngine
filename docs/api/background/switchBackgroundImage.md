---
title: switchBackgroundImage
description: 交换 #background 与 #background2 的 src，实现无缝过渡。
---

# switchBackgroundImage

::: tip 语法
```ts
function switchBackgroundImage(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`switchBackgroundImage` 交换 `#background` 与 `#background2` 的 `src`，实现无闪烁平滑过渡。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 需先 `loadNextBackground` 预热备用层。
- 交换是瞬时的 DOM 操作，配合前置淡入可达到平滑效果。

## 示例

```js
loadNextBackground('bg2.jpg')
switchBackgroundImage()
```

## 另请参阅

- [loadNextBackground](./loadNextBackground)
