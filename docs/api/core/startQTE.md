---
title: startQTE
description: 启动 QTE 点击挑战覆盖层。
---

# startQTE

::: tip 语法
```ts
function startQTE(ins: { tap_target: string; timeout_target: string; [key: string]: any }): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`startQTE` 渲染 QTE 覆盖层：限定时间内点击命中 → 跳 `tap_target`，超时 → 跳 `timeout_target`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ins.tap_target` | `string` | 命中跳转 label。 |
| `ins.timeout_target` | `string` | 超时跳转 label。 |
| `ins` | `object` | QTE 配置（时限、提示文本等）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 时限内未点击视为超时，进入 `timeout_target` 分支。
- 命中与超时都通过标签跳转，分支需在剧本中定义。

## 示例

```js
startQTE({ tap_target: 'win', timeout_target: 'lose', time: 3000 })
```

## 另请参阅

- [goScript](./goScript)
