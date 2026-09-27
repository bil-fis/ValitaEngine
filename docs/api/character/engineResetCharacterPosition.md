---
title: engineResetCharacterPosition
description: 将立绘复位到初始位置。
---

# engineResetCharacterPosition

::: tip 语法
```ts
function engineResetCharacterPosition(charWrapper: HTMLElement): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineResetCharacterPosition` 将立绘容器恢复为注册/显示时记录的初始位置 `initialPosition`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `charWrapper` | `HTMLElement` | 立绘容器元素。 |

## 返回值

无返回值 (`void`)。

## 注解

- 初始位置在 `showCharacter` 显示时记录，便于移动后一键复位。

## 示例

```js
engineResetCharacterPosition(wrapper)
```

## 另请参阅

- [showCharacter](./showCharacter)
