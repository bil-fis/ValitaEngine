---
title: openCGGallery
description: 打开 CG 鉴赏画廊，未解锁项灰度显示。
---

# openCGGallery

::: tip 语法
```ts
function openCGGallery(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`openCGGallery` 渲染 `cgList` 中已解锁的 CG（使用主题 `.cg-grid` 或内置 grid），未解锁项以灰度显示。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- CG 解锁状态来自系统存档 `cg_unlocked`，由 `unlockCG` 写入。
- 点击已解锁 CG 可进入幻灯片（见 `startCGSlideshow`）。

## 示例

```js
openCGGallery()
```

## 另请参阅

- [unlockCG](./unlockCG)
- [startCGSlideshow](./startCGSlideshow)
