---
title: setCharacter
description: 注册角色，支持分层模式（body/skin/face）与传统整图模式。
---

# setCharacter

::: tip 语法
```ts
function setCharacter(name: string, option: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`setCharacter` 注册一个角色。当 `option.layered = true` 时为**分层模式**，需要 `costumes: { name: { body, expressions } }` 与可选 `defaultCostume`；否则为**传统模式**，`option.status: [{ name, url }]`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名（内部标识，也作为说话人）。 |
| `option.layered` | `boolean` | `true` = 分层模式，`false`/省略 = 传统模式。 |
| `option.costumes` | `object` | 分层服装：`{ name: { body, expressions: { faceName: url } } }`。 |
| `option.defaultCostume` | `string` | 分层模式的默认服装名。 |
| `option.status` | `array` | 传统模式的状态图列表 `[{ name, url }]`。 |

## 返回值

无返回值 (`void`)。

## 注解

> [!NOTE]
> 分层模式将角色渲染为 `body/skin/face` 三图层，便于独立切换表情而不重画整图；传统模式按 `status` 列表整体换图。

## 示例

```js
// 分层模式
setCharacter('alice', {
  layered: true,
  defaultCostume: 'default',
  costumes: {
    default: { body: 'a_body.png', expressions: { smile: 'a_smile.png', angry: 'a_angry.png' } },
  },
})

// 传统模式
setCharacter('bob', {
  status: [
    { name: 'default', url: 'bob.png' },
    { name: 'cry', url: 'bob_cry.png' },
  ],
})
```

## 另请参阅

- [showCharacter](./showCharacter)
- [setCharacterCostume](./setCharacterCostume)
