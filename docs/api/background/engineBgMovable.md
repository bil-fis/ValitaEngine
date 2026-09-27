---
title: engineBgMovable
description: 切换背景是否可拖动。
---

# engineBgMovable

::: tip 语法
```ts
function engineBgMovable(enabled: boolean): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineBgMovable` 设置背景是否可拖动，配合 `engineMoveBg` 使用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `enabled` | `boolean` | 是否可拖动。 |

## 返回值

无返回值 (`void`)。

## 注解

- 开启后可结合拖拽事件更新 `engineMoveBg` 的平移量。

## 示例

```js
engineBgMovable(true)
```

## 另请参阅

- [engineMoveBg](./engineMoveBg)
