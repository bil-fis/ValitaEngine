---
title: engineSetCharScale
description: 设置单个角色的缩放比例。
---

# engineSetCharScale

::: tip 语法
```ts
function engineSetCharScale(name: string, scale: number): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineSetCharScale` 写入 `charScaleMap[name]` 并调用 `applyCharTransform` 重绘该角色。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |
| `scale` | `number` | 缩放比例（1 = 原始大小）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 单角色缩放优先级高于全局缩放。
- 用于特写放大某角色而不影响其它立绘。

## 示例

```js
engineSetCharScale('alice', 1.2)
```

## 另请参阅

- [applyCharTransform](./applyCharTransform)
- [engineSetGlobalCharScale](./engineSetGlobalCharScale)
