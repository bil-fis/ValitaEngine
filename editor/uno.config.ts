import {
  defineConfig,
  presetWind3,
  presetIcons,
  transformerVariantGroup,
  transformerDirectives,
} from 'unocss';

// UnoCSS + Iconify 配置（编辑器工程）。
// - presetWind3：Tailwind v3 风格工具类；关闭 preflight 以免覆盖 antd 自带 reset。
// - presetIcons：图标走 Iconify，已安装 @iconify-json/lucide，离线本地解析，无需 CDN。
//   mode:'mask' 让单色图标继承 currentColor（跟随主题文字色）。
export default defineConfig({
  presets: [
    presetWind3({ preflight: false }),
    presetIcons({
      scale: 1.15,
      mode: 'mask',
      extraProperties: {
        display: 'inline-block',
        'vertical-align': 'middle',
      },
      warn: true,
    }),
  ],
  transformers: [transformerVariantGroup(), transformerDirectives()],
  // 仅扫描前端源码，避免误扫后端 / node_modules 拖慢生成。
  include: ['src/**/*.{ts,tsx}'],
});
