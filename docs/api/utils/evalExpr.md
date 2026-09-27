---
title: evalExpr
description: 求值脚本表达式（基于 sf/f/tf 变量）。
---

# evalExpr

::: tip 语法
```ts
function evalExpr(expr: string): any
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`evalExpr` 等价于 `new Function('sf', 'f', 'tf', 'return (' + expr + ')')`，求值脚本表达式。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `expr` | `string` | 表达式字符串。 |

## 返回值

返回表达式求值结果。

## 注解

- 变量以 `sf.`（系统标志）/ `f.`（标志）/ `tf.`（临时变量）前缀引用。
- 用于指令参数中的动态表达式求值。

## 示例

```js
evalExpr('sf.flag1 && tf.count > 3') // => boolean
```

## 另请参阅

- [evalCondition](./evalCondition)
