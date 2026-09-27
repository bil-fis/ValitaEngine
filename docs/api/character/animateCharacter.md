---
title: animateCharacter
description: 播放角色 CSS 动画（nod/shake/walk/leave 或自定义）。
---

# animateCharacter

::: tip 语法
```ts
function animateCharacter(name: string, animation: string, options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`animateCharacter` 给立绘容器添加对应动画类：`nod` / `shake` / `leaveLeft` / `leaveRight` / `walkLeft` / `walkRight`（或任意自定义类名）。动画结束自动移除。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |
| `animation` | `string` | 动画类名（`nod`/`shake`/`walkLeft` 等或自定义）。 |
| `options.duration` | `number` | 时长 (ms)。 |
| `options.onComplete` | `function` | 完成回调。 |

## 返回值

无返回值 (`void`)。

## 注解

- 自定义动画需在主题 CSS 中定义对应 keyframes/类。
- `onComplete` 在动画移除后调用，可用于衔接后续逻辑。

## 示例

```js
animateCharacter('alice', 'nod', { duration: 500, onComplete: () => doNext() })
```

## 另请参阅

- [shakeCharacter](./shakeCharacter)
- [charaTalkAnim](./charaTalkAnim)
