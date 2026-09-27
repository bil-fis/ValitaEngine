---
title: resolveLayer
description: 分层立绘资源解析，优先状态名对应资源，回退 default。
---

# resolveLayer

::: tip 语法
```ts
function resolveLayer(base: string, statusName: string): string
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`resolveLayer` 分层立绘资源解析：优先返回 `statusName` 对应资源，回退 `default`。供角色模块取图时使用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `base` | `string` | 基础资源路径。 |
| `statusName` | `string` | 状态/表情名。 |

## 返回值

返回解析后的资源 URL 字符串。

## 注解

- 仅在分层模式下有意义，传统模式直接取 `status` 图。
- 角色模块内部调用，业务代码一般用不到。

## 示例

```js
const url = resolveLayer('characters/alice', 'smile')
```

## 另请参阅

- [setCharacter](../character/setCharacter)
- [charFace](../character/charFace)
