---
title: freeEngineImage
description: 清理指定图片层。
---

# freeEngineImage

::: tip 语法
```ts
function freeEngineImage(ins: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`freeEngineImage` 清理指定图片层（移除其图片元素）。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ins.layer` | `string` | 要清理的图片层名。 |

## 返回值

无返回值 (`void`)。

## 注解

- 与 `showEngineImage` 成对使用，避免图片层堆积。

## 示例

```js
freeEngineImage({ layer: 'image-0' })
```

## 另请参阅

- [showEngineImage](./showEngineImage)
