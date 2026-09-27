---
title: repositionCharacters
description: 根据当前显示数量自动均分排列立绘。
---

# repositionCharacters

::: tip 语法
```ts
function repositionCharacters(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`repositionCharacters` 根据当前显示的立绘数量，按 `left/center/right` 自动计算并均分水平位置。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 立绘显隐后引擎自动调用；也可在切换位置后手动调用。
- 显式指定 `left`/`top` 的立绘不会被均分覆盖。

## 示例

```js
repositionCharacters()
```

## 另请参阅

- [showCharacter](./showCharacter)
