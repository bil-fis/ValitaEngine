---
title: charFace
description: 切换角色表情（分层换脸或传统换图）。
---

# charFace

::: tip 语法
```ts
function charFace(name: string, face: string, position?: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`charFace` 切换角色表情。分层模式替换 `face` 图层；传统模式切换 `status` 整图。通常由剧本 `charFace` 指令触发，内部调用分层/传统换图逻辑。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |
| `face` | `string` | 表情名或状态名。 |
| `position` | `string` | 可选位置（`left`/`right`/`center`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 分层模式下 `face` 对应 `costumes.<costume>.expressions` 的键。
- 传统模式下 `face` 对应 `status` 的 `name`。

## 示例

```js
// 分层：换笑脸
charFace('alice', 'smile')

// 传统：换状态图
charFace('bob', 'cry')
```

## 另请参阅

- [setCharacterCostume](./setCharacterCostume)
- [showCharacter](./showCharacter)
