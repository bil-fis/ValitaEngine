# 快速开始

## 安装

```bash
git clone https://github.com/bil-fis/ValitaEngine.git
cd ValitaEngine
npm install
```

## 开发

```bash
npm run dev     # 启动 Vite 开发服务器 http://localhost:3000
```

## 构建

```bash
npm run build   # 构建到 dist/
```

## 项目结构

```
ValitaEngine/
├── src/                    # 源码
│   ├── engine/             # 引擎核心
│   ├── scriptGen.ts        # 脚本生成器
│   ├── plugins/            # 插件（纯 JS）
│   ├── styles/             # CSS
│   └── assets/             # 字体、图标
├── dist/                   # 构建产物
├── userscripts/            # 用户脚本
├── docs/                   # 文档
└── demo/                   # 测试游戏
```

## 配置

编辑 `engine.config.json`：

```json
{
  "app": {
    "name": "My Game",
    "window": { "width": 1280, "height": 720 }
  },
  "plugins": [
    "plugins/ksConverter.js",
    "plugins/tyranoCompat.js"
  ],
  "resource": {
    "bgPrefix": "./data/bgimage/",
    "fgPrefix": "./data/fgimage/"
  }
}
```

## 用户脚本

编辑 `userscripts/main.js`：

```js
(async function() {
    // 设置资源路径
    window.ResourceConfig = { ... };
    window.dataPrefix = './demo/out/data/';

    // 加载 Tyrano 配置
    await loadTyranoConfig();

    // 加载游戏脚本
    var resp = await fetch('demo/out/data/scenario/first.ks');
    var result = KSConverter.toInstructions(await resp.text());
    defineScript('game', result.instructions);

    // 启动
    goScript('game');
})();
```