---
title: rewindToHistory
description: 回看历史，重设对话/场景/语音。
---

# rewindToHistory

::: tip 语法
```ts
function rewindToHistory(index: number): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`rewindToHistory` 根据 `gameState.history[index]` 恢复当时的对话、背景、立绘与语音，用于历史回看。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `index` | `number` | 历史条目索引。 |

## 返回值

无返回值 (`void`)。

## 注解

- 回看为只读，不修改游戏进度；退出回看后继续当前剧情。
- 通常配合历史面板的条目点击使用。

## 示例

```js
rewindToHistory(3)
```

## 另请参阅

- [showHistory](./showHistory)
