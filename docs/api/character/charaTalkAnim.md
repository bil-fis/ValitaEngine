---
title: charaTalkAnim
description: 说话时播放上弹动画（由全局开关控制）。
---

# charaTalkAnim

::: tip 语法
```ts
function charaTalkAnim(name: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`charaTalkAnim` 当说话角色在上弹动画开关开启时，播放轻微上弹动画。由 `showSayLine` 在显示对白时调用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 当前说话角色名。 |

## 返回值

无返回值 (`void`)。

## 注解

- 行为由 `__charaTalkAnimValue` / `__charaTalkAnimTime` 控制；关闭时（`'none'`）不播放。
- 用于增强「正在说话」的视觉反馈。

## 示例

```js
charaTalkAnim('alice')
```

## 另请参阅

- [showSayLine](../dialogue/showSayLine)
- [animateCharacter](./animateCharacter)
