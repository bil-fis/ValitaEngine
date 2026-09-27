---
title: scaleCoord
description: 设计分辨率坐标换算（当前直接转 number）。
---

# scaleCoord

::: tip 语法
```ts
function scaleCoord(v: number | string, horizontal?: boolean): number
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`scaleCoord` 设计分辨率坐标换算。当前实现直接转 `number`，不随窗口缩放（缩放由 `fitStage` 统一处理）。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `v` | `number \| string` | 坐标值。 |
| `horizontal` | `boolean` | 是否水平方向（预留）。 |

## 返回值

返回 `number` 坐标。

## 注解

- 业务代码应使用设计分辨率坐标，运行期由舞台缩放换算。

## 示例

```js
scaleCoord('200') // => 200
```
