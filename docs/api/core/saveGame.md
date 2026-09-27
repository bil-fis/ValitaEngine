---
title: saveGame
description: 存档到 localStorage（行/历史/变量/开关）。
---

# saveGame

::: tip 语法
```ts
function saveGame(slot?: number): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`saveGame` 将当前行索引、历史、变量、开关写入 `localStorage.valita_save[slot]`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `slot` | `number` | 存档槽，默认 `0`。 |

## 返回值

无返回值 (`void`)。

## 注解

- 存档为本地持久化，刷新页面后仍可读取。
- 变量与开关（`tf` / `f` / `sf`）一并保存，保证分支状态一致。

## 示例

```js
saveGame()       // 槽 0
saveGame(1)      // 槽 1
```

## 另请参阅

- [loadGame](./loadGame)
