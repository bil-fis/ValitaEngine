---
title: loadGame
description: 读档并恢复行索引、历史、变量与开关。
---

# loadGame

::: tip 语法
```ts
function loadGame(slot?: number): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadGame` 从 `localStorage.valita_save[slot]` 恢复行索引、历史、变量、开关，并从该位置继续剧本。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `slot` | `number` | 存档槽，默认 `0`。 |

## 返回值

无返回值 (`void`)。

## 注解

- 读取后会重建场景（背景/立绘），并恢复到存档时的状态。
- 若对应槽位无存档，无操作。

## 示例

```js
loadGame()
```

## 另请参阅

- [saveGame](./saveGame)
