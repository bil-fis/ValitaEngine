---
title: loadLanguage
description: 按浏览器语言加载界面语言包，更新控制栏与面板文本。
---

# loadLanguage

::: tip 语法
```ts
function loadLanguage(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadLanguage` 读取 `navigator.language`，加载 `engine/languages/<lang>.js` 文案，更新控制栏、历史、设置等按钮文本。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 语言包为全局对象，键名与界面控件一一对应（如 `save`、`load`、`settings`）。
- 若对应语言文件缺失，回退到默认语言包。

## 示例

```js
loadLanguage()
```
