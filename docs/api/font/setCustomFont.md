---
title: setCustomFont
description: 运行时生成字体 class 并给所有文本元素应用，返回 className。
---

# setCustomFont

::: tip 语法
```ts
function setCustomFont(family: string, url: string): string
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`setCustomFont` 生成唯一 class（`cfnt_<rand>`）+ `!important` 字体样式，并用 `MutationObserver` 给所有文本元素加该类，返回 className。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `family` | `string` | 字体族名。 |
| `url` | `string` | 字体文件 URL。 |

## 返回值

返回生成的 className 字符串。

## 注解

- 适合在运行时把整页文本切换到某字体（例如切换显示语言对应的字体）。
- 返回的 className 可挂在任意容器上作精细控制。

## 示例

```js
const cls = setCustomFont('MyFont', 'fonts/myfont.ttf')
```

## 另请参阅

- [loadFont](./loadFont)
