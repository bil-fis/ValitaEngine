import { viteBundler } from '@vuepress/bundler-vite'
import { defineUserConfig } from 'vuepress'
import { plumeTheme } from 'vuepress-theme-plume'
import fs from 'node:fs'

// rolldown-vite 下 @vitejs/plugin-vue@6 未向 compileScript 注入 fs，
// 也未注册 TypeScript，导致 SFC 里 defineProps<导入类型>() 报
// "No fs option provided ... in non-Node environment"。
// 这里直接提供一个基于 node:fs 的 fs 实现，经 vuePluginOptions.script.fs
// 透传给 compileScript，使其能解析跨文件类型。
const sfcFs = {
  fileExists: (file) => fs.existsSync(file),
  readFile: (file) => fs.readFileSync(file, 'utf-8'),
  realpath: (file) => fs.realpathSync(file),
}

export default defineUserConfig({
  lang: 'zh-CN',
  title: 'Valita Engine',
  description: '轻量级浏览器视觉小说引擎，支持 TyranoScript 兼容与多主题',
  base: '/docs/',
  // 站点图标（引擎 logo，来源：仓库根 logo.jpg）
  head: [
    ['link', { rel: 'icon', href: '/logo.jpg', type: 'image/jpeg' }],
  ],

  theme: plumeTheme({
    // 站点 logo（引擎 logo，来源：仓库根 logo.jpg）
    logo: '/logo.jpg',
    navbar: [
      { text: '首页', link: '/' },
      {
        text: '指南',
        items: [
          { text: '快速开始', link: '/guide/getting-started' },
          { text: '配置文件', link: '/guide/config' },
          { text: '主题系统', link: '/guide/theme' },
          { text: '脚本编写', link: '/guide/script' },
          { text: 'Lua 运行时', link: '/guide/lua' },
          { text: 'Tyrano 兼容', link: '/guide/tyrano' },
          { text: '打包发布', link: '/guide/packaging' },
        ],
      },
      { text: 'API', link: '/api/overview' },
      {
        text: 'GitHub',
        link: 'https://github.com/bil-fis/ValitaEngine',
        target: '_blank',
        rel: 'noopener noreferrer',
      },
    ],
    sidebar: {
      '/guide/': [
        { text: '快速开始', link: '/guide/getting-started' },
        { text: '配置文件', link: '/guide/config' },
        { text: '主题系统', link: '/guide/theme' },
        { text: '脚本系统', link: '/guide/script' },
        { text: 'Lua 运行时', link: '/guide/lua' },
        { text: 'Tyrano 兼容', link: '/guide/tyrano' },
        { text: '打包发布', link: '/guide/packaging' },
      ],
      // plume 侧边栏按目录前缀自动生成（使用 items: 'auto'）；
      // 各模块的子目录（core/、character/ …）会被自动列为分组，
      // 分组内的每个函数页都会出现在侧边栏中。
      '/api/': 'auto',
    },
  }),

  bundler: viteBundler({
    vuePluginOptions: {
      script: { fs: sfcFs },
    },
  }),
})
