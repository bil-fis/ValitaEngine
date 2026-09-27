---
title: renderChoices
description: 渲染选项覆盖层，支持回调或跳转标签。
---

# renderChoices

::: tip 语法
```ts
function renderChoices(options: Array<{ text: string; jump?: string; function?: () => void }>): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`renderChoices` 在 `.choice-container` 中渲染选项；点击触发 `opt.function()` 或跳 `opt.jump` 标签，并暂停自动跳过。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `options` | `array` | 选项数组，每项含 `text` 与 `jump`/`function`。 |

## 返回值

无返回值 (`void`)。

## 注解

- 选项为阻塞型：脚本在做出选择前不会继续。
- `jump` 经标签机制跳转，`function` 执行后通常手动 `doNext()`。

## 示例

```js
renderChoices([
  { text: '是', jump: 'route_yes' },
  { text: '否', jump: 'route_no' },
])
```

## 另请参阅

- [goScript](../core/goScript)
- [doNext](../core/doNext)
