---
title: startPreload
description: 批量预加载资源（Promise.all）。
---

# startPreload

::: tip 语法
```ts
function startPreload(urls: string[]): Promise<void[]>
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`startPreload` 批量预加载（对 `urls` 调用 `preloadAsset` 并 `Promise.all`）。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `urls` | `string[]` | 资源 URL 数组。 |

## 返回值

返回 `Promise`，全部预加载完成后 resolve。

## 注解

- 适合场景切换前预载该场景图片，减少卡顿。
- 单个失败不影响整体（见 `preloadAsset`）。

## 示例

```js
await startPreload(['bg1.jpg', 'bg2.jpg', 'alice.png'])
```

## 另请参阅

- [preloadAsset](./preloadAsset)
