---
home: true
config:
  - type: hero
    full: true
    hero:
      name: Valita Engine
      text: 轻量级浏览器视觉小说引擎
      tagline: 支持 TyranoScript 兼容，纯 TypeScript 实现，主题可编译进 JS
      actions:
        - theme: brand
          text: 快速开始
          link: /guide/getting-started
        - theme: alt
          text: API 文档
          link: /api/overview
        - theme: alt
          text: GitHub
          link: https://github.com/bil-fis/ValitaEngine
          target: _blank
          rel: noopener noreferrer
  - type: features
    title: 核心特性
    features:
      - title: TyranoScript 兼容
        icon: 📜
        details: 完整解析 .ks 剧本，支持角色、背景、音频、视频与自定义页面指令
      - title: 多主题系统
        icon: 🎨
        details: 组件 html/lua + theme.css 描述 UI，default 与 light 双主题，构建时内联进 JS
      - title: 留白可配置
        icon: 🖼️
        details: 通过 engine.config.json 的 app.letterbox 自定义黑边（留白）颜色
      - title: 多脚本上下文
        icon: 🧭
        details: 独立页面脚本管理，goScript / loadPage 切换，HTML 页面加载
      - title: 插件系统
        icon: 🧩
        details: registerInstructionHandler 注册自定义指令，引擎功能可扩展
      - title: Canvas 特效
        icon: 🎆
        details: 接受 JS / Lua 编写的 canvas 特效，统一绘制 API，内置飘雪/花瓣/故障等，剧本 @effect 指令直接驱动
      - title: 模块化架构
        icon: 🧱
        details: Vite + TypeScript 构建，IIFE 输出，浏览器与 Electron 双运行
---
