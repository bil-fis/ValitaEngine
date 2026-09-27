---
title: evalCondition
description: 条件求值，支持比较与逻辑运算。
---

# evalCondition

::: tip 语法
```ts
function evalCondition(cond: string): boolean
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`evalCondition` 条件求值：支持 `== != >= <= > <` 与 `&& ||`，变量以 `sf.` / `tf.` / `f.` 前缀引用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `cond` | `string` | 条件表达式。 |

## 返回值

返回布尔值。

## 注解

- 用于分支指令（如 `if`）判断走向。
- 与 `evalExpr` 类似，但语义专注于条件。

## 示例

```js
evalCondition('f.route == "A" && sf.unlocked')
```

## 另请参阅

- [evalExpr](./evalExpr)
