---
title: showEngineImage
description: 在图片层显示图片，支持坐标与可见性。
---

# showEngineImage

::: tip 语法
```ts
function showEngineImage(ins: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`showEngineImage` 显示图片层。`ins` 支持 `url` 与 `option:{ x, y, width, height, layer, visible, folder }`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ins.url` | `string` | 图片 URL。 |
| `ins.option.x` / `y` | `number` | 坐标。 |
| `ins.option.width` / `height` | `number` | 尺寸。 |
| `ins.option.layer` | `string` | 图片层名。 |
| `ins.option.visible` | `boolean` | 初始可见。 |
| `ins.option.folder` | `string` | 资源文件夹前缀。 |

## 返回值

无返回值 (`void`)。

## 注解

- 适合显示 CG 特写、提示图等。
- 用 `freeEngineImage` 清理对应层。

## 示例

```js
showEngineImage({ url: 'cg1.jpg', option: { x: 100, y: 50, width: 800, height: 600, layer: 'image-0' } })
```

## 另请参阅

- [freeEngineImage](./freeEngineImage)
