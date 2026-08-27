# API 总览

Valita Engine 提供完整的 API 用于构建视觉小说游戏。

## 全局函数

所有引擎函数通过 `window` 全局暴露，可直接调用。

## 脚本生成器 (scriptGen)

`scriptGen.js` 提供链式 API 用于构建脚本指令：

| 函数 | 说明 |
|------|------|
| `reset()` | 清空脚本缓冲区 |
| `__add(cmd)` | 添加指令 |
| `build()` | 构建并返回脚本数组 |

## 引擎 API (window.ve)

| 分类 | 函数 |
|------|------|
| 脚本上下文 | `defineScript` `goScript` `loadPage` `closePage` |
| 角色 | `showCharacter` `hideCharacter` `moveChar` `shakeChar` |
| 背景 | `loadBackground` `playBgMovie` `stopBgMovie` |
| 音频 | `playBgm` `stopBgm` `playSnd` `playVoice` |
| 视频 | `playVideo` `stopVideo` |
| 对话 | `showSayLine` `showDialogBox` `hideDialogBox` |
| 按钮 | `createButton` `createGlinkButton` |
| 字体 | `setCustomFont` |
| 变量 | `setValue` `getValue` `setSwitch` `getSwitch` |
| 存档 | `saveGame` `loadGame` |

## 插件系统

```js
// 注册自定义指令处理器
registerInstructionHandler('myTag', function(ins) {
    // 处理指令
    currentInstruction++;
    executeNext();
});
```