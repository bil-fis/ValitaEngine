/**
 * index.ts — Valita Engine 模块化入口
 * 导入所有模块，把函数与状态挂载到 window，并在 window.onload 初始化。
 */
import { S, cfg, gameState, config, variables, switchesState, pluginList, pluginHandlers,
    characterData, cgList, sndChannels, sndAudios, scriptContexts, fixedButtons, Easing,
    EffectEngine, ResourceConfig, sf, f, tf, callStack, sleepStack } from './state';

import * as _utils from './utils';
import * as _font from './font';
import * as _context from './context';
import * as _dialogue from './dialogue';
import * as _button from './button';
import * as _mask from './mask';
import * as _audio from './audio';
import * as _video from './video';
import * as _background from './background';
import * as _character from './character';
import * as _script from './script';
import * as _dsl from '../dsl/index.ts';
import * as _core from './core';
import * as _theme from './theme';
import { canvasFx } from './canvasEffects'; // 副作用：将 EffectEngine.init/start/stop 委托给真实渲染循环

// 构建期由 vite.config 的 define 注入为 true；dev 期为 false（保留 fetch /themes/ 热改）。
declare const __INLINE_THEMES__: boolean;

// ---- 全局函数挂载 ----
const MODULES = [_utils, _font, _context, _dialogue, _button, _mask, _audio, _video, _background, _character, _script, _dsl, _core];
MODULES.forEach(function (mod) {
    for (const k of Object.keys(mod)) {
        const v = (mod as any)[k];
        if (typeof v === 'function') (window as any)[k] = v;
    }
});

// ---- 全局变量挂载 ----
(window as any).ResourceConfig = ResourceConfig;
Object.defineProperty(window, 'dataPrefix', { get: () => cfg.dataPrefix, set: (v: any) => { cfg.dataPrefix = v; }, configurable: true });
Object.defineProperty(window, 'scenarioPrefix', { get: () => cfg.scenarioPrefix, set: (v: any) => { cfg.scenarioPrefix = v; }, configurable: true });
Object.defineProperty(window, 'designWidth', { get: () => cfg.designWidth, set: (v: any) => { cfg.designWidth = v; }, configurable: true });
Object.defineProperty(window, 'designHeight', { get: () => cfg.designHeight, set: (v: any) => { cfg.designHeight = v; }, configurable: true });
(window as any).gameState = gameState;
Object.defineProperty(window, 'script', { get: () => S.script, set: (v: any) => { S.script = v; }, configurable: true });
Object.defineProperty(window, 'currentInstruction', { get: () => S.currentInstruction, set: (v: any) => { S.currentInstruction = v; }, configurable: true });
Object.defineProperty(window, 'waitingForClick', { get: () => S.waitingForClick, set: (v: any) => { S.waitingForClick = v; }, configurable: true });
(window as any).callStack = callStack;
(window as any).sleepStack = sleepStack;
Object.defineProperty(window, 'titleScenarioFile', { get: () => cfg.titleScenarioFile, set: (v: any) => { cfg.titleScenarioFile = v; }, configurable: true });
(window as any).pluginList = pluginList;
(window as any).pluginHandlers = pluginHandlers;
(window as any).sf = sf;
(window as any).f = f;
(window as any).tf = tf;
(window as any).EffectEngine = EffectEngine;
(window as any).Easing = Easing;
(window as any).variables = variables;
(window as any).switchesState = switchesState;
(window as any).scriptContexts = scriptContexts;
Object.defineProperty(window, 'activeContext', { get: () => S.activeContext, set: (v: any) => { S.activeContext = v; }, configurable: true });
(window as any).fixedButtons = fixedButtons;
Object.defineProperty(window, 'keyboardEnabled', { get: () => S.keyboardEnabled, set: (v: any) => { S.keyboardEnabled = v; }, configurable: true });
(window as any).config = config;
(window as any).cgList = cgList;
// Canvas 特效 API（JS 用户脚本用全局 canvas；Lua 经 themeApi 之外单独暴露 canvas）
(window as any).canvas = canvasFx;

// ---- 公开 API 聚合（供 src/scriptGen.js 的 window.ve.* 帮助函数使用）----
// 之前 scriptGen 的 registerPage/getValue/getSwitch/openSettings/cgDefine 等
// 都委托给 window.ve，但引擎从未初始化它，导致这些帮助函数只会 warn 后空转。
(window as any).ve = {
    registerPage: (_core as any).registerPage,
    openScreen: (_core as any).engineOpenScreen,
    closeScreen: (_core as any).engineCloseScreen,
    setCustomUI: (_core as any).engineSetCustomUI,
    getValue: (_core as any).getValue,
    getSwitch: (_core as any).getSwitch,
    pushValue: (_core as any).enginePushValue,
    setValue: (_core as any).engineSetValue,
    setSwitch: (_core as any).engineSetSwitch,
    openSettings: (_core as any).openSettings,
    regCharacter: (_core as any).regCharacter,
    cgList: (window as any).cgList,
    canvas: canvasFx,
    loadCanvasEffect: (url: string, lang?: string) => canvasFx.loadScript(url, lang),
};
(window as any).sndChannels = sndChannels;
(window as any).sndAudios = sndAudios;
Object.defineProperty(window, 'currentBgm', { get: () => S.currentBgm, set: (v: any) => { S.currentBgm = v; }, configurable: true });
Object.defineProperty(window, 'currentVoice', { get: () => S.currentVoice, set: (v: any) => { S.currentVoice = v; }, configurable: true });

console.log('Valita Engine modules mounted');

// ---- window.onload 初始化 ----
window.onload = async () => {
    console.log('Valita Engine Loaded');
    (_core as any).useDefaultUI();
    await (_core as any).initConfig();   // 读取 engine.config（设计分辨率 / 主题 / 标题）
    (_core as any).createContent();
    // 页面标题由 engine.config.json 的 app.title 决定
    document.title = cfg.title || 'Valita Engine';
    // 留白（letterbox 黑边）颜色由 engine.config.json 的 app.letterbox 决定，注入到 --vt-letterbox
    document.documentElement.style.setProperty('--vt-letterbox', cfg.letterbox || '#000');
    // 构建期：把主题（html/lua/js/css）已内联进 JS，先导入注册，再加载；dev 期跳过，走 fetch 热改。
    if (__INLINE_THEMES__) {
        await import('./themes.inline');
    }
    // 加载主题（dev: fetch /themes/<name>/；prod: 内联注册表）。主题由 app.theme 选择。
    await (_theme as any).loadTheme(cfg.theme || 'default');
    (_core as any).initExtendedFeatures();
    (_core as any).loadLanguage();
    // 插件就绪后再加载 scriptGen 与用户游戏脚本，避免全局函数未定义
    (_core as any).initPlugins().then(() => {
        _utils.loadScript('engine/scriptGen.js', function () {
            _utils.loadModule('userscripts/main.js');
        });
    });
    EffectEngine.init(document.getElementById('effect-canvas'));
    _dialogue.hideDialogBox();
    _button.hideMenuButton();
};
