---
title: showInputModal
description: 弹出文本输入弹窗，结果写入 tf.input_result。
---

# showInputModal

::: tip 语法
```ts
function showInputModal(ins: { target: string; [key: string]: any }): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`showInputModal` 弹出文本输入弹窗，用户输入结果写入 `tf.input_result`，确认后跳转到 `ins.target` 标签。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ins.target` | `string` | 确认后跳转的 label。 |
| `ins` | `object` | 输入弹窗配置（标题、占位符等）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 跳转使用脚本标签机制，目标 label 需在剧本中定义。
- 输入结果可通过变量 `tf.input_result` 在后续指令读取。

## 示例

```js
showInputModal({ target: 'after_input', title: '请输入你的名字' })
```

## 另请参阅

- [goScript](./goScript)
