---
title: unlockCG
description: 解锁 CG 并写入系统存档。
---

# unlockCG

::: tip 语法
```ts
function unlockCG(id: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`unlockCG` 将指定 CG 标识加入 `cgList` 与系统存档 `cg_unlocked`，供鉴赏画廊读取。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | CG 标识。 |

## 返回值

无返回值 (`void`)。

## 注解

- 解锁状态持久化在系统存档，重新进入游戏仍可见。
- 在展示关键 CG 时调用，例如 `unlockCG('ep1_1')`。

## 示例

```js
unlockCG('ep1_1')
```

## 另请参阅

- [openCGGallery](./openCGGallery)
