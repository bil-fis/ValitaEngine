---
title: resolveDynamic
description: "递归解析对象中的 {__dyn: 表达式} 动态引用。"
---

# resolveDynamic

::: tip 语法
```ts
function resolveDynamic(obj: object): object
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`resolveDynamic` 递归解析对象中的 `{ __dyn: 表达式 }` 动态引用，替换为求值结果。指令在执行前会先经此解析。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `obj` | `object` | 含动态引用的对象。 |

## 返回值

返回解析后的新对象（不修改原对象）。

## 注解

- 表达式使用 `evalExpr` 求值，变量前缀 `sf./f./tf.`。
- 让指令参数支持运行时计算，而非写死。

## 示例

```js
resolveDynamic({ text: { __dyn: 'tf.name + " 回来了"' } })
```

## 另请参阅

- [evalExpr](./evalExpr)
