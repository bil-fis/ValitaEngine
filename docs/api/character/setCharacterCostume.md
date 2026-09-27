---
title: setCharacterCostume
description: 切换分层角色的服装，并重渲染图层。
---

# setCharacterCostume

::: tip 语法
```ts
function setCharacterCostume(name: string, costume: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`setCharacterCostume` 设置分层角色的 `activeCostume` 并重渲染 `body/skin/face` 三图层。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |
| `costume` | `string` | 服装名（须存在于 `costumes`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 仅对分层模式角色有效；传统模式请使用 `status` 换图。
- 切换服装会重建图层 DOM，表情回到该服装的默认表情。

## 示例

```js
setCharacterCostume('alice', 'school')
```

## 另请参阅

- [setCharacter](./setCharacter)
- [charFace](./charFace)
