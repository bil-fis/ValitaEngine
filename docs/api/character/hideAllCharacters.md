---
title: hideAllCharacters
description: 批量隐藏所有立绘，可等待完成。
---

# hideAllCharacters

::: tip 语法
```ts
function hideAllCharacters(time?: number, wait?: boolean): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`hideAllCharacters` 对已显示立绘执行淡出隐藏，可一次性清空舞台。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `time` | `number` | 淡出时长 (ms)。 |
| `wait` | `boolean` | 是否等待淡出完成。 |

## 返回值

无返回值 (`void`)。

## 注解

- 常用于场景切换前清场，或进入背景特写时隐藏全部立绘。

## 示例

```js
hideAllCharacters(300)
```

## 另请参阅

- [hideCharacter](./hideCharacter)
