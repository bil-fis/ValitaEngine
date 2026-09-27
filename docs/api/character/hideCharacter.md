---
title: hideCharacter
description: 淡出后移除立绘，并重新均分排列。
---

# hideCharacter

::: tip 语法
```ts
function hideCharacter(name: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`hideCharacter` 在 0.6s 淡出后移除该立绘 DOM，并调用 `repositionCharacters()` 重新均分剩余立绘。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |

## 返回值

无返回值 (`void`)。

## 注解

- 隐藏是异步淡出，DOM 移除发生在动画结束后。
- 剩余立绘会自动重新居中排列，无需手动调用 `repositionCharacters`。

## 示例

```js
hideCharacter('alice')
```

## 另请参阅

- [showCharacter](./showCharacter)
- [hideAllCharacters](./hideAllCharacters)
- [repositionCharacters](./repositionCharacters)
