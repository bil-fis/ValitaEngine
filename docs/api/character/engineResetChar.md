---
title: engineResetChar
description: 复位角色的缩放与变换。
---

# engineResetChar

::: tip 语法
```ts
function engineResetChar(name: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineResetChar` 清空该角色的 `charScaleMap` 并恢复初始变换。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |

## 返回值

无返回值 (`void`)。

## 注解

- 缩放复位后将继承 `config.globalCharScale`。

## 示例

```js
engineResetChar('alice')
```

## 另请参阅

- [engineSetCharScale](./engineSetCharScale)
