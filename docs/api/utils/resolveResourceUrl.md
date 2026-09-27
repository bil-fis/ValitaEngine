---
title: resolveResourceUrl
description: 拼接资源前缀，处理绝对/相对 URL。
---

# resolveResourceUrl

::: tip 语法
```ts
function resolveResourceUrl(url: string, prefix: string): string
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`resolveResourceUrl` 若 `url` 非 `http` / `//` / `./` 开头，则拼接 `prefix`（资源前缀见[配置文件](../guide/config.md)）。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 资源路径。 |
| `prefix` | `string` | 资源前缀。 |

## 返回值

返回完整资源 URL 字符串。

## 注解

- 绝对 URL（`http(s)://`、`//`）、相对（`./`）直接原样返回。
- 主题/配置可覆盖 `prefix` 改变资源根目录。

## 示例

```js
resolveResourceUrl('bg.jpg', 'data/scenario/') // => 'data/scenario/bg.jpg'
resolveResourceUrl('https://x/bg.jpg', 'data/') // => 'https://x/bg.jpg'
```
