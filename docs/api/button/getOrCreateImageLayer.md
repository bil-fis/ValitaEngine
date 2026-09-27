---
title: getOrCreateImageLayer
description: 按层名取得或创建图片层。
---

# getOrCreateImageLayer

::: tip 语法
```ts
function getOrCreateImageLayer(layer: string): HTMLElement
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`getOrCreateImageLayer` 按层名取得或创建图片层。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `layer` | `string` | 图片层名。 |

## 返回值

返回图片层 `HTMLElement`。

## 注解

- 用于 `showEngineImage` 内部，业务代码一般不需直接调用。

## 示例

```js
const imgLayer = getOrCreateImageLayer('image-0')
```

## 另请参阅

- [showEngineImage](./showEngineImage)
