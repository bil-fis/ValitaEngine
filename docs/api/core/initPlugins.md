---
title: initPlugins
description: 按 engine.config.json 的 plugins 顺序加载插件脚本。
---

# initPlugins

::: tip 语法
```ts
function initPlugins(): Promise<void>
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`initPlugins` 按 `engine.config.json` 的 `plugins` 顺序，用 `<script>` 标签依次注入插件脚本，全部 `onload` 后 resolve。插件暴露的全局（如 `KSConverter`）此后才可用。

## 参数

此函数不接受参数。

## 返回值

返回 `Promise<void>`，所有插件脚本加载完成后 resolve。

## 注解

- 插件通常在此阶段调用 `registerInstructionHandler` 注册自定义指令。
- 加载是串行的（按数组顺序），前一个插件 `onload` 后才会加载下一个。

## 示例

```js
await initPlugins()
```

## 另请参阅

- [registerInstructionHandler](./registerInstructionHandler)
