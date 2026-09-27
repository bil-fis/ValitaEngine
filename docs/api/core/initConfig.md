---
title: initConfig
description: 读取 engine.config.json，将设计分辨率、主题、标题与留白颜色写入运行时配置对象 cfg。
---

# initConfig

::: tip 语法
```ts
function initConfig(): Promise<void>
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)
- [另请参阅](#另请参阅)

## 摘要

`initConfig` 在 `window.onload` 初始化流程中调用，通过 `fetch('engine.config.json')` 读取并解析 `app` 段（主题、标题、留白颜色、设计分辨率），将其写入运行时配置对象 `cfg`。`plugins` 与 `resource` 段的解析不在此函数中完成。

## 参数

此函数不接受参数。

## 返回值

返回 `Promise<void>`，配置加载并写入 `cfg` 后 resolve。

## 注解

- 解析失败时会以控制台错误形式提示，但初始化流程会继续，避免整站白屏。
- 设计分辨率用于后续 `fitStage` 计算等比缩放比，请在 `engine.config.json` 的 `app.window` 中正确声明。
- `cfg` 是引擎全局可读的运行时配置，其它模块（如 `createContent`、`fitStage`）均依赖它。

## 示例

```js
// 在引擎启动时最早调用
await initConfig()
```

## 另请参阅

- [createContent](./createContent)
- [fitStage](./fitStage)
