---
title: engineShakeChar
description: 抖动立绘的引擎入口封装。
---

# engineShakeChar

::: tip 语法
```ts
function engineShakeChar(name: string, option?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineShakeChar` 是 `shakeCharacter` 的引擎入口封装，供脚本指令调用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |
| `option` | `object` | 同 `shakeCharacter` 的 `options`（direction/count/swing/time）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 剧本指令通常经由本函数，业务代码可直接用 `shakeCharacter`。

## 示例

```js
engineShakeChar('alice', { direction: 'x', count: 3, time: 300 })
```

## 另请参阅

- [shakeCharacter](./shakeCharacter)
