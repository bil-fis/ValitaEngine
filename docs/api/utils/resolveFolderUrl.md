---
title: resolveFolderUrl
description: 按文件夹类别映射到对应资源前缀。
---

# resolveFolderUrl

::: tip 语法
```ts
function resolveFolderUrl(file: string, folder: string): string
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`resolveFolderUrl` 按 `folder`（`image`/`fgimage`/`bgimage`/`sound`/`video`）映射到对应资源前缀。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `file` | `string` | 文件名。 |
| `folder` | `string` | 文件夹类别。 |

## 返回值

返回完整资源 URL 字符串。

## 注解

- 各 folder 的前缀由配置决定，统一在此处转换。
- 是 `resolveResourceUrl` 的语义化封装。

## 示例

```js
resolveFolderUrl('click.ogg', 'sound') // => <sound 前缀>/click.ogg
```
