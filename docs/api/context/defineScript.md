---
title: defineScript
description: 注册一个命名脚本上下文（指令数组）。
---

# defineScript

::: tip 语法
```ts
function defineScript(name: string, instructions: Array<object>): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`defineScript` 注册一个名为 `name` 的脚本上下文 `{ script, index, callStack, sleepStack, type: 'script', ... }`；首个注册的设为 `S.activeContext`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 脚本上下文名。 |
| `instructions` | `array` | 指令对象数组。 |

## 返回值

无返回值 (`void`)。

## 注解

- 每个上下文独立维护执行指针与调用栈，互不干扰。
- 通过 `goScript` 在上下文间切换。

## 示例

```js
defineScript('game', [
  { type: 'showSayLine', name: 'alice', text: '你好' },
  { type: 'label', name: 'loop' },
  { type: 'jump', target: 'loop' },
])
```

## 另请参阅

- [goScript](./goScript)
