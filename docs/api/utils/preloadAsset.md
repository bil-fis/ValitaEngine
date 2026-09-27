---
title: preloadAsset
description: 预加载单张图片（Promise）。
---

# preloadAsset

::: tip 语法
```ts
function preloadAsset(url: string): Promise<void>
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`preloadAsset` 预加载单张图片，返回 `Promise`，加载完成（或失败）后 resolve。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 图片 URL。 |

## 返回值

返回 `Promise<void>`。

## 注解

- 失败也 resolve（不阻塞），避免单张图影响整体预加载。
- 与 `startPreload` 配合批量预载。

## 示例

```js
await preloadAsset('bg.jpg')
```

## 另请参阅

- [startPreload](./startPreload)
