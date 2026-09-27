---
title: engineLensMoveBg
description: 在镜头（lens）模式下平移背景。
---

# engineLensMoveBg

::: tip 语法
```ts
function engineLensMoveBg(option: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineLensMoveBg` 在镜头（lens）模式下平移背景，作用于镜头坐标系。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `option` | `object` | 镜头平移参数（如 `x`/`y`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 与 `engineMoveBg` 的区别在于它参与镜头（`camera`）变换叠加。
- 常用于「镜头推近背景某区域」的演出。

## 示例

```js
engineLensMoveBg({ x: 30 })
```

## 另请参阅

- [engineMoveBg](./engineMoveBg)
