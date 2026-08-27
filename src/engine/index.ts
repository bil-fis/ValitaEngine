/**
 * Valita Engine — 入口
 * 导入所有模块，暴露全局函数给 window，供 scriptGen 和 userscripts 使用。
 */
import '../styles/main.css';

// 从 engine 源码导入（暂时保留原始 JS 文件结构，后续逐步迁移到 TS 模块）
// 当前阶段：直接复制原始引擎代码，通过 index.ts 统一入口

// 引擎核心函数（由原始 valita.main.js 拆分后的模块提供）
// 这些模块最终会迁移到这里，当前先保持 JS 文件结构
import { loadCSS, loadScript } from './utils';

// 读取引擎配置
async function loadEngineConfig() {
    try {
        const resp = await fetch('engine.config.json');
        if (resp.ok) {
            const cfg = await resp.json();
            (window as any).__engineConfig = cfg;
            // 应用配置
            if (cfg.resource) {
                (window as any).ResourceConfig = cfg.resource;
            }
            if (cfg.app && cfg.app.window) {
                (window as any).designWidth = cfg.app.window.width || 1280;
                (window as any).designHeight = cfg.app.window.height || 720;
            }
            // 加载配置中声明的插件
            if (cfg.plugins && Array.isArray(cfg.plugins)) {
                (window as any).pluginList = cfg.plugins.map((p: string) => ({
                    name: p.replace(/^.*[\\/]/, '').replace(/\.js$/, ''),
                    path: p,
                }));
            }
            return cfg;
        }
    } catch (e) {
        console.warn('loadEngineConfig failed:', e);
    }
    // 默认配置
    (window as any).pluginList = [
        { name: 'ksConverter', path: 'plugins/ksConverter.js' },
        { name: 'tyranoCompat', path: 'plugins/tyranoCompat.js' },
    ];
    return null;
}

// 初始化插件
function initPlugins() {
    const list = (window as any).pluginList || [];
    list.forEach((p: any) => {
        loadScript(p.path, () => {
            console.log('Plugin loaded:', p.name);
        });
    });
}

// =============================================================================
// 导出全局函数
// =============================================================================

// 这些函数在原始引擎中通过 function 声明暴露为全局变量。
// 在模块化后，需要通过 window.xxx = xxx 显式暴露。
// 当前阶段：原始引擎代码中的 function 声明仍会挂到 window（IIFE 格式）。

export { loadCSS, loadScript, loadEngineConfig, initPlugins };