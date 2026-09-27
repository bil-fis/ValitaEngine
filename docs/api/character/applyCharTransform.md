---
title: applyCharTransform
description: 应用立绘缩放与翻转变换。
---

# applyCharTransform

::: tip 语法
```ts
function applyCharTransform(wrapper: HTMLElement): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`applyCharTransform` 按 `charScaleMap[name]` 或 `config.globalCharScale` 设置缩放；`reflect` 时插入 `scaleX(-1)`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `wrapper` | `HTMLElement` | 立绘容器。 |

## 返回值

无返回值 (`void`)。

## 注解

- 在显示、移动、缩放变更后调用，统一应用变换。
- 翻转与缩放合并写入 `transform`，避免覆盖。

## 示例

```js
applyCharTransform(wrapper)
```

## 另请参阅

- [engineSetCharScale](./engineSetCharScale)
- [engineSetGlobalCharScale](./engineSetGlobalCharScale)
