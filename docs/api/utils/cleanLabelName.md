---
title: cleanLabelName
description: 去除标签名前缀 *。
---

# cleanLabelName

::: tip 语法
```ts
function cleanLabelName(label: string): string
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`cleanLabelName` 去除标签名前缀 `*`，得到纯标签标识。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `label` | `string` | 含 `*` 前缀的标签名。 |

## 返回值

返回清洗后的标签名字符串。

## 注解

- 剧本标签常写作 `*label`，跳转时内部统一清洗。

## 示例

```js
cleanLabelName('*scene_1') // => 'scene_1'
```
