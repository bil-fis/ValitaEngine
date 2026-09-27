---
title: goScript
description: 切换脚本上下文，可跳标签并可执行进出钩子。
---

# goScript

::: tip 语法
```ts
function goScript(name: string, label?: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`goScript` 切换上下文：保存当前、恢复目标 `index` 或跳 `label`、执行 `onLeave` / `onEnter` 钩子，并 `executeNext`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 目标脚本上下文名。 |
| `label` | `string` | 可选标签，跳转该 label 后开始执行。 |

## 返回值

无返回值 (`void`)。

## 注解

> [!NOTE]
> 切换上下文不影响已注册的指令处理器（`pluginHandlers`）与各模块状态，仅切换「当前执行哪段剧本」。

## 示例

```js
goScript('minigame')
goScript('game', 'chapter_2')
```

## 另请参阅

- [defineScript](./defineScript)
