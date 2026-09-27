---
title: getOrCreateLayer
description: 创建/获取 UI 层（ui/fix/image），带 UI 偏移。
---

# getOrCreateLayer

::: tip 语法
```ts
function getOrCreateLayer(id: string): HTMLElement
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`getOrCreateLayer` 创建或获取 `#ui-layer` / `#fix-layer` / `#image-layer-<n>`，挂在 `.world` 内并应用 `UI_OFFSET_X/Y` 偏移。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 层标识（`ui` / `fix` / `image-<n>`）。 |

## 返回值

返回对应的层 `HTMLElement`。

## 注解

- 重复调用返回同一实例（幂等）。
- UI 偏移保证按钮对齐主题视觉位置。

## 示例

```js
const layer = getOrCreateLayer('ui')
```

## 另请参阅

- [getOrCreateImageLayer](./getOrCreateImageLayer)
- [appendToLayer](./appendToLayer)
