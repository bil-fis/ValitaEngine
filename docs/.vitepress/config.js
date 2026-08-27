import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'Valita Engine',
  description: 'A lightweight browser-based visual novel engine',
  lang: 'zh-CN',
  base: '/docs/',
  
  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '指南', link: '/guide/getting-started' },
      { text: 'API', link: '/api/overview' },
    ],
    sidebar: {
      '/guide/': [
        { text: '快速开始', link: '/guide/getting-started' },
        { text: '配置文件', link: '/guide/config' },
        { text: '脚本系统', link: '/guide/script' },
        { text: 'Tyrano 兼容', link: '/guide/tyrano' },
      ],
      '/api/': [
        { text: '总览', link: '/api/overview' },
        { text: '引擎核心', link: '/api/core' },
        { text: '角色系统', link: '/api/character' },
        { text: '背景系统', link: '/api/background' },
        { text: '音频系统', link: '/api/audio' },
        { text: '视频系统', link: '/api/video' },
        { text: '对话系统', link: '/api/dialogue' },
        { text: '按钮系统', link: '/api/button' },
        { text: '脚本上下文', link: '/api/context' },
        { text: '字体系统', link: '/api/font' },
        { text: '工具函数', link: '/api/utils' },
        { text: '插件系统', link: '/api/plugin' },
      ],
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/bil-fis/ValitaEngine' }
    ],
  },
})