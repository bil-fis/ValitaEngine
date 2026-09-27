---
title: loadPage
description: 加载 HTML 页面为独立页面上下文，支持模板渲染与钩子绑定。
---

# loadPage

::: tip 语法
```ts
function loadPage(name: string, url: string, options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadPage` 加载 HTML 页面为 `type: 'html'` 上下文（`#page-<name>`）。支持 `$.templates` 渲染、图片 `src` 修正、内联 `<script>` 执行，并绑定 `.menu_close` / `.menu_save` / `.menu_load` / `.menu_back_title` / `.save_list_item` 等页面钩子（`bindPageHooks`）。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 页面上下文名。 |
| `url` | `string` | 页面 HTML URL。 |
| `options` | `object` | 可选渲染参数。 |

## 返回值

无返回值 (`void`)。

## 注解

- 页面上下文用于实现自定义系统界面（如自制存档列表、设置页），与主剧本上下文独立共存。
- 关闭时调用 `closePage` 返回上一个页面上下文。

## 示例

```js
loadPage('settings', 'pages/settings.html')
```

## 另请参阅

- [closePage](./closePage)
