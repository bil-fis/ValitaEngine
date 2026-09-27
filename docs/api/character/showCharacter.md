---
title: showCharacter
description: 显示或换图角色立绘，支持定位、翻转、交叉淡入与等待加载。
---

# showCharacter

::: tip 语法
```ts
function showCharacter(name: string, option?: object): Promise<void>
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`showCharacter` 显示或切换立绘。`option` 支持 `costume` / `status` / `position` / `storage` / 绝对坐标 / `reflect` / `cross` / `time` / `wait`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名（须已 `setCharacter` 注册）。 |
| `option.costume` | `string` | 分层服装名。 |
| `option.status` | `string` | 传统模式的状态名。 |
| `option.position` | `string` | `left` / `right` / `center` / `auto`。 |
| `option.storage` | `string` | 直接图 URL，覆盖 `states` 取图。 |
| `option.left` / `top` / `width` / `height` | `number` | 绝对坐标（按设计分辨率缩放）。 |
| `option.reflect` | `boolean` | 水平翻转。 |
| `option.cross` | `boolean` | 交叉淡入。 |
| `option.time` | `number` | 淡入时长 (ms)。 |
| `option.wait` | `boolean` | 等待图片加载（5s 超时）后 resolve。 |

## 返回值

返回 `Promise<void>`；`wait = true` 时图片加载完成后 resolve，可阻塞脚本。

## 注解

- 不传 `position` 时，已在场的立绘会自动 `repositionCharacters` 均分。
- `storage` 适合一次性特写，不受角色状态表约束。

## 示例

```js
// 简单显示，左侧淡入
await showCharacter('alice', { position: 'left', time: 500 })

// 直接指定图片
await showCharacter('alice', { storage: 'alice_special.png', wait: true })
```

## 另请参阅

- [hideCharacter](./hideCharacter)
- [setCharacter](./setCharacter)
- [repositionCharacters](./repositionCharacters)
