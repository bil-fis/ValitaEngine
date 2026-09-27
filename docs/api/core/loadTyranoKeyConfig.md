---
title: loadTyranoKeyConfig
description: 加载 Tyrano 按键配置 system/KeyConfig.js。
---

# loadTyranoKeyConfig

::: tip 语法
```ts
function loadTyranoKeyConfig(url?: string): Promise<void>
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadTyranoKeyConfig` 读取 Tyrano 的 `KeyConfig.js`，提取 `__tyrano_key_config` 并调用 `bindTyranoKeys` 绑定到引擎动作。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 配置地址，默认 `data/system/KeyConfig.js`。 |

## 返回值

返回 `Promise<void>`，按键绑定完成后 resolve。

## 注解

- 与 `bindTyranoKeys` 搭配使用，是 Tyrano 兼容层的一部分。

## 示例

```js
await loadTyranoKeyConfig()
```

## 另请参阅

- [bindTyranoKeys](./bindTyranoKeys)
