---
title: engineSetGlobalCharScale
description: 设置全局立绘缩放比例。
---

# engineSetGlobalCharScale

::: tip 语法
```ts
function engineSetGlobalCharScale(scale: number): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineSetGlobalCharScale` 写入 `config.globalCharScale`，影响所有未单独设置缩放的立绘。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `scale` | `number` | 全局缩放比例。 |

## 返回值

无返回值 (`void`)。

## 注解

- 单角色通过 `engineSetCharScale` 设置的缩放会覆盖全局值。
- 适合「全体拉近/推远」的演出效果。

## 示例

```js
engineSetGlobalCharScale(1.1)
```

## 另请参阅

- [engineSetCharScale](./engineSetCharScale)
