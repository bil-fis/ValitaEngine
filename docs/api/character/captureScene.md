---
title: captureScene
description: 快照当前背景 + 立绘场景，供历史回看使用。
---

# captureScene

::: tip 语法
```ts
function captureScene(): object
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`captureScene` 记录当前背景与立绘状态，返回一份快照对象。

## 参数

此函数不接受参数。

## 返回值

返回场景快照对象（`{ background, characters, ... }`）。

## 注解

- 快照在 `finishSayLine` 时随历史条目保存，用于 `rewindToHistory` 回看。

## 示例

```js
const scene = captureScene()
```

## 另请参阅

- [applyScene](./applyScene)
- [rewindToHistory](../core/rewindToHistory)
