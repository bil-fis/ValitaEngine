---
title: useDefaultUI
description: 把引擎默认 UI 样式 valita.main.css 作为 <link> 注入文档头。
---

# useDefaultUI

::: tip 语法
```ts
function useDefaultUI(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`useDefaultUI` 将 `src/styles/valita.main.css` 注入到 `<head>`，提供舞台、对话框、控制栏等基础布局与定位样式。主题 CSS 在此基础上覆盖外观（颜色、字体、间距等）。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 该函数应在主题加载完成后、创建内容层之前调用，确保基础样式先于主题样式生效。
- 若你使用自定义主题并自带完整布局，可跳过此函数，但需自行保证舞台容器存在。

## 示例

```js
useDefaultUI()
createContent()
```
