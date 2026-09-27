---
title: applyScene
description: 恢复场景快照（背景 + 立绘）。
---

# applyScene

::: tip 语法
```ts
function applyScene(scene: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`applyScene` 将背景与立绘恢复到快照记录的状态。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `scene` | `object` | `captureScene()` 返回的快照。 |

## 返回值

无返回值 (`void`)。

## 注解

- 用于历史回看或睡眠/回忆演出，重建当时的画面。

## 示例

```js
applyScene(scene)
```

## 另请参阅

- [captureScene](./captureScene)
