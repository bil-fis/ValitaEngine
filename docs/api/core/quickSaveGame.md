---
title: quickSaveGame
description: 快速存档（当前为预留空操作）。
---

# quickSaveGame

::: tip 语法
```ts
function quickSaveGame(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`quickSaveGame` 快速存档。当前引擎未挂载该函数的实际实现，调用时为安全空操作，作为预留契约保留。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

> [!WARNING]
> 该函数当前为占位实现（no-op）。如需快速存档，请直接使用 `saveGame` 指定固定槽位。

## 示例

```js
quickSaveGame()
```

## 另请参阅

- [saveGame](./saveGame)
