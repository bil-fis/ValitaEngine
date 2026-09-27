/**
 * state.ts — 引擎共享可变状态
 * =============================================================================
 * 所有跨模块读写的可变状态集中在此。由于 ES 模块的 import 绑定是只读的，
 * 基础类型（number/boolean/string）的可变状态用 S 对象属性包装，
 * 各模块通过 `import { S } from './state'` 读写 `S.xxx`。
 * 对象/数组类型直接导出（引用不变，内容可变）。
 * =============================================================================
 */

// ---- 可变基础类型状态（通过 S.xxx 访问） ------------------------------------
export const S = {
    // 脚本执行
    script: [] as any[],
    currentInstruction: 0,
    waitingForClick: false,
    currentLine: 0,
    currentVoiceUrl: '',

    // 打字机
    isTyping: false,
    typingTimer: null as any,
    fullMessage: '',

    // DOM 元素引用（createContent 后赋值）
    nameTag: null as any,
    messageBox: null as any,
    nextIndicator: null as any,
    effectCanvas: null as any,

    // 音频
    currentBgm: null as any,
    currentVoice: null as any,
    audioUnlocked: false,

    // 跳过
    skipTimer: null as any,

    // 视频
    videoOverlayEl: null as any,

    // 标题
    titleScreen: null as any,

    // 图层
    screenLayerEl: null as any,
    hudLayerEl: null as any,
    worldEl: null as any,
    stageEl: null as any,   // 自适应舞台根容器（固定设计分辨率，等比缩放铺满窗口）

    // 其他
    bgTimer: null as any,
    keyboardEnabled: true,
    activeContext: null as any,
    lensTransform: { x: 0, y: 0, scale: 1 } as any,
    petalParticles: null as any,
    snowParticles: null as any,
    currentHistoryIndex: -1,
};

// ---- 可变对象/数组状态（直接导出，内容可变） --------------------------------
export let pluginList: any[] = [
    { name: 'ksConverter', path: 'plugins/ksConverter.js' },
    { name: 'tyranoCompat', path: 'plugins/tyranoCompat.js' },
];

export const pluginHandlers: Record<string, Function> = {};

export const callStack: any[] = [];
export const sleepStack: any[] = [];
export const scriptContexts: Record<string, any> = {};

export const characterData: Record<string, any> = {};
export const cgList: any[] = [];
export const sndAudios: any[] = [];
export const sndChannels: Record<string, any> = {};
export const pendingAudios: any[] = [];
export const fixedButtons: any[] = [];
export const preloadPromises: any[] = [];

// ---- Tyrano 兼容变量 --------------------------------------------------------
export const sf: Record<string, any> = {};
export const f: Record<string, any> = {};
export const tf: Record<string, any> = {};

// 从 localStorage 恢复永久变量 sf
try {
    const savedSf = localStorage.getItem('valita_sf');
    if (savedSf) {
        const parsed = JSON.parse(savedSf);
        if (parsed && typeof parsed === 'object') Object.assign(sf, parsed);
    }
} catch (e) { }

// ---- 可配置常量（userscripts 可覆盖） ---------------------------------------
export const ResourceConfig: Record<string, string> = {
    bgPrefix: './data/bgimage/',
    fgPrefix: './data/fgimage/',
    bgmPrefix: './data/sound/bgm/',
    voicePrefix: './data/sound/voice/',
    sndPrefix: './data/sound/snd/',
    videoPrefix: './data/video/',
    imagePrefix: './data/image/',
};

export const cfg = {
    designWidth: 1280,
    designHeight: 720,
    dataPrefix: './data/',
    scenarioPrefix: './data/scenario/',
    titleScenarioFile: 'title_screen.ks',
    theme: 'default',          // 当前主题（由 engine.config.json 的 app.theme 决定）
    title: 'Valita Engine',    // 页面标题（由 engine.config.json 的 app.title 决定）
    letterbox: '#000',         // 留白（letterbox 黑边）颜色（由 engine.config.json 的 app.letterbox 决定）
};

// ---- 游戏状态 ---------------------------------------------------------------
export const gameState = {
    history: [] as any[],
    historyIndex: -1,
    isMuted: false,
    skipMode: false,
    isTitle: false,
    awaitingChoice: false,
    bgmVolume: 0.8,
    voiceVolume: 1.0,
    sndVolume: 0.6,
    currentLineIndex: -1,
};

// ---- 引擎配置 ---------------------------------------------------------------
export const config = {
    orientation: 'landscape',
    typeSpeed: 50,
    skipUnread: false,
    globalCharScale: 1.0,
};

// ---- 用户变量 ---------------------------------------------------------------
export const variables: Record<string, any> = {};
export const switchesState: Record<string, any> = {};

// ---- 缓动函数 ---------------------------------------------------------------
export const Easing: Record<string, (t: number) => number> = {
    easeInOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    easeInOutQuad: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    linear: (t) => t,
    easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
    easeInQuad: (t) => t * t,
};

// ---- 背景移动状态 ------------------------------------------------------------
export const engineBgMovableState: any = {
    movable: false,
    dragStartX: 0,
    dragStartY: 0,
    bgStartX: 0,
    bgStartY: 0,
};

// ---- 角色缩放 ----------------------------------------------------------------
export const charScaleMap: Record<string, number> = {};

// ---- 特效引擎状态 -------------------------------------------------------------
export const EffectEngine: any = {
    canvas: null,
    ctx: null,
    active: null,
    animId: null,
    particles: [],
    init(canvas: any) { this.canvas = canvas; this.ctx = canvas ? canvas.getContext('2d') : null; },
    start(name: string, options: any) { /* 由特效模块填充 */ },
    stop() { /* 由特效模块填充 */ },
};