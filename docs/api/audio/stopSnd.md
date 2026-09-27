---
title: stopSnd
description: 停止全部音效并清空列表。
---

# stopSnd

::: tip 语法
```ts
function stopSnd(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`stopSnd` 遍历 `sndAudios` 停止并清空全部音效。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 用于清场（如切换场景、退出剧本）时一次性停掉所有音效。

## 示例

```js
stopSnd()
```

## 另请参阅

- [stopSe](./stopSe)
- [playSnd](./playSnd)
