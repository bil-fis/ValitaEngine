/**
 * Valita Gal-game Engine
 * Version 0.0.1 alpha
 *
 * A lightweight, browser-based visual novel engine for creating interactive story games.
 * Supports character display, animations, audio playback, background transitions, and visual effects.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * @author 林晚晚ss
 * @license Apache-2.0
 */

// =============================================================================
// GLOBAL VARIABLES
// =============================================================================

// Timers
let skipTimer = null;  // Timer for skip mode auto-advancement

// DOM Elements
let nameTag;        // Character name display element
let messageBox;     // Dialogue message display element
let nextIndicator;  // "Next" indicator element (▼)

// Character Data Storage
// Structure: { characterName: { stateName: imageUrl, ... }, ... }
let characterData = {};
let cgList = [];           // CG 定义列表：[{ id, storage }]

// Audio Instances
let currentBgm = null;    // Background music audio object
let currentVoice = null;  // Voice audio object
let sndAudios = [];       // Array of sound effect audio objects
let sndChannels = {};     // SE 声道缓冲：{ bufId: Audio }

// 浏览器自动播放策略：音频/带声视频需用户首次交互后才能播放。
// 未解锁时 play() 失败的音频暂存于此，首次交互后统一重试。
// Browser autoplay policy: audio needs a user gesture. Failed plays are queued
// here and retried on the first user interaction.
let audioUnlocked = false;
const pendingAudios = [];

/**
 * 解锁音频自动播放：在首次用户交互（点击/触摸/按键）时触发。
 * 解锁后重试所有因自动播放限制而失败的音频。
 * Unlock audio autoplay on first user gesture, then retry queued audios.
 */
function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    pendingAudios.forEach(function (a) {
        if (a && !a._ended) {
            a.play().catch(function () {
            });
        }
    });
    pendingAudios.length = 0;
}

// 首次交互即解锁（一次性，不重复绑定）
// Unlock once on the first gesture (bind only once).
['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (evt) {
    window.addEventListener(evt, unlockAudio, {once: true, passive: true});
});

/**
 * 安全播放：自动播放被拦截时，若尚未解锁则暂存等待解锁后重试。
 * Safe play: if autoplay is blocked, queue the audio for retry after unlock.
 * @param {HTMLAudioElement|HTMLVideoElement} el - 待播放的媒体元素
 * @param {boolean} mutedFallback - 是否允许静音回退（视频用）
 */
function safePlay(el, mutedFallback) {
    const p = el.play();
    if (p && typeof p.catch === 'function') {
        p.catch(function () {
            // 静音回退：视频静音后允许自动播放 / muted fallback for video
            if (mutedFallback && !el.muted) {
                el.muted = true;
                el.play().catch(function () {
                });
                return;
            }
            if (!audioUnlocked) {
                pendingAudios.push(el);
            }
        });
    }
}

// Plugin List
let pluginList = [
    {name: 'ksConverter', path: 'plugins/ksConverter.js'},
    {name: 'tyranoCompat', path: 'plugins/tyranoCompat.js'}
];

// 插件指令处理器注册表：插件可调用 registerInstructionHandler(type, fn) 注册自定义指令。
// Plugin instruction handler registry: plugins call registerInstructionHandler(type, fn).
let pluginHandlers = {};

function registerInstructionHandler(type, handler) {
    if (typeof handler === 'function') {
        pluginHandlers[type] = handler;
    }
}

// Tyrano Compatible Variables
sf = {}
f = {}
tf = {}
// 从 localStorage 恢复永久变量 sf（跨会话持久化）
// Restore permanent variables (sf) from localStorage across sessions.
try {
    const savedSf = localStorage.getItem('valita_sf');
    if (savedSf) {
        const parsed = JSON.parse(savedSf);
        if (parsed && typeof parsed === 'object') sf = parsed;
    }
} catch (e) {
}

// Resource Prefix
var ResourceConfig = {
    bgPrefix: './data/bgimage/',
    fgPrefix: './data/fgimage/',
    bgmPrefix: './data/sound/bgm/',
    voicePrefix: './data/sound/voice/',
    sndPrefix: './data/sound/snd/',
    videoPrefix: './data/video/',
    imagePrefix: './data/image/'
};

/**
 * Resolves a resource URL against a configured prefix.
 * 资源地址解析：若 url 已为绝对地址(http)或相对根地址(./)则原样返回，
 * 否则自动拼接对应资源的 ResourceConfig 前缀。
 * @param {string} url - 原始资源地址
 * @param {string} prefix - 资源前缀（取自 ResourceConfig）
 * @returns {string} 解析后的完整地址
 */
function resolveResourceUrl(url, prefix) {
    if (url && !url.startsWith('http') && !url.startsWith('./')) {
        url = prefix + url;
    }
    return url;
}

// Tyrano 设计分辨率（原游戏 1280x720）。脚本中的绝对坐标（如 glink x/y）
// 需按此比例映射到当前窗口。设计分辨率可在 userscripts 中覆盖。
// Tyrano design resolution (1280x720). Absolute coords in scripts (e.g. glink x/y)
// are scaled to the current window. Overridable in userscripts.
var designWidth = 1280;
var designHeight = 720;

// 数据目录前缀（Config.tjs / KeyConfig.js / others 字体等位于此目录）。
// dataPrefix for the game's data directory (Config.tjs, KeyConfig.js, fonts).
// 可在 userscripts 中覆盖。 Overridable in userscripts.
var dataPrefix = './data/';  // var 使外部可通过 window.dataPrefix 访问

/**
 * 解析 Tyrano Config.tjs 内容（;key=value 格式）为配置对象。
 * Parses Tyrano Config.tjs content (;key=value) into a config object.
 * @param {string} text - Config.tjs 文本内容
 * @returns {Object} 键值映射
 */
function parseTjsConfig(text) {
    const cfg = {};
    if (!text) return cfg;
    const lines = String(text).split(/\r?\n/);
    lines.forEach(function (line) {
        const t = line.trim();
        if (!t || t[0] !== ';') return;
        const body = t.slice(1);
        const eq = body.indexOf('=');
        if (eq < 0) return;
        const key = body.slice(0, eq).trim();
        let val = body.slice(eq + 1).trim();
        // 去掉首尾引号 / strip quotes
        if ((val[0] === '"' && val[val.length - 1] === '"') ||
            (val[0] === "'" && val[val.length - 1] === "'")) {
            val = val.slice(1, -1);
        }
        cfg[key] = val;
    });
    return cfg;
}

/**
 * 注入 @font-face 加载字体。
 * Injects an @font-face rule to load a font.
 * @param {string} family - 字体族名
 * @param {string} url - 字体文件 URL
 */
function loadFont(family, url) {
    if (!family || !url) return;
    try {
        const style = document.createElement('style');
        style.textContent = "@font-face { font-family: '" + family + "'; src: url('" + url + "') format('truetype'); }";
        document.head.appendChild(style);
        // 预加载字体资源 / preload the font resource
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'font';
        link.href = url;
        link.type = 'font/ttf';
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
    } catch (e) {
        console.warn('loadFont failed:', family, e);
    }
}

/**
 * 设置自定义字体并应用到所有现有及未来的文字元素。
 * 生成唯一 class 名，注入 @font-face + !important 样式，用 MutationObserver 自动覆盖新元素。
 * Sets a custom font and applies it to all existing and future text elements.
 * @param {string} family - 字体族名
 * @param {string} url - 字体文件 URL
 * @returns {string} 生成的 class 名
 */
function setCustomFont(family, url) {
    if (!family) return '';
    // 生成唯一 class 名
    var className = 'cfnt_' + Math.random().toString(36).slice(2, 10);

    // 注入 @font-face + !important 样式
    var style = document.createElement('style');
    style.textContent =
        (url ? "@font-face { font-family: '" + family + "'; src: url('" + url + "') format('truetype'); }\n" : '') +
        '.' + className + ' { font-family: "' + family + '" !important; }\n' +
        '.' + className + ' * { font-family: "' + family + '" !important; }';
    document.head.appendChild(style);

    // 给所有现有文字元素加 class
    var textSel = '.message, .name-tag, .static-text, .glink-button, .dialog-box, .title-screen, .title-menu, ' +
        '.settings-panel, .history-panel, .history-entry, .choice-btn, button, input, textarea, ' +
        '.control-bar, .qte-overlay';
    document.querySelectorAll(textSel).forEach(function (el) {
        el.classList.add(className);
    });
    document.body.classList.add(className);

    // MutationObserver：自动给新元素加 class
    var observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
            m.addedNodes.forEach(function (node) {
                if (node.nodeType === 1) {
                    if (node.matches && node.matches(textSel)) node.classList.add(className);
                    if (node.querySelectorAll) node.querySelectorAll(textSel).forEach(function (c) {
                        c.classList.add(className);
                    });
                }
            });
        });
    });
    observer.observe(document.body, {childList: true, subtree: true});

    console.log('setCustomFont:', family, 'class:', className);
    return className;
}

/**
 * 加载并应用 Tyrano Config.tjs（设计分辨率、默认字号、默认字体等）。
 * Loads and applies Tyrano Config.tjs (resolution, font size, default font, etc.).
 * @param {string} url - Config.tjs 的 URL（可选，默认 dataPrefix + 'system/Config.tjs'）
 */
async function loadTyranoConfig(url) {
    const target = url || dataPrefix + 'system/Config.tjs';
    try {
        const resp = await fetch(target);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const cfg = parseTjsConfig(await resp.text());
        // 设计分辨率 / design resolution
        if (cfg.scWidth) designWidth = parseInt(cfg.scWidth, 10) || designWidth;
        if (cfg.scHeight) designHeight = parseInt(cfg.scHeight, 10) || designHeight;
        // 默认字号 / default font size
        if (cfg.defaultFontSize) window.__tyranoDefaultFontSize = parseInt(cfg.defaultFontSize, 10);
        // 默认字体（userFace） / default font
        if (cfg.userFace) {
            window.__tyranoUserFace = cfg.userFace;
            // 尝试从 others 目录加载同名 .ttf
            loadFont(cfg.userFace, dataPrefix + 'others/' + cfg.userFace + '.ttf');
        }
        window.__tyranoConfig = cfg;
        console.log('Tyrano Config loaded:', {scWidth: designWidth, scHeight: designHeight, userFace: cfg.userFace});
        return cfg;
    } catch (e) {
        console.warn('loadTyranoConfig failed:', e);
        return {};
    }
}

/**
 * 加载 Tyrano KeyConfig.js 并绑定键盘/鼠标操作。
 * Loads Tyrano KeyConfig.js and binds key/mouse actions.
 * @param {string} url - KeyConfig.js 的 URL（可选，默认 dataPrefix + 'system/KeyConfig.js'）
 */
async function loadTyranoKeyConfig(url) {
    const target = url || dataPrefix + 'system/KeyConfig.js';
    try {
        const resp = await fetch(target);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        let text = await resp.text();
        // KeyConfig.js 定义全局 __tyrano_key_config；用 Function 求值提取
        // KeyConfig.js defines __tyrano_key_config; evaluate it to extract.
        let cfg = null;
        try {
            const fn = new Function('window', text + '\n;return typeof __tyrano_key_config !== "undefined" ? __tyrano_key_config : null;');
            cfg = fn(window);
        } catch (e2) {
            console.warn('KeyConfig eval failed:', e2);
        }
        window.__tyranoKeyConfig = cfg || null;
        bindTyranoKeys(cfg);
        return cfg;
    } catch (e) {
        console.warn('loadTyranoKeyConfig failed:', e);
        return null;
    }
}

/**
 * 绑定 Tyrano 键盘/鼠标操作到引擎动作。
 * Binds Tyrano key/mouse actions to engine actions.
 * @param {Object} cfg - __tyrano_key_config 对象
 */
function bindTyranoKeys(cfg) {
    if (!cfg) return;
    const keyMap = cfg.key || {};
    document.addEventListener('keydown', function (e) {
        const action = keyMap[String(e.keyCode)];
        if (!action) return;
        if (typeof action === 'function') {
            try {
                action();
            } catch (err) {
            }
            return;
        }
        // 动作映射到引擎 / map action to engine
        switch (action) {
            case 'next':
                if (typeof doNext === 'function') doNext();
                break;
            case 'hidemessage':
                hideMessageWindow();
                break;
            case 'skip':
                // 切换跳过模式 / toggle skip mode
                gameState.skipMode = !gameState.skipMode;
                break;
            case 'menu':
                if (typeof openSettings === 'function') openSettings();
                break;
            default:
                break;
        }
    });
    const mouseMap = cfg.mouse || {};
    document.addEventListener('contextmenu', function (e) {
        const action = mouseMap['right'];
        if (action === 'hidemessage') {
            hideMessageWindow();
        }
        e.preventDefault();
    });
}

/**
 * 隐藏消息窗口（对话框）。对应 Tyrano 的 hidemessage 动作。
 * Hides the message window (dialogue box). Maps Tyrano's hidemessage action.
 */
function hideMessageWindow() {
    const msg = document.querySelector('.message-box, .message, .name-tag');
    if (msg) {
        const parent = msg.closest('.message-window, .message-area, .text-window');
        if (parent) parent.style.display = 'none';
        else msg.style.display = 'none';
    }
}

/**
 * 将 Tyrano 设计分辨率坐标映射到当前窗口坐标。
 * Maps a Tyrano design-resolution coordinate to the current window coordinate.
 * @param {number} v - 设计坐标
 * @param {boolean} horizontal - true 为 X 轴（按宽缩放），false 为 Y 轴（按高缩放）
 */
function scaleCoord(v, horizontal) {
    if (v === undefined || v === null) return 0;
    const n = parseFloat(v);
    if (isNaN(n)) return 0;
    // 使用 .world 容器尺寸（游戏实际区域），而非 window
    var world = document.querySelector('.world');
    const base = horizontal ? (world ? world.clientWidth : window.innerWidth) : (world ? world.clientHeight : window.innerHeight);
    const design = horizontal ? designWidth : designHeight;
    if (!design) return n;
    return n * (base / design);
}

/**
 * Tyrano 颜色转换：0xRRGGBB -> #RRGGBB，其余（颜色名/十六进制）原样返回。
 * Tyrano color conversion: 0xRRGGBB -> #RRGGBB, others passed through.
 */
function convertColor(val) {
    if (typeof val !== 'string') return val;
    if (val.indexOf('0x') !== -1) return val.replace('0x', '#');
    return val;
}

// Game State Management
var gameState = {
    // Array of dialogue history entries
    // Structure: { name: string, text: string, voice: string, instruction: number }
    history: [],

    // Index of currently displayed history entry (-1 = not in history browsing mode)
    historyIndex: -1,

    // Global mute state
    isMuted: false,

    // Skip mode state (auto-advances through dialogue)
    skipMode: false,

    // Title screen visibility (advancing is disabled while title is shown)
    isTitle: false,

    // Choice / branch awaiting state (advancing is disabled until an option is chosen)
    awaitingChoice: false,

    // Volume settings (0.0 - 1.0)
    bgmVolume: 0.8,
    voiceVolume: 1.0,
    sndVolume: 0.6
};

// Current dialogue line tracking
let currentLine = 0;
let currentVoiceUrl = "";  // Voice URL for current dialogue line

// Script Execution
let script = [];           // Array of script instructions
let currentInstruction = 0; // Index of current instruction being executed
let waitingForClick = false; // Flag indicating if engine is waiting for user input

// 跨文件跳转 / 调用 (Cross-file jump / call)
// Tyrano 的多文件结构：jump storage="scene1.ks" target="*start" 需要运行时加载外部脚本。
// 场景目录前缀可在 userscripts 中覆盖（如 './demo/out/data/scenario/'）。
var scenarioPrefix = './data/scenario/';
// 调用栈：每帧保存 { script, index }，支持跨文件 call/return 嵌套。
// Call stack: each frame holds { script, index } to support nested cross-file call/return.
let callStack = [];
// 睡眠栈：sleepgame 暂停主流程并打开子场景（自定义页面），awakegame 恢复。
// Sleep stack: sleepgame suspends the main flow to open a sub-scenario (custom page);
// awakegame restores it. Independent from callStack so the two don't interfere.
let sleepStack = [];
// 标题场景文件名（backtitle / menu 的 title 动作跳转目标），可在 userscripts 覆盖。
// Title scenario file name (jump target for backtitle / menu title action). Overridable.
var titleScenarioFile = 'title_screen.ks';

// ---- 脚本上下文管理 (Script Context Management) ----
// 每个页面/场景拥有独立的脚本上下文，通过 goScript() 切换。
// scriptContexts: { name: { script, index, callStack, sleepStack, type, container, previous, onEnter, onLeave } }
// activeContext: 当前活跃的上下文名
// Each page / scene has its own independent script context, switched via goScript().
let scriptContexts = {};
let activeContext = null;

/**
 * 注册一个脚本上下文（指令数组）。
 * Defines a named script context with an instruction array.
 * @param {string} name - 上下文名称
 * @param {Array} instructions - 指令数组
 */
function defineScript(name, instructions) {
    scriptContexts[name] = {
        script: instructions || [],
        index: 0,
        callStack: [],
        sleepStack: [],
        type: 'script',
        container: null,
        previous: null,
        onEnter: null,
        onLeave: null
    };
    if (!activeContext) {
        activeContext = name;
        script = scriptContexts[name].script;
        currentInstruction = 0;
        callStack = [];
        sleepStack = [];
    }
}

/**
 * 切换到指定脚本上下文（保存当前状态，加载目标状态）。
 * Switches to a named script context (saves current, loads target).
 * @param {string} name - 目标上下文名
 * @param {string} [label] - 可选标签名，跳转到该标签
 */
function goScript(name, label) {
    // 保存当前上下文
    if (activeContext && scriptContexts[activeContext]) {
        const current = scriptContexts[activeContext];
        current.script = script;
        current.index = currentInstruction;
        current.callStack = callStack.slice();
        current.sleepStack = sleepStack.slice();
        if (current.onLeave) current.onLeave();
    }

    const ctx = scriptContexts[name];
    if (!ctx) {
        console.error('goScript: context not found:', name);
        return;
    }

    ctx.previous = activeContext;
    activeContext = name;
    script = ctx.script;
    currentInstruction = label
        ? script.findIndex(i => i.type === 'label' && i.name === label) + 1
        : ctx.index;
    callStack = ctx.callStack.slice();
    sleepStack = ctx.sleepStack.slice();
    waitingForClick = false;

    if (ctx.onEnter) ctx.onEnter();

    if (ctx.type === 'script' && script.length > 0) {
        executeNext();
    }
}

/**
 * 关闭当前页面，回到上一个上下文。
 * Closes the current page and returns to the previous context.
 */
function closePage() {
    const ctx = scriptContexts[activeContext];
    if (ctx && ctx.previous) {
        goScript(ctx.previous);
    }
}

/**
 * 加载 HTML 页面为独立上下文。
 * Loads an HTML page as a separate script context.
 * @param {string} name - 上下文名称
 * @param {string} url - HTML 文件 URL
 * @param {Object} [options] - { data: 模板数据, onLoad: 加载完成回调 }
 */
function loadPage(name, url, options) {
    options = options || {};
    // 创建上下文占位
    scriptContexts[name] = {
        script: [],
        index: 0,
        callStack: [],
        sleepStack: [],
        type: 'html',
        container: null,
        previous: activeContext,
        onEnter: null,
        onLeave: null
    };

    fetch(url).then(r => r.text()).then(html => {
        const ctx = scriptContexts[name];
        const container = document.createElement('div');
        container.id = 'page-' + name;
        container.style.cssText = 'position:fixed;inset:0;z-index:800;display:none;overflow:auto;';
        document.body.appendChild(container);

        // 渲染模板数据（JsRender 模板）
        let rendered = html;
        if (typeof $ !== 'undefined' && $.templates) {
            try {
                const tmpl = $.templates(rendered);
                rendered = tmpl.render(options.data || {});
            } catch (e) { /* 渲染失败则保留原始 HTML */
            }
        }
        container.innerHTML = rendered;

        // 修正 HTML 模板中的相对路径（data/ → demo/out/data/）
        container.querySelectorAll('img[src]').forEach(function (img) {
            var src = img.getAttribute('src');
            if (src && src.indexOf('data/') === 0) {
                img.setAttribute('src', 'demo/out/' + src);
            }
        });

        ctx.container = container;
        ctx.onEnter = function () {
            container.style.display = 'block';
        };
        ctx.onLeave = function () {
            container.style.display = 'none';
        };

        // 执行页面内 <script>
        container.querySelectorAll('script').forEach(function (s) {
            try {
                new Function(s.textContent)();
            } catch (e) {
            }
        });

        // 绑定 Tyrano 通用 CSS 钩子
        bindPageHooks(container, name);

        if (options.onLoad) options.onLoad(container);
        console.log('loadPage: loaded', name, url);
    });

    // 不自动切换，由调用方显式 goScript(name) 切换
}

/**
 * 绑定页面内 Tyrano 通用 CSS 类钩子到引擎动作。
 * Binds Tyrano CSS class hooks in a page container to engine actions.
 */
function bindPageHooks(container, pageName) {
    // 关闭按钮
    container.querySelectorAll('.menu_close').forEach(function (el) {
        el.addEventListener('click', function () {
            closePage();
        });
    });
    // 存档按钮
    container.querySelectorAll('.menu_save').forEach(function (el) {
        el.addEventListener('click', function () {
            if (typeof saveGame === 'function') saveGame();
            closePage();
        });
    });
    // 读档按钮
    container.querySelectorAll('.menu_load').forEach(function (el) {
        el.addEventListener('click', function () {
            if (typeof loadGame === 'function') loadGame();
            closePage();
        });
    });
    // 回标题
    container.querySelectorAll('.menu_back_title').forEach(function (el) {
        el.addEventListener('click', function () {
            if (typeof backToTitle === 'function') backToTitle();
        });
    });
    // 存档槽点击（读档/存档）
    container.querySelectorAll('.save_list_item').forEach(function (el) {
        el.addEventListener('click', function () {
            var num = el.getAttribute('data-num');
            if (pageName === 'load' && typeof loadGame === 'function') loadGame();
            else if (pageName === 'save' && typeof saveGame === 'function') saveGame();
            closePage();
        });
    });
}

// Typewriter Effect State
let isTyping = false;      // Flag indicating if text is being typed
let typingTimer = null;    // Timer for typewriter effect
let fullMessage = "";      // Complete message to be typed

// Title Screen
let titleScreen = null;    // Reference to title screen element

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Window load event handler - initializes the engine
 */
window.onload = () => {
    console.log("Valita Engine Loaded");

    // Initialize UI components
    useDefaultUI();
    createContent();

    // Initialize extended features (window-based rendering, no ratio scaling)
    initExtendedFeatures();

    // Load localization
    loadLanguage();

    // Load Plugins
    initPlugins();

    // Load script generator first, then the user script. The user script calls
    // scriptGen helpers (e.g. reset()) at the very top, so scriptGen.js must be
    // fully executed before the user script runs. Chaining via onload
    // guarantees this ordering regardless of download speed.
    // NOTE: swap the path back to "userscripts/main.js" to run the original demo.
    loadScript("engine/scriptGen.js", function () {
        loadScript("userscripts/main.js");
    });

    // Initialize visual effects engine
    EffectEngine.init(document.getElementById('effect-canvas'));

    // Initial UI state setup
    hideDialogBox();
    hideMenuButton();  // 控制栏默认隐藏，由 showmenubutton 显示
};

/**
 * 初始化插件
 */
function initPlugins() {
    for (const plugin of pluginList) {
        loadScript(plugin.path, () => {
            console.log(`Plugin loaded: ${plugin.name}`);
        });
    }
}

/**
 * Loads the default CSS stylesheet for the engine
 */
function useDefaultUI() {
    loadCSS("engine/css/valita.main.css");
}

/**
 * Dynamically loads a JavaScript file
 * @param {string} url - URL of the script to load
 * @param {function} [onload] - Optional callback fired once the script has loaded
 */
function loadScript(url, onload) {
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = url + "?" + Date.now();
    if (typeof onload === "function") {
        script.onload = onload;
    }
    document.body.appendChild(script);
}

/**
 * 运行时加载并转换外部 .ks 场景文件（跨文件 jump/call 用）。
 * 使用 KSConverter.toInstructions 解析，返回纯指令数组；失败时返回空数组。
 * Loads and converts an external .ks scenario at runtime (for cross-file jump/call).
 * @param {string} file - 场景文件名（相对 scenarioPrefix）
 * @returns {Promise<Array>} 指令数组
 */
async function loadExternalScenario(file) {
    try {
        const resp = await fetch(scenarioPrefix + file);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const text = await resp.text();
        if (typeof KSConverter === 'undefined') {
            console.error('KSConverter not loaded; cannot parse external scenario:', file);
            return [];
        }
        // 若该文件定义了宏（如 system/builder.ks），注册到全局宏表，
        // 供后续场景（title_screen.ks 等）跨文件复用。
        // Register this file's macros globally so later scenarios can reuse them.
        if (typeof KSConverter.registerMacros === 'function') {
            KSConverter.registerMacros(text);
        }
        const result = KSConverter.toInstructions(text);
        return result.instructions || [];
    } catch (e) {
        console.error('loadExternalScenario failed:', file, e);
        return [];
    }
}

/**
 * 加载 Tyrano 插件 init.ks 并注册其宏（如 add_theme_button）。
 * 不执行插件的顶层指令（UI 设置），仅注册宏供后续场景使用。
 * Loads a Tyrano plugin's init.ks and registers its macros (e.g. add_theme_button).
 * Does NOT execute the plugin's top-level instructions (UI setup); only registers macros.
 * @param {string} name - 插件名称（如 theme_kopanda_16）
 * @returns {Promise<void>}
 */
async function loadTyranoPluginMacros(name) {
    if (!name) return;
    const path = (dataPrefix || './data/') + 'others/plugin/' + name + '/init.ks';
    try {
        const resp = await fetch(path);
        if (!resp.ok) {
            console.warn('loadTyranoPluginMacros: not found', name);
            return;
        }
        const text = await resp.text();
        if (typeof KSConverter !== 'undefined' && typeof KSConverter.registerMacros === 'function') {
            KSConverter.registerMacros(text);
            console.log('Tyrano plugin macros registered:', name);
        }
    } catch (e) {
        console.warn('loadTyranoPluginMacros failed:', name, e);
    }
}

/**
 * Dynamically loads a CSS stylesheet
 * @param {string} url - URL of the stylesheet to load
 */
function loadCSS(url) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url + "?" + Date.now();
    link.type = "text/css";
    document.head.appendChild(link);
}

// =============================================================================
// DIALOGUE SYSTEM
// =============================================================================

/**
 * Displays a dialogue line with typewriter effect
 * @param {string} name - Character name to display
 * @param {string} text - Dialogue text to display
 * @param {string} voiceUrl - Optional URL for voice audio
 */
/**
 * Sets the name tag text and toggles its visibility.
 * The name tag is hidden when there is no speaker (empty name).
 * @param {string} name - Speaker name, or '' for narration
 */
function updateNameTag(name) {
    if (name) {
        nameTag.textContent = name;
        nameTag.style.display = '';
    } else {
        nameTag.textContent = '';
        nameTag.style.display = 'none';
    }
}

function showSayLine(name, text, voiceUrl) {
    // Clear any existing typing timer
    if (typingTimer) clearTimeout(typingTimer);

    // Set up dialogue display
    updateNameTag(name);
    // 角色说话弹动
    if (name && window.__charaTalkAnim !== 'none') charaTalkAnim(name);
    fullMessage = text;
    messageBox.textContent = '';
    nextIndicator.style.opacity = '0';
    nextIndicator.textContent = '▼';
    currentVoiceUrl = voiceUrl || '';

    // Play voice audio if available
    if (currentVoiceUrl && !gameState.isMuted) {
        playVoice(currentVoiceUrl);
    }

    // Start typewriter effect
    isTyping = true;
    let index = 0;

    /**
     * Recursive function to type characters one at a time
     */
    function typeNextChar() {
        if (index < fullMessage.length) {
            // Add next character
            messageBox.textContent += fullMessage[index];
            index++;
            // Schedule next character (delay configurable via settings panel)
            typingTimer = setTimeout(typeNextChar, (typeof config !== 'undefined' && config.typeSpeed) ? config.typeSpeed : 50);
        } else {
            // Typing complete
            isTyping = false;
            typingTimer = null;
            finishSayLine();
        }
    }

    typeNextChar();
}

/**
 * Completes a dialogue line (called after typing finishes or user skips)
 * Saves the dialogue to history and prepares for next line
 */
function finishSayLine() {
    // Save current dialogue to history with instruction index
    gameState.history.push({
        name: nameTag.textContent,
        text: messageBox.textContent,
        voice: currentVoiceUrl,
        instruction: currentInstruction - 1,  // Save corresponding instruction index
        scene: captureScene()                 // Snapshot current visual scene (bg + characters)
    });

    // Update history index if not in browsing mode
    if (gameState.historyIndex === -1) {
        gameState.historyIndex = gameState.history.length - 1;
    }
    // Track the index of the line currently shown in live mode
    gameState.currentLineIndex = gameState.history.length - 1;

    // Update next indicator
    nextIndicator.textContent = (currentInstruction < script.length) ? '▼' : 'END';
    nextIndicator.style.opacity = '1';

    // Set waiting state
    waitingForClick = true;
}

/**
 * Resolves a layered asset entry.
 * Accepts: undefined (no layer), a string (fixed URL), or an object map of
 * expression-name -> URL (with an optional "default" fallback).
 * @param {string|Object} layer
 * @param {string} expr - current expression name
 * @returns {string|null}
 */
function resolveLayer(layer, expr) {
    if (!layer) return null;
    if (typeof layer === 'string') return layer;
    if (typeof layer === 'object') {
        if (expr && layer[expr]) return layer[expr];
        if (layer.default) return layer.default;
    }
    return null;
}

/**
 * Captures a lightweight snapshot of the current visual scene
 * (backgrounds + visible characters) so it can be restored when browsing
 * dialogue history with the Prev/Next buttons.
 */
function captureScene() {
    const scene = {backgrounds: [], characters: []};
    ['background', 'background2'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) scene.backgrounds.push({id: id, src: el.src});
    });
    document.querySelectorAll('.character').forEach(function (w) {
        const name = w.dataset.characterName;
        if (!name) return;
        const info = characterData[name];
        const costume = (info && info.layered) ? info.activeCostume : undefined;
        scene.characters.push({
            name: name,
            expression: w.dataset.currentExpression || '',
            position: w.dataset.currentPosition || 'center',
            costume: costume,
            visible: w.style.opacity !== '0'
        });
    });
    return scene;
}

/**
 * Restores a previously captured scene (backgrounds + characters).
 * @param {Object} scene
 */
function applyScene(scene) {
    if (!scene) return;
    scene.backgrounds.forEach(function (b) {
        const el = document.getElementById(b.id);
        if (el) el.src = b.src;
    });
    scene.characters.forEach(function (c) {
        showCharacter(c.name, {
            status: c.expression,
            position: c.position,
            costume: c.costume
        });
        const charId = 'char-' + c.name.replace(/\s+/g, '_');
        const w = document.getElementById(charId);
        if (w) w.style.opacity = c.visible ? '1' : '0';
    });
}

/**
 * Renders an in-game branch/choice overlay and waits for the player to pick.
 * Selecting an option jumps to its target label.
 * @param {Array<{text:string, jump:string}>} options
 */
function renderChoices(options) {
    const existing = document.querySelector('.choice-container');
    if (existing) existing.remove();

    const container = document.createElement('div');
    container.className = 'choice-container';

    (options || []).forEach(function (opt) {
        const btn = document.createElement('button');
        btn.className = 'choice-option';
        btn.textContent = opt.text;
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            container.remove();
            gameState.awaitingChoice = false;
            if (typeof opt.function === 'function') {
                // 运行时回调（如打开设置 / 修改变量等）
                opt.function();
                currentInstruction++;
                executeNext();
                return;
            }
            const targetIndex = script.findIndex(function (item) {
                return item.type === 'label' && item.name === opt.jump;
            });
            if (targetIndex !== -1) {
                currentInstruction = targetIndex + 1;
            } else {
                console.error('Choice target label not found:', opt.jump);
                currentInstruction++;
            }
            executeNext();
        });
        container.appendChild(btn);
    });

    document.body.appendChild(container);
}

// =============================================================================
// CONTENT CREATION
// =============================================================================

/**
 * Creates the main game UI structure
 * This function builds the DOM tree for:
 * - Background layers
 * - Character container
 * - Effect canvas
 * - Dialogue box
 * - Control bar
 */
function createContent() {
    // Main content container
    const content = document.createElement("div");
    content.classList.add("content-div");
    document.body.appendChild(content);

    // World wrapper holds backgrounds + characters + effect canvas. It fills the
    // content area so the scene always renders at the window size and adapts
    // automatically on resize. Camera/lens effects are applied to this wrapper.
    const world = document.createElement("div");
    world.className = "world";
    content.appendChild(world);

    // Background layers (double buffering for smooth transitions)
    const background1 = document.createElement("img");
    background1.id = "background";
    background1.classList.add("background", "active");
    world.appendChild(background1);

    const background2 = document.createElement("img");
    background2.id = "background2";
    background2.classList.add("background");
    world.appendChild(background2);

    // Character container
    const charactersDiv = document.createElement("div");
    charactersDiv.classList.add("characters");
    world.appendChild(charactersDiv);

    // Visual effects canvas
    const effectCanvas = document.createElement("canvas");
    effectCanvas.id = "effect-canvas";
    effectCanvas.classList.add("effect-layer");
    world.appendChild(effectCanvas);

    // Dialogue box
    const dialog = document.createElement("div");
    dialog.classList.add("dialog-box");

    const nameElement = document.createElement("div");
    nameElement.classList.add("name-tag");

    const messageElement = document.createElement("div");
    messageElement.classList.add("message");

    const nextElement = document.createElement("div");
    nextElement.classList.add("next-indicator");
    nextElement.innerHTML = "▼";

    dialog.appendChild(nameElement);
    dialog.appendChild(messageElement);
    dialog.appendChild(nextElement);

    // Control bar with buttons
    const controlBar = document.createElement("div");
    controlBar.classList.add("control-bar");

    const buttons = [
        {id: 'prev', text: 'Previous'},
        {id: 'next', text: 'Next'},
        {id: 'skip', text: 'Skip'},
        {id: 'revoice', text: 'Replay'},
        {id: 'mute', text: 'Mute'},
        {id: 'history', text: 'History'},
        {id: 'settings', text: 'Settings'},
        {id: 'save', text: 'Save'},
        {id: 'load', text: 'Load'},
        {id: 'quit', text: 'Quit'}
    ];

    buttons.forEach(btn => {
        const button = document.createElement("button");
        button.id = 'btn-' + btn.id;
        button.classList.add('control-btn');
        button.setAttribute('data-id', btn.id);

        // Button icon
        const img = document.createElement('img');
        img.src = 'engine/img/controls/' + btn.id + '.png';
        img.alt = btn.text;
        button.appendChild(img);

        // Button text label
        const textSpan = document.createElement('span');
        textSpan.classList.add('btn-text');
        textSpan.textContent = btn.text;
        button.appendChild(textSpan);

        // Button click handler
        button.addEventListener('click', function (e) {
            e.stopPropagation();
            handleControlButton(btn.id);
        });

        controlBar.appendChild(button);
    });

    // Dialog wrapper for layout
    const dialogWrapper = document.createElement("div");
    dialogWrapper.classList.add("dialog-wrapper");
    dialogWrapper.appendChild(dialog);
    content.appendChild(dialogWrapper);
    content.appendChild(controlBar);

    // Store references to DOM elements
    nameTag = document.querySelector('.name-tag');
    messageBox = document.querySelector('.message');
    nextIndicator = document.querySelector('.next-indicator');

    // Click anywhere on screen advances dialogue, except interactive UI:
    // control bar, title screen, history panel, and choice options.
    document.addEventListener('click', function (e) {
        // 任何弹出/覆盖层打开时，点击不推进剧情
        if (isAnyOverlayOpen()) return;
        // A click while skipping cancels skip mode (does not advance)
        if (gameState.skipMode) {
            gameState.skipMode = false;
            if (skipTimer) {
                clearTimeout(skipTimer);
                skipTimer = null;
            }
            return;
        }
        if (gameState.isTitle) return;
        if (gameState.awaitingChoice) return;
        if (e.target.closest('.control-bar')) return;
        if (e.target.closest('.title-screen')) return;
        if (e.target.closest('#history-panel')) return;
        if (e.target.closest('.choice-container')) return;
        // 有菜单按钮时，空白点击不推进（按钮自带处理）
        if (waitingForClick) {
            var hasBtn = document.querySelector('.glink-button, #ui-layer img, #fix-layer img');
            if (hasBtn && hasBtn.offsetParent !== null) return;
        }
        doNext();
    });

    // Ctrl 键按住快进对话，松开停止
    let ctrlSkipActive = false;
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Control' && !e.repeat && !ctrlSkipActive) {
            ctrlSkipActive = true;
            if (!gameState.skipMode) toggleSkipMode();
        }
    });
    document.addEventListener('keyup', function (e) {
        if (e.key === 'Control' && ctrlSkipActive) {
            ctrlSkipActive = false;
            if (gameState.skipMode) toggleSkipMode();
        }
    });
    window.addEventListener('blur', function () {
        if (ctrlSkipActive) {
            ctrlSkipActive = false;
            if (gameState.skipMode) toggleSkipMode();
        }
    });

    // Handle window resize. The scene is rendered directly at the window size
    // (no ratio scaling), so we just keep the effect canvas matched to the window
    // and re-apply any camera / background transforms for consistency.
    window.addEventListener('resize', () => {
        effectCanvas.width = content.clientWidth;
        effectCanvas.height = content.clientHeight;
        if (typeof applyCamera === 'function') applyCamera();
        if (typeof applyBgTransform === 'function') applyBgTransform();
    });

    // Initial canvas size
    effectCanvas.width = content.clientWidth;
    effectCanvas.height = content.clientHeight;
}

// =============================================================================
// SCRIPT EXECUTION
// =============================================================================

/**
 * Executes the next instruction in the script
 * This function is called automatically after each instruction completes
 */
function executeNext() {
    // Don't auto-advance if waiting for user click (after say instruction)
    if (waitingForClick) return;

    if (currentInstruction < script.length) {
        // Execute next instruction
        const ins = script[currentInstruction];
        executeInstruction(ins);
    } else {
        // 脚本结束：若有调用栈（call 加载的子脚本），自动返回调用点。
        // Script finished: if there's a call stack, auto-return to the caller.
        if (callStack.length) {
            const frame = callStack.pop();
            script = frame.script;
            currentInstruction = frame.index;
            executeNext();
            return;
        }
        // Script has finished
        console.log('Script execution complete');
        nextIndicator.textContent = 'END';
        nextIndicator.style.opacity = '1';
    }
}

/**
 * Executes a single script instruction
 * @param {Object} ins - Instruction object with type and parameters
 */
// =============================================================================
// INTERACTION HELPERS (button / qte / input / cg)  —— 新增
// =============================================================================

/**
 * 静态文字显示（对应 mtext / ptext）。创建到 #text-layer 容器。
 * @param {string} text - 文本内容
 * @param {Object} option - { x, y, size, color, bold, edge, shadow, time, wait, in_effect, out_effect, layer }
 * @returns {HTMLElement|Promise} 返回创建的元素；若 wait 为真则返回动画完成的 Promise
 */
function showStaticText(text, option) {
    option = option || {};
    let layer = document.getElementById('text-layer');
    if (!layer) {
        layer = document.createElement('div');
        layer.id = 'text-layer';
        layer.style.cssText = 'position:absolute;inset:0;z-index:200;pointer-events:none;';
        const world = document.querySelector('.world') || document.body;
        world.appendChild(layer);
    }
    const el = document.createElement('div');
    el.className = 'static-text';
    if (option.name) el.setAttribute('data-name', option.name);
    el.textContent = text;
    el.style.cssText =
        'position:absolute;' +
        'left:' + (option.x !== undefined ? option.x : '50%') + ';' +
        'top:' + (option.y !== undefined ? option.y : '50%') + ';' +
        'transform:translate(-50%,-50%);' +
        'font-size:' + (option.size || 24) + 'px;' +
        'color:' + (option.color || '#fff') + ';' +
        'font-weight:' + (option.bold ? 'bold' : 'normal') + ';' +
        'text-shadow:' + (option.shadow ? option.shadow : '0 1px 3px rgba(0,0,0,0.8)') + ';' +
        'white-space:pre-line;text-align:center;';
    if (option.edge) {
        el.style.webkitTextStroke = '1px ' + option.edge;
        el.style.textStroke = '1px ' + option.edge;
    }
    layer.appendChild(el);

    // 渐入
    const time = option.time || 500;
    const inEffect = option.in_effect || 'fadeIn';
    el.style.opacity = '0';
    const animName = (inEffect === 'fadeInUp') ? 'fadeInUp'
        : (inEffect === 'slideUp') ? 'slideInUp'
            : 'fadeIn';
    el.classList.add('text-fx', 'bg-transition', animName === 'fadeIn' ? 'fade-in' : (animName === 'fadeInUp' ? 'fade-in-up' : 'slide-up'));
    el.style.animationDuration = time + 'ms';
    // 用 requestAnimationFrame 触发动画
    void el.offsetWidth;

    if (option.wait) {
        return new Promise((resolve) => {
            el.addEventListener('animationend', () => resolve(el), {once: true});
        });
    }
    return el;
}

/**
 * 静态文字容器清空（可用于场景切换时移除 ptext）
 */
function clearStaticText() {
    const layer = document.getElementById('text-layer');
    if (layer) layer.innerHTML = '';
}

// ---- 菜单按钮显示/隐藏、键盘控制、固定按钮清理 (v3.0) ----
let keyboardEnabled = true;
let fixedButtons = [];

function hideMenuButton() {
    var bar = document.querySelector('.control-bar');
    if (bar) bar.style.display = 'none';
}

function showMenuButton() {
    var bar = document.querySelector('.control-bar');
    if (bar) bar.style.display = '';
}

function stopKeyconfig() {
    keyboardEnabled = false;
}

function startKeyconfig() {
    keyboardEnabled = true;
}

/**
 * 清除所有由 button 指令（fix=true）创建的固定按钮。
 */
function clearFix() {
    fixedButtons.forEach(btn => {
        if (btn.parentNode) btn.parentNode.removeChild(btn);
    });
    fixedButtons = [];
}

/**
 * 隐藏所有角色（对应 chara_hide_all），支持 time/wait。
 * @param {number} time - 淡出时长(ms)
 * @param {boolean} wait - 是否阻塞直到完成
 * @returns {Promise|void}
 */
function hideAllCharacters(time, wait) {
    const chars = document.querySelectorAll('.character');
    const promises = [];
    chars.forEach(char => {
        char.style.transition = 'opacity ' + (time || 500) + 'ms ease';
        char.style.opacity = '0';
        if (wait) {
            promises.push(new Promise(resolve => {
                const done = () => {
                    resolve();
                    char.removeEventListener('transitionend', done);
                };
                char.addEventListener('transitionend', done, {once: true});
                setTimeout(resolve, (time || 500) + 200);
            }));
        }
    });
    if (wait) return Promise.all(promises);
    return Promise.resolve();
}

/**
 * 解析条件表达式（对应 if 指令 cond）：支持 ==, !=, &&, ||, 数值/字符串比较。
 * 变量前缀 f. 表示 gameState.flags，sf. 表示存档标志。
 * @param {string} cond - 条件字符串，例如 "f.affinity >= 5"
 * @returns {boolean}
 */
/**
 * 在 sf/f/tf 作用域下求值一个 Tyrano 表达式，并返回结果。
 * 用于 &expr 动态参数（如 storage=&tf.storage、target="& 'page_'+tf.page"）。
 * Evaluates a Tyrano expression in the sf/f/tf scopes and returns its result.
 * @param {string} expr - 表达式（已去掉前导 &）
 */
function evalExpr(expr) {
    if (typeof expr !== 'string') return expr;
    try {
        const fn = new Function('sf', 'f', 'tf', 'return (' + expr + ');');
        return fn(window.sf, window.f, window.tf);
    } catch (e) {
        console.warn('evalExpr error:', expr, e);
        return undefined;
    }
}

/**
 * 递归解析指令对象中的 { __dyn: expr } 动态引用为实际值。
 * Resolves { __dyn: expr } dynamic references inside an instruction object.
 */
function resolveDynamic(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (obj.__dyn !== undefined) return evalExpr(obj.__dyn);
    for (const k of Object.keys(obj)) {
        obj[k] = resolveDynamic(obj[k]);
    }
    return obj;
}

function evalCondition(cond) {
    if (!cond) return false;
    const resolveVar = (token) => {
        token = token.trim();
        if (/^['"].*['"]$/.test(token)) return token.slice(1, -1);      // 字符串字面量
        if (/^-?\d+(\.\d+)?$/.test(token)) return parseFloat(token);    // 数字
        if (token === 'true') return true;
        if (token === 'false') return false;
        if (token.startsWith('sf.')) return window.sf ? window.sf[token.slice(3)] : undefined;
        if (token.startsWith('tf.')) return window.tf ? window.tf[token.slice(3)] : undefined;
        if (token.startsWith('f.')) return window.f ? window.f[token.slice(2)] : undefined;
        return getValue(token);
    };

    // 先按 && 和 || 拆分（简单两级，不处理括号嵌套）
    const orParts = cond.split('||');
    return orParts.some(orExpr => {
        const andParts = orExpr.split('&&');
        return andParts.every(andExpr => {
            const m = andExpr.match(/^\s*(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+?)\s*$/);
            if (!m) {
                // 无比较符，按真值判断
                return !!resolveVar(andExpr);
            }
            const left = resolveVar(m[1]);
            const right = resolveVar(m[3]);
            const op = m[2];
            switch (op) {
                case '==':
                    return left == right;
                case '!=':
                    return left != right;
                case '>=':
                    return left >= right;
                case '<=':
                    return left <= right;
                case '>':
                    return left > right;
                case '<':
                    return left < right;
            }
            return false;
        });
    });
}

/**
 * 跳转到指定 label（供 button / qte 点击回调使用）
 * @param {string} label - 目标 label 名
 */
function jumpToLabel(label) {
    if (!label) return;
    const targetIndex = script.findIndex(item => item.type === 'label' && item.name === label);
    if (targetIndex !== -1) {
        currentInstruction = targetIndex + 1;
        waitingForClick = false;
        executeNext();
    } else {
        console.error('Label not found:', label);
    }
}

/**
 * 跳转到（可选跨文件的）标签。供 button/glink 点击回调使用。
 * 有 file 时加载外部场景并跳转；无 file 时同文件跳转。
 * Jumps to a label (optionally cross-file). Used by button/glink click callbacks.
 * @param {string} file - 场景文件名（相对 scenarioPrefix），空串为同文件
 * @param {string} label - 标签名（可空，空则从开头执行）
 */
function jumpToScenarioLabel(file, label) {
    label = cleanLabelName(label);
    if (!file) {
        jumpToLabel(label);
        return;
    }
    loadExternalScenario(file).then(newInstrs => {
        script = newInstrs;
        // 跨文件跳转时停止当前 BGM
        if (typeof stopBgm === 'function') stopBgm({fadeout: true, time: 500});
        const ti = label ? script.findIndex(item => item.type === 'label' && item.name === label) : 0;
        currentInstruction = ti !== -1 ? ti + 1 : 0;
        waitingForClick = false;
        executeNext();
    }).catch(() => {
        console.error('jumpToScenarioLabel failed:', file, label);
    });
}

/**
 * 睡眠（sleepgame）：暂停主流程，打开子场景（自定义页面）。
 * 当前 {script, index} 压入 sleepStack，然后加载子场景并跳转。
 * Suspends the main flow and opens a sub-scenario (custom page).
 * @param {Object} opt - { file, label }
 */
function engineSleepGame(opt) {
    opt = opt || {};
    if (!opt.file) {
        console.warn('sleepgame: missing file');
        return;
    }
    sleepStack.push({script: script, index: currentInstruction});
    jumpToScenarioLabel(opt.file, opt.label || '');
}

/**
 * 唤醒（awakegame）：关闭子场景，恢复主流程。
 * Resumes the main flow after a sleepgame sub-scenario.
 */
function engineAwakeGame() {
    if (sleepStack.length) {
        const frame = sleepStack.pop();
        script = frame.script;
        currentInstruction = frame.index;
        executeNext();
    } else {
        console.warn('awakegame: sleep stack empty');
        currentInstruction++;
        executeNext();
    }
}

/**
 * 跳转回标题场景（backtitle / menu 的 title 动作）。
 * Jumps back to the title scenario.
 */
function backToTitle() {
    jumpToScenarioLabel(titleScenarioFile, '');
}

/**
 * 切换全屏（menu 的 fullscreen 动作）。
 * Toggles fullscreen.
 */
function toggleFullscreen() {
    if (document.fullscreenElement) {
        document.exitFullscreen && document.exitFullscreen();
    } else {
        document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    }
}

/**
 * 自定义图片按钮（对应 Tyrano button 指令）。
 * 支持 folder / fix / hint / enterimg / activeimg / clickimg / visible。
 * Custom image button (Tyrano button tag).
 * @param {Object} ins - { options: {...} }
 */
function createButton(ins) {
    const o = ins.options || {};
    const btn = document.createElement('img');
    const baseUrl = resolveFolderUrl(o.graphic, o.folder);
    const enterUrl = o.enterimg ? resolveFolderUrl(o.enterimg, o.folder) : '';
    const activeUrl = o.activeimg ? resolveFolderUrl(o.activeimg, o.folder) : '';
    const clickUrl = o.clickimg ? resolveFolderUrl(o.clickimg, o.folder) : '';

    btn.src = baseUrl;
    btn.style.position = 'absolute';
    btn.style.left = scaleCoord(o.x, true) + 'px';
    btn.style.top = scaleCoord(o.y, false) + 'px';
    if (o.width) btn.style.width = scaleCoord(o.width, true) + 'px';
    if (o.height) btn.style.height = scaleCoord(o.height, false) + 'px';
    btn.style.cursor = 'pointer';
    btn.style.zIndex = '400';

    // hover 切换 / hover swap
    if (enterUrl) {
        btn.addEventListener('mouseenter', () => {
            btn.src = enterUrl;
        });
        btn.addEventListener('mouseleave', () => {
            btn.src = baseUrl;
        });
    }
    // 按下 / 点击切换 / press & click swap
    if (activeUrl) {
        btn.addEventListener('mousedown', () => {
            btn.src = activeUrl;
        });
        btn.addEventListener('mouseup', () => {
            btn.src = enterUrl || baseUrl;
        });
    }
    if (o.hint) {
        btn.title = o.hint;
        btn.alt = o.hint;
    }

    // 固定按钮：clearfix 时一并移除 / fixed button: removed on clearfix
    if (o.fix === true || o.fix === 'true') {
        btn.dataset.fix = 'true';
        btn.classList.add('fix-layer');
        fixedButtons.push(btn);
    }
    // 可见性 / visibility
    if (o.visible === false || o.visible === 'false') btn.style.display = 'none';

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (clickUrl) {
            btn.src = clickUrl;
        }
        handleButtonAction(o);
    });
    appendToLayer(btn, o.fix === true || o.fix === 'true' ? 'fix' : 'ui');
    return btn;
}

/**
 * 处理按钮点击动作：优先 role（内置功能），否则跳转（跨文件/同文件）。
 * Handles a button click: role (built-in) first, otherwise jump (cross/same file).
 * @param {Object} o - button options
 */
function handleButtonAction(o) {
    o = o || {};
    // role 内置动作（Tyrano button role 语义）
    if (o.role) {
        switch (o.role) {
            case 'sleepgame':
                engineSleepGame({file: o.storage, label: o.target});
                return;
            case 'save':
                saveGame();
                return;
            case 'load':
                loadGame();
                return;
            case 'title':
                backToTitle();
                return;
            case 'menu':
                if (typeof openSettings === 'function') openSettings();
                return;
            case 'backlog':
                if (typeof showHistory === 'function') showHistory();
                return;
            case 'fullscreen':
                toggleFullscreen();
                return;
            case 'skip':
                gameState.skipMode = true;
                return;
            case 'auto':
                gameState.skipMode = false;
                return;
            case 'window':
                hideMessageWindow();
                return;
            case 'quicksave':
                saveGame();
                return;
            case 'quickload':
                loadGame();
                return;
            default:
                // 未知 role 走默认跳转
                break;
        }
    }
    // 跳转：storage 存在则跨文件 jump，否则同文件 jump。
    if (o.storage) {
        jumpToScenarioLabel(o.storage, o.target || '');
    } else if (o.target) {
        jumpToLabel(cleanLabelName(o.target));
    }
}

/**
 * 图片 + 文字按钮（对应 Tyrano glink 指令）。
 * 背景图 graphic + 叠加文字 text；hover 切换 enterimg；绝对定位 x/y。
 * Image + text button (Tyrano glink tag).
 * @param {Object} ins - { options: {...} }
 */
function createGlinkButton(ins) {
    const o = ins.options || {};
    const btn = document.createElement('div');
    btn.className = 'glink-button';
    const baseUrl = o.graphic ? resolveFolderUrl(o.graphic, 'image') : '';
    const enterUrl = o.enterimg ? resolveFolderUrl(o.enterimg, 'image') : '';

    btn.style.position = 'absolute';
    // Tyrano x="auto" 自动居中
    if (o.x === 'auto') {
        btn.style.left = '50%';
        btn.style.transform = 'translateX(-50%)';
    } else {
        btn.style.left = scaleCoord(o.x, true) + 'px';
    }
    btn.style.top = scaleCoord(o.y, false) + 'px';
    btn.style.cursor = 'pointer';
    btn.style.zIndex = '400';

    // 背景图 / background image
    if (baseUrl) {
        btn.style.backgroundImage = 'url(' + baseUrl + ')';
        btn.style.backgroundRepeat = 'no-repeat';
        btn.style.backgroundPosition = 'center center';
        btn.style.backgroundSize = '100% 100%';
    }
    // 尺寸 / size
    if (o.width) btn.style.width = scaleCoord(o.width, true) + 'px';
    if (o.height) btn.style.height = scaleCoord(o.height, false) + 'px';
    // 文字样式 / text style
    btn.textContent = o.text || '';
    if (o.size !== undefined) btn.style.fontSize = scaleCoord(o.size, false) + 'px';
    if (o.font_color) btn.style.color = convertColor(o.font_color);
    if (o.bold === true || o.bold === 'true') btn.style.fontWeight = 'bold';

    // hover 切换背景 / hover swap background
    if (enterUrl) {
        btn.addEventListener('mouseenter', () => {
            btn.style.backgroundImage = 'url(' + enterUrl + ')';
        });
        btn.addEventListener('mouseleave', () => {
            btn.style.backgroundImage = 'url(' + baseUrl + ')';
        });
    }
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        // Tyrano glink 点击默认 cm 清屏（清除同层按钮）
        // Tyrano glink click clears the layer by default (cm).
        clearUiButtons();
        // 复用统一的按钮动作分发（支持跨文件 jump 与 role）
        handleButtonAction(o);
    });
    appendToLayer(btn, 'ui');
    return btn;
}

/**
 * 将按钮元素附加到指定层（fix 固定层或 ui 层）。
 * Appends a button element to the fixed layer or UI layer.
 */
function appendToLayer(el, layerName) {
    // 层容器 pointer-events:none 以便穿透，按钮自身恢复可点击
    // Layer container is pointer-events:none (transparent); buttons opt back in.
    el.style.pointerEvents = 'auto';
    if (layerName === 'fix') {
        const fixLayer = getOrCreateLayer('fix-layer');
        fixLayer.appendChild(el);
        return;
    }
    const uiLayer = getOrCreateLayer('ui-layer');
    uiLayer.appendChild(el);
}

/**
 * 获取或创建指定 id 的覆盖层容器（position absolute inset 0）。
 * Gets or creates an overlay layer container by id.
 */
function getOrCreateLayer(id) {
    let layer = document.getElementById(id);
    if (!layer) {
        layer = document.createElement('div');
        layer.id = id;
        layer.style.cssText = 'position:absolute;inset:0;z-index:600;pointer-events:none;';
        const parent = document.querySelector('.content-div') || document.body;
        parent.appendChild(layer);
    }
    return layer;
}

/**
 * 获取或创建 Tyrano image 图层容器（layer 0/1/2 独立）。
 * Gets or creates a Tyrano image layer container (layers 0/1/2 are independent).
 */
function getOrCreateImageLayer(layer) {
    const id = 'image-layer-' + (layer !== undefined ? layer : '0');
    let el = document.getElementById(id);
    if (!el) {
        el = document.createElement('div');
        el.id = id;
        el.style.cssText = 'position:absolute;inset:0;z-index:100;pointer-events:none;';
        const parent = document.querySelector('.content-div') || document.body;
        parent.appendChild(el);
    }
    return el;
}

/**
 * 显示图片（对应 Tyrano image 标签），支持 folder/layer/x/y/width/height。
 * 同一 layer 的图片互相覆盖（后显示的替换先前）。
 * Shows an image (Tyrano image tag). Same-layer images replace the previous.
 * @param {Object} ins - { url, option: {folder,layer,x,y,width,height,visible} }
 */
function showEngineImage(ins) {
    const o = ins.option || {};
    const url = resolveFolderUrl(ins.url, o.folder || 'image');
    const layer = getOrCreateImageLayer(o.layer || '0');
    const img = document.createElement('img');
    img.src = url;
    img.style.position = 'absolute';
    img.style.left = (o.x !== undefined ? scaleCoord(o.x, true) : 0) + 'px';
    img.style.top = (o.y !== undefined ? scaleCoord(o.y, false) : 0) + 'px';
    if (o.width) img.style.width = scaleCoord(o.width, true) + 'px';
    if (o.height) img.style.height = scaleCoord(o.height, false) + 'px';
    img.style.pointerEvents = 'none';
    layer.innerHTML = '';
    layer.appendChild(img);
    if (o.visible === false || o.visible === 'false') img.style.display = 'none';
    return img;
}

/**
 * 释放图片层（对应 Tyrano freeimage 标签）。
 * Frees an image layer (Tyrano freeimage tag).
 * @param {Object} ins - { layer, page }
 */
function freeEngineImage(ins) {
    ins = ins || {};
    const el = document.getElementById('image-layer-' + (ins.layer !== undefined ? ins.layer : '0'));
    if (el) el.innerHTML = '';
}

/**
 * 解析 folder 参数对应的资源 URL（Tyrano button/glink 的 folder 语义）。
 * Resolves a resource URL using Tyrano's folder semantics.
 * @param {string} file - 文件名
 * @param {string} folder - 目录名（image/fgimage/bgimage/sound/video）
 */
function resolveFolderUrl(file, folder) {
    if (!file) return '';
    if (/^https?:/.test(file)) return file;
    folder = folder || 'image';
    const map = {
        image: ResourceConfig.imagePrefix,
        fgimage: ResourceConfig.fgPrefix,
        bgimage: ResourceConfig.bgPrefix,
        sound: ResourceConfig.sndPrefix,
        video: ResourceConfig.videoPrefix
    };
    const prefix = map[folder] || ((ResourceConfig.dataPrefix || './data/') + folder + '/');
    return resolveResourceUrl(file, prefix);
}

/**
 * 清理标签名（去 * 前缀），供按钮点击跳转使用。
 * Cleans a label name (strips leading *).
 */
function cleanLabelName(label) {
    if (!label) return '';
    return String(label).replace(/^\*/, '');
}

/**
 * 清除 UI 层所有非固定按钮（对应 Tyrano glink 点击后的 cm 清屏）。
 * Clears all non-fixed buttons on the UI layer (Tyrano glink click -> cm).
 */
function clearUiButtons() {
    const uiLayer = document.getElementById('ui-layer');
    if (uiLayer) uiLayer.innerHTML = '';
    const fixLayer = document.getElementById('fix-layer');
    if (fixLayer) fixLayer.innerHTML = '';
}

/**
 * QTE 快速反应（对应 qte_tap）
 */
function startQTE(ins) {
    const o = ins.options || {};
    const overlay = document.createElement('div');
    overlay.className = 'qte-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,0.01);';

    const target = document.createElement('div');
    target.className = 'qte-target';
    target.textContent = o.text || 'TAP!';
    target.style.cssText = 'position:absolute;padding:20px 40px;background:#e74c3c;color:#fff;border-radius:12px;font-size:24px;cursor:pointer;user-select:none;';
    if (o.random_position) {
        target.style.left = (10 + Math.random() * 60) + '%';
        target.style.top = (10 + Math.random() * 60) + '%';
    } else {
        target.style.left = (o.x !== undefined ? o.x : '40') + '%';
        target.style.top = (o.y !== undefined ? o.y : '40') + '%';
    }

    let done = false;
    const finish = (success) => {
        if (done) return;
        done = true;
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (success && o.tap_target) jumpToLabel(o.tap_target);
        else if (!success && o.timeout_target) jumpToLabel(o.timeout_target);
    };
    target.addEventListener('click', () => finish(true));
    overlay.appendChild(target);
    document.body.appendChild(overlay);

    if (o.time) {
        setTimeout(() => finish(false), o.time);
    }
}

/**
 * 输入框（对应 edit 指令）
 */
function showInputModal(ins) {
    const o = ins.options || {};
    const overlay = document.createElement('div');
    overlay.className = 'input-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.4);';

    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;padding:24px;border-radius:12px;min-width:300px;text-align:center;';
    const label = document.createElement('div');
    label.textContent = o.text || '请输入：';
    label.style.cssText = 'margin-bottom:12px;font-size:18px;';
    const input = document.createElement('input');
    input.type = 'text';
    input.style.cssText = 'width:100%;padding:8px;font-size:16px;box-sizing:border-box;';
    const ok = document.createElement('button');
    ok.textContent = o.ok_text || '确定';
    ok.style.cssText = 'margin-top:12px;padding:8px 24px;cursor:pointer;';

    const submit = () => {
        tf.input_result = input.value;
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (o.target) jumpToLabel(o.target);
    };
    ok.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submit();
    });

    box.appendChild(label);
    box.appendChild(input);
    box.appendChild(ok);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    input.focus();
}

/**
 * CG 解锁（对应 tb_cg）
 */
function unlockCG(id) {
    if (!id) return;
    gameState.cgUnlocked = gameState.cgUnlocked || {};
    gameState.cgUnlocked[id] = true;
    try {
        if (typeof saveSystem !== 'undefined' && saveSystem.saveFlag) saveSystem.saveFlag('cg_unlocked', gameState.cgUnlocked);
    } catch (e) {
    }
}

/**
 * 打开 CG 画廊（对应 openCG）
 * 遍历 cgList（由 scriptGen 注册），已解锁显示缩略图，点击放大
 */
function openCGGallery() {
    const list = (typeof cgList !== 'undefined') ? cgList : [];
    const overlay = document.createElement('div');
    overlay.className = 'cg-gallery';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,0.9);overflow:auto;padding:24px;';

    const title = document.createElement('div');
    title.textContent = 'CG 鉴赏';
    title.style.cssText = 'color:#fff;font-size:24px;text-align:center;margin-bottom:16px;';

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;';

    const unlocked = gameState.cgUnlocked || {};
    list.forEach(cg => {
        const cell = document.createElement('div');
        cell.style.cssText = 'cursor:pointer;';
        const img = document.createElement('img');
        if (unlocked[cg.id]) {
            img.src = cg.storage;
            img.style.cssText = 'width:100%;border-radius:8px;';
        } else {
            img.src = cg.storage;
            img.style.cssText = 'width:100%;border-radius:8px;filter:grayscale(1) brightness(0.3);';
        }
        cell.appendChild(img);
        if (unlocked[cg.id]) {
            cell.addEventListener('click', () => {
                // cg.storage 可能是数组（多图轮播）或单图
                const images = Array.isArray(cg.storage) ? cg.storage : [cg.storage];
                startCGSlideshow(images);
            });
        }
        grid.appendChild(cell);
    });

    const close = document.createElement('div');
    close.textContent = '关闭';
    close.style.cssText = 'color:#fff;font-size:18px;text-align:center;margin-top:20px;cursor:pointer;';
    close.addEventListener('click', () => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    });

    overlay.appendChild(title);
    overlay.appendChild(grid);
    overlay.appendChild(close);
    document.body.appendChild(overlay);
}

/**
 * CG 多图轮播（幻灯片模式）。点击图片切换到下一张，全部显示完自动关闭。
 * @param {string[]} images - CG 图片地址数组
 */
function startCGSlideshow(images) {
    if (!images || !images.length) return;
    const overlay = document.createElement('div');
    overlay.className = 'cg-slideshow';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,0.95);display:flex;align-items:center;justify-content:center;cursor:pointer;';

    const img = document.createElement('img');
    img.style.cssText = 'max-width:90%;max-height:90%;user-select:none;';
    overlay.appendChild(img);

    const hint = document.createElement('div');
    hint.style.cssText = 'position:absolute;bottom:24px;left:0;width:100%;text-align:center;color:#fff;font-size:14px;opacity:0.7;';
    overlay.appendChild(hint);

    let index = 0;

    function showNext() {
        if (index >= images.length) {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            return;
        }
        img.src = images[index];
        hint.textContent = (index + 1) + ' / ' + images.length + '（点击切换）';
        index++;
    }

    overlay.addEventListener('click', showNext);
    document.body.appendChild(overlay);
    showNext();
}

function executeInstruction(ins) {
    // 执行前解析 &expr 动态引用（{ __dyn }），保证各 case 拿到实际值。
    // Resolve &expr dynamic refs ({ __dyn }) before dispatch.
    ins = resolveDynamic(ins);
    console.log('Executing instruction:', ins);

    // 插件注册的自定义指令处理器优先于内置 switch。
    // Plugin-registered custom instruction handlers take priority.
    if (pluginHandlers[ins.type]) {
        pluginHandlers[ins.type](ins);
        return;
    }

    switch (ins.type) {
        case 'say':
            // Display dialogue line
            showSayLine(ins.name, ins.text, ins.voice);
            waitingForClick = true;
            currentInstruction++;
            break;

        case 'waitClick':
            // 等待用户点击后推进（对应 Tyrano [s] 停止等待）
            // Block until user click (Tyrano [s] stop-wait).
            waitingForClick = true;
            currentInstruction++;
            break;

        case 'mtext': {
            // 静态文字（瞬时，可 wait 阻塞）
            const r = showStaticText(ins.text, ins.option || {});
            if (ins.option && ins.option.wait && r && typeof r.then === 'function') {
                r.then(() => {
                    currentInstruction++;
                    executeNext();
                });
            } else {
                currentInstruction++;
                executeNext();
            }
            break;
        }

        case 'ptext': {
            // 持久静态文字（不阻塞，不自动清除）
            showStaticText(ins.text, ins.option || {});
            currentInstruction++;
            executeNext();
            break;
        }

        case 'clearText':
            // 清空所有静态文字 + UI 按钮
            clearStaticText();
            clearUiButtons();
            currentInstruction++;
            executeNext();
            break;

        case 'bg':
            // Load background image (layer 1) with optional transition
            loadBackground(ins.url, ins.option && ins.option.method, ins.option && ins.option.time);
            currentInstruction++;
            executeNext();
            break;

        case 'bgNext':
            // Load background image to next layer (for transitions)
            loadNextBackground(ins.url);
            currentInstruction++;
            executeNext();
            break;

        case 'bgSwitch':
            // Switch between background layers
            switchBackgroundImage();
            currentInstruction++;
            executeNext();
            break;

        case 'setCharacter':
            // Register character with available states
            setCharacter(ins.name, ins.options);
            currentInstruction++;
            executeNext();
            break;

        case 'setCostume':
            // Switch active costume of a layered character
            setCharacterCostume(ins.name, ins.costume);
            currentInstruction++;
            executeNext();
            break;

        case 'choice':
            // Branch / choice point. Presents options and waits for player input.
            // Skip mode stops here (we only auto-skip up to the next decision).
            gameState.awaitingChoice = true;
            gameState.skipMode = false;
            waitingForClick = false;
            renderChoices(ins.options);
            currentInstruction++;
            break;

        case 'charFace':
            // Change character expression
            showCharacter(ins.name, {status: ins.face, position: ins.position});
            currentInstruction++;
            executeNext();
            break;

        case 'showCharacter': {
            // Show character at specified position (支持 wait 阻塞)
            const p = showCharacter(ins.name, ins.option || {});
            if (ins.option && ins.option.wait === true && p && typeof p.then === 'function') {
                p.then(() => {
                    currentInstruction++;
                    executeNext();
                });
            } else {
                currentInstruction++;
                executeNext();
            }
            break;
        }

        case 'hideCharacter':
            // Hide character
            hideCharacter(ins.name);
            currentInstruction++;
            executeNext();
            break;

        case 'anim':
            // Play character animation
            animateCharacter(ins.name, ins.anim, {
                duration: ins.options?.duration,
                onComplete: function () {
                    currentInstruction++;
                    executeNext();
                }
            });
            break;

        case 'bgm':
            // Play background music (支持 fadein/time/volume/loop)
            playBgm(ins.url, ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'stopBgm':
            // Stop background music (支持 fadeout/time)
            stopBgm(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'voice':
            // Play voice audio
            playVoice(ins.url);
            currentInstruction++;
            executeNext();
            break;

        case 'stopVoice':
            // Stop voice audio
            stopVoice();
            currentInstruction++;
            executeNext();
            break;

        case 'snd':
            // Play sound effect (支持 buf/volume/loop/fadein)
            playSnd(ins.url, ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'stopSnd':
            // Stop all sound effects
            stopSnd();
            currentInstruction++;
            executeNext();
            break;

        case 'stopSeCmd':
            // 停止指定声道或全部（对应 stopse buf=...，支持 fadeout/time）
            stopSe(ins.buf, ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'call': {
            // 调用外部脚本标签（保存返回点，支持跨文件与嵌套）
            // Call an external/same-file script label (keeps return point, cross-file + nested).
            const targetLabel = ins.label;
            if (ins.file) {
                // 跨文件调用：加载外部场景并跳转
                // Cross-file call: load the external scenario then jump.
                loadExternalScenario(ins.file).then(newInstrs => {
                    callStack.push({script: script, index: currentInstruction + 1});
                    script = newInstrs;
                    currentInstruction = script.findIndex(item => item.type === 'label' && item.name === targetLabel);
                    if (currentInstruction === -1) {
                        if (targetLabel) console.warn('call: label not found in external file:', ins.file, targetLabel);
                        currentInstruction = 0;
                    } else {
                        currentInstruction++;
                    }
                    executeNext();
                });
            } else {
                callStack.push({script: script, index: currentInstruction + 1});
                jumpToLabel(targetLabel);
            }
            break;
        }

        case 'return': {
            // 从 call 返回调用点（恢复脚本与指令指针，支持跨文件嵌套）
            // Return from call (restore script + instruction pointer, cross-file nested).
            if (callStack.length) {
                const frame = callStack.pop();
                script = frame.script;
                currentInstruction = frame.index;
            } else if (sleepStack.length) {
                // 子场景（sleepgame 页面）脚本末尾：等价 awakegame 恢复主流程。
                // Sub-scenario (sleepgame page) ended: resume the main flow.
                const frame = sleepStack.pop();
                script = frame.script;
                currentInstruction = frame.index;
            } else {
                console.warn('return: call stack empty');
                currentInstruction++;
            }
            executeNext();
            break;
        }

        case 'sleepgame':
            // 暂停主流程并打开子场景（自定义页面）
            engineSleepGame({file: ins.file, label: ins.label});
            break;

        case 'awakegame':
            // 关闭子场景，恢复主流程
            engineAwakeGame();
            break;

        case 'preload':
            // 资源预加载（首屏 / 后台）
            preload(ins.first || [], ins.rest || []);
            currentInstruction++;
            executeNext();
            break;

        case 'showload':
            loadGame();
            currentInstruction++;
            executeNext();
            break;

        case 'showsave':
            saveGame();
            currentInstruction++;
            executeNext();
            break;

        case 'showmenu':
            if (typeof openSettings === 'function') openSettings();
            currentInstruction++;
            executeNext();
            break;

        case 'showhistory':
            if (typeof showHistory === 'function') showHistory();
            currentInstruction++;
            executeNext();
            break;

        case 'backtitle':
            backToTitle();
            break;

        case 'effect':
            // Start visual effect
            EffectEngine.start(ins.effect, ins.options);
            currentInstruction++;
            executeNext();
            break;

        case 'stopEffect':
            // Stop visual effect
            EffectEngine.stop();
            currentInstruction++;
            executeNext();
            break;

        case 'wait':
            // Wait for specified duration
            setTimeout(function () {
                currentInstruction++;
                executeNext();
            }, ins.duration);
            break;

        case 'title':
            // Show title screen
            showTitle(ins.option);
            currentInstruction++;
            executeNext();
            break;

        case 'label':
            // Label marker for jump targets (no action needed)
            currentInstruction++;
            executeNext();
            break;

        case 'jump':
            // 跳转到指定标签；ins.file 存在时为跨文件跳转（加载外部场景并替换脚本）
            // Jump to a label; cross-file jump when ins.file is present (load external scenario).
            if (ins.file) {
                // 跨文件跳转前显示遮罩，加载完成后淡出
                if (typeof showMask === 'function') showMask('#000000', 0);
                loadExternalScenario(ins.file).then(newInstrs => {
                    script = newInstrs;
                    if (typeof stopBgm === 'function') stopBgm();
                    if (typeof hideMask === 'function') hideMask(800);
                    const label = cleanLabelName(ins.label);
                    const ti = script.findIndex(item => item.type === 'label' && item.name === label);
                    if (ti !== -1) {
                        currentInstruction = ti + 1;
                    } else {
                        if (label) console.error('Label not found in external file:', ins.file, label);
                        currentInstruction = 0;
                    }
                    executeNext();
                });
            } else {
                const label = cleanLabelName(ins.label);
                const targetIndex = script.findIndex(item => item.type === 'label' && item.name === label);
                if (targetIndex !== -1) {
                    currentInstruction = targetIndex + 1;
                } else {
                    console.error('Label not found:', label);
                    currentInstruction++;
                }
                executeNext();
            }
            break;

        case 'setValue':
            engineSetValue(ins.key, ins.value);
            currentInstruction++;
            executeNext();
            break;

        case 'setSwitch':
            engineSetSwitch(ins.key, ins.value);
            currentInstruction++;
            executeNext();
            break;

        case 'pushValue':
            enginePushValue(ins.key, ins.value);
            currentInstruction++;
            executeNext();
            break;

        case 'moveChar': {
            const p = engineMoveChar(ins.name, ins.option || {});
            if (ins.option && ins.option.wait === true && p && typeof p.then === 'function') {
                p.then(() => {
                    currentInstruction++;
                    executeNext();
                });
            } else {
                currentInstruction++;
                executeNext();
            }
            break;
        }

        case 'setCharScale':
            engineSetCharScale(ins.name, ins.scale);
            currentInstruction++;
            executeNext();
            break;

        case 'setGlobalCharScale':
            engineSetGlobalCharScale(ins.scale);
            currentInstruction++;
            executeNext();
            break;

        case 'resetChar':
            engineResetChar(ins.name);
            currentInstruction++;
            executeNext();
            break;

        case 'moveBg':
            engineMoveBg(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'bgMovable':
            engineBgMovable(ins.enabled);
            currentInstruction++;
            executeNext();
            break;

        case 'lensMoveBg':
            engineMoveBg(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'cameraMove':
            engineCameraMove(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'lens':
            if (ins.option && ins.option.reset) {
                lensReset();
            } else {
                engineCameraMove(ins.option || {});
            }
            currentInstruction++;
            executeNext();
            break;

        case 'video':
            // 视频阻塞播放：结束后（或点击跳过）才继续脚本
            // Blocking video: continue only after it ends (or is skipped).
            playVideo(ins.option || {}, function () {
                currentInstruction++;
                executeNext();
            });
            break;

        case 'stopVideo':
            engineStopVideo();
            currentInstruction++;
            executeNext();
            break;

        case 'setCustomUI':
            engineSetCustomUI(ins.html, ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'image':
            showEngineImage(ins);
            currentInstruction++;
            executeNext();
            break;

        case 'freeimage':
            freeEngineImage({layer: ins.layer, page: ins.page});
            currentInstruction++;
            executeNext();
            break;

        case 'freeelement':
            // 移除所有 data-name 匹配的静态文字元素（对应 Tyrano free name="xxx"）
            document.querySelectorAll('[data-name="' + (ins.name || '') + '"]').forEach(el => el.remove());
            currentInstruction++;
            executeNext();
            break;

        case 'openScreen':
            engineOpenScreen(ins.name);
            currentInstruction++;
            executeNext();
            break;

        case 'closeScreen':
            engineCloseScreen();
            currentInstruction++;
            executeNext();
            break;

        case 'regCharacter':
            // Characters are registered at script build time via window.ve.regCharacter,
            // so there is nothing to do during playback.
            currentInstruction++;
            executeNext();
            break;

        case 'registerPage':
            registerPage(ins.name, ins.builder);
            currentInstruction++;
            executeNext();
            break;

        // ---- Control flow: if / eval (新增) ----
        case 'if': {
            let condResult = false;
            try {
                condResult = evalCondition(ins.cond);
            } catch (e) {
                console.error('if condition error:', ins.cond, e);
            }
            if (condResult && ins.then) {
                if (ins.then.jump) {
                    const ti = script.findIndex(item => item.type === 'label' && item.name === ins.then.jump);
                    if (ti !== -1) currentInstruction = ti + 1;
                    else currentInstruction++;
                } else if (ins.then.exec) {
                    // 顺序执行下一条
                    currentInstruction++;
                } else {
                    currentInstruction++;
                }
            } else if (!condResult && ins.else) {
                if (ins.else.jump) {
                    const ei = script.findIndex(item => item.type === 'label' && item.name === ins.else.jump);
                    if (ei !== -1) currentInstruction = ei + 1;
                    else currentInstruction++;
                } else {
                    currentInstruction++;
                }
            } else {
                currentInstruction++;
            }
            executeNext();
            break;
        }

        case 'eval':
            try {
                // 使用 Function 构造器，传入 sf / f / tf 作为参数（Tyrano 变量作用域）
                // Function constructor with sf / f / tf in scope (Tyrano variable scopes).
                const fn = new Function('sf', 'f', 'tf', ins.code);
                fn(window.sf, window.f, window.tf);
            } catch (e) {
                console.error('eval error:', e);
            }
            currentInstruction++;
            executeNext();
            break;

        // ---- Mask / quake / shake / bgmovie (新增) ----
        case 'mask':
            engineShowMask(ins.color, ins.option);
            currentInstruction++;
            executeNext();
            break;

        case 'maskOff':
            engineHideMask(ins.option);
            currentInstruction++;
            executeNext();
            break;

        case 'quake':
            quakeScreen(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'shakeChar':
            engineShakeChar(ins.name, ins.option);
            currentInstruction++;
            executeNext();
            break;

        case 'bgmovie':
            playBgMovie(ins.url, ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'bgmovieOff':
            stopBgMovie(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        // ---- Interaction: button / qte / input / cg (新增) ----
        case 'button':
            createButton(ins);
            currentInstruction++;
            executeNext();
            break;

        case 'glink':
            // 图片 + 文字按钮（Tyrano glink），累积显示，点击跳转
            // Image + text button (Tyrano glink), accumulates, jumps on click.
            createGlinkButton(ins);
            currentInstruction++;
            executeNext();
            break;

        case 'qte':
            startQTE(ins);
            currentInstruction++;
            executeNext();
            break;

        case 'input':
            showInputModal(ins);
            currentInstruction++;
            executeNext();
            break;

        case 'unlockCG':
            unlockCG(ins.id);
            currentInstruction++;
            executeNext();
            break;

        case 'openCG':
            openCGGallery();
            currentInstruction++;
            executeNext();
            break;

        case 'plugin':
            // 异步加载 Tyrano 插件 init.ks 并注册宏（如 add_theme_button）
            // Asynchronously loads a Tyrano plugin init.ks and registers its macros.
            loadTyranoPluginMacros(ins.name).then(() => {
                currentInstruction++;
                executeNext();
            });
            break;

        case 'loadcss':
            loadCSS(ins.url);
            currentInstruction++;
            executeNext();
            break;

        case 'loadjs':
            loadScript(ins.url);
            currentInstruction++;
            executeNext();
            break;

        // ---- v3.0: 菜单/键盘/固定按钮/批量隐藏 ----
        case 'hidemenubutton':
            hideMenuButton();
            currentInstruction++;
            executeNext();
            break;

        case 'showmenubutton':
            showMenuButton();
            currentInstruction++;
            executeNext();
            break;

        case 'hidemessage':
            hideDialogBox();
            currentInstruction++;
            executeNext();
            break;

        case 'showmessage':
            showDialogBox();
            currentInstruction++;
            executeNext();
            break;

        case 'stopkeyconfig':
            stopKeyconfig();
            currentInstruction++;
            executeNext();
            break;

        case 'startkeyconfig':
            startKeyconfig();
            currentInstruction++;
            executeNext();
            break;

        case 'clearfix':
            clearFix();
            currentInstruction++;
            executeNext();
            break;

        case 'hideAllCharacters': {
            const p = hideAllCharacters(ins.time, ins.wait);
            if (ins.wait && p && typeof p.then === 'function') {
                p.then(() => {
                    currentInstruction++;
                    executeNext();
                });
            } else {
                currentInstruction++;
                executeNext();
            }
            break;
        }

        default:
            console.warn('Unknown instruction type:', ins.type);
            currentInstruction++;
            executeNext();
    }
}

// =============================================================================
// USER INPUT HANDLING
// =============================================================================

/**
 * 检测是否有任意覆盖层/弹出界面处于打开状态。
 * 当这些界面打开时，点击不应推进剧情（doNext）。
 * @returns {boolean}
 */
function isAnyOverlayOpen() {
    const visible = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const s = getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
        if (el.style.display === 'none') return false;
        if (el.offsetParent === null && s.position !== 'fixed') return false;
        // 对于 fixed 覆盖层，offsetParent 可能为 null，故额外判断
        if (s.position === 'fixed' && (s.display === 'none' || s.opacity === '0')) return false;
        return true;
    };
    if (document.querySelector('.settings-panel') && visible('.settings-panel')) return true;
    if (document.querySelector('#video-overlay') && visible('#video-overlay')) return true;
    // 背景视频不应阻止点击（仅阻止全屏覆盖视频）
    if (document.querySelector('video:not(#bg-video)') && visible('video:not(#bg-video)')) return true;
    // 自定义 HUD（hud-layer）：仅在显式 block=true 时阻断对话，否则允许继续下一句
    // Custom HUD (hud-layer): only blocks dialogue when block=true is set, otherwise advancing is allowed
    {
        const hud = document.getElementById('hud-layer');
        if (hud && hud.style.display !== 'none' && hud.dataset.blocking === 'true') return true;
    }
    if (document.getElementById('history-panel') && document.getElementById('history-panel').style.display !== 'none') return true;
    if (document.querySelector('.title-screen') && visible('.title-screen')) return true;
    if (document.getElementById('mask-overlay') && parseFloat(getComputedStyle(document.getElementById('mask-overlay')).opacity) > 0) return true;
    if (document.querySelector('.qte-overlay')) return true;
    if (document.querySelector('.input-overlay')) return true;
    if (document.querySelector('.cg-gallery')) return true;
    if (document.querySelector('.custom-screen') && document.getElementById('screen-layer') && document.getElementById('screen-layer').style.display !== 'none' && document.getElementById('screen-layer').dataset.blocking === 'true') return true;
    return false;
}

/**
 * Handles user click to advance dialogue
 * This function manages both normal progression and history navigation
 */
function doNext() {
    // 快进模式不检查覆盖层
    if (!gameState.skipMode && isAnyOverlayOpen()) return;
    if (gameState.awaitingChoice) return;

    if (isTyping) {
        // If typing in progress, show full text immediately
        if (typingTimer) clearTimeout(typingTimer);
        messageBox.textContent = fullMessage;
        isTyping = false;
        finishSayLine();
    } else if (waitingForClick) {
        // If waiting for click, check if in history browsing mode

        if (gameState.historyIndex !== -1 && gameState.historyIndex < gameState.history.length - 1) {
            // In history browsing mode - advance to next history entry
            gameState.historyIndex++;
            const nextHistory = gameState.history[gameState.historyIndex];

            updateNameTag(nextHistory.name);
            messageBox.textContent = nextHistory.text;
            fullMessage = nextHistory.text;
            currentVoiceUrl = nextHistory.voice || '';

            stopVoice();
            if (currentVoiceUrl && !gameState.isMuted) {
                playVoice(currentVoiceUrl);
            }

            // Restore the visual scene (backgrounds + characters) captured at this line
            applyScene(nextHistory.scene);

            isTyping = false;
            if (typingTimer) {
                clearTimeout(typingTimer);
                typingTimer = null;
            }

            waitingForClick = true;
            nextIndicator.textContent = '▼';
            nextIndicator.style.opacity = '1';
            return;
        }

        // Exit history browsing mode and continue script
        if (gameState.historyIndex !== -1) {
            gameState.historyIndex = -1;
            // Set instruction index to continue from where we left off
            if (gameState.history.length > 0) {
                currentInstruction = gameState.history[gameState.history.length - 1].instruction + 1;
            }
        }

        waitingForClick = false;
        executeNext();
    } else {
        // Not in waiting state - may be resuming after history navigation
        if (gameState.history.length > 0 && currentInstruction < script.length) {
            const nextIns = script[currentInstruction];
            if (nextIns) {
                executeInstruction(nextIns);
            }
        } else if (currentInstruction >= script.length) {
            console.log('Script has ended');
        } else {
            console.warn('doNext called but not in valid state');
        }
    }
}

/**
 * Handles control bar button clicks
 * @param {string} action - Action identifier for the button
 */
function handleControlButton(action) {
    // Any manual control interaction cancels skip mode
    if (gameState.skipMode && action !== 'skip') {
        gameState.skipMode = false;
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }
    switch (action) {
        case 'prev':
            showPrevLine();
            break;
        case 'next':
            doNext();
            break;
        case 'skip':
            toggleSkipMode();
            break;
        case 'revoice':
            replayVoice();
            break;
        case 'mute':
            toggleMute();
            break;
        case 'history':
            showHistory();
            break;
        case 'settings':
            openSettings();
            break;
        case 'save':
            saveGame();
            break;
        case 'load':
            loadGame();
            break;
        case 'quit':
            quitGame();
            break;
        default:
            console.warn('Unknown action:', action);
    }
}

/**
 * Displays previous dialogue line (history navigation)
 */
function showPrevLine() {
    // Exit skip mode on manual interaction
    if (gameState.skipMode) {
        gameState.skipMode = false;
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }

    // Cannot go back if no history
    if (gameState.history.length < 1) return;

    // Enter history browsing mode if not already.
    // Anchor to the CURRENT line (not the absolute last) so that, when the
    // player is on the first dialogue, pressing Prev does NOT wrap to the last.
    if (gameState.historyIndex === -1) {
        gameState.historyIndex = gameState.currentLineIndex;
    }

    // Go back to previous history entry
    if (gameState.historyIndex > 0) {
        gameState.historyIndex--;
        const prev = gameState.history[gameState.historyIndex];

        updateNameTag(prev.name);
        messageBox.textContent = prev.text;
        fullMessage = prev.text;
        currentVoiceUrl = prev.voice || '';

        stopVoice();
        if (currentVoiceUrl && !gameState.isMuted) {
            playVoice(currentVoiceUrl);
        }

        // Restore the visual scene (backgrounds + characters) captured at this line
        applyScene(prev.scene);

        isTyping = false;
        if (typingTimer) {
            clearTimeout(typingTimer);
            typingTimer = null;
        }

        waitingForClick = true;
        nextIndicator.textContent = '▼';
        nextIndicator.style.opacity = '1';
    } else {
        // At first history entry - clear dialog
        updateNameTag('');
        if (messageBox) messageBox.textContent = '';
        fullMessage = '';
        currentVoiceUrl = '';
        stopVoice();
        isTyping = false;
        if (typingTimer) {
            clearTimeout(typingTimer);
            typingTimer = null;
        }
        waitingForClick = false;
        gameState.historyIndex = -1;
        nextIndicator.style.opacity = '0';
    }
}

/**
 * Toggles skip mode (auto-advances through dialogue)
 */
function toggleSkipMode() {
    gameState.skipMode = !gameState.skipMode;
    console.log('Skip mode:', gameState.skipMode);

    if (gameState.skipMode) {
        // Complete current line if typing
        if (isTyping) {
            if (typingTimer) clearTimeout(typingTimer);
            messageBox.textContent = fullMessage;
            isTyping = false;
            finishSayLine();
        }
        // Start auto-skipping
        skipNext();
    } else {
        // Cancel skip mode
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }
}

/**
 * Recursively advances dialogue in skip mode.
 * Continues forward until it reaches a branch/choice point (which stops skip
 * and presents the options) or the script ends.
 */
function skipNext() {
    if (!gameState.skipMode) return;

    if (currentInstruction < script.length) {
        doNext();
    }

    // Stops when skip was cancelled (e.g. a choice was reached) or script ended
    if (gameState.skipMode && currentInstruction < script.length) {
        skipTimer = setTimeout(skipNext, 100);
    } else {
        gameState.skipMode = false;
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }
}

/**
 * Replays the current voice audio
 */
function replayVoice() {
    if (currentVoiceUrl && !gameState.isMuted) {
        playVoice(currentVoiceUrl);
    }
}

/**
 * Toggles global mute state
 */
function toggleMute() {
    gameState.isMuted = !gameState.isMuted;
    [currentBgm, currentVoice, ...sndAudios].forEach(audio => {
        if (audio) audio.muted = gameState.isMuted;
    });
}

/**
 * Quits the game (placeholder)
 */
function quitGame() {
    // TODO: Implement quit functionality
    console.log('Quit not yet implemented');
}

// =============================================================================
// BACKGROUND SYSTEM
// =============================================================================

/**
 * Loads a background image to the primary layer
 * @param {string} url - URL of the background image
 */
var bgTimer = null;

function loadBackground(url, method = 'fadeIn', time = 1000) {
    const bImg = document.getElementById("background");
    if (!bImg) { console.error("Background element not found."); return; }
    url = resolveResourceUrl(url, ResourceConfig.bgPrefix);
    // 取消上一个未完成的切换
    if (bgTimer) { clearTimeout(bgTimer); bgTimer = null; }
    bImg.onload = null;
    bImg.onerror = null;
    // 淡出到黑 → 切换图片 → 淡入
    bImg.style.transition = 'opacity ' + (time / 2) + 'ms ease';
    bImg.style.opacity = '0';
    bgTimer = setTimeout(function () {
        bgTimer = null;
        bImg.src = url;
        var fadeIn = function () {
            bImg.style.opacity = '1';
        };
        if (bImg.complete) {
            requestAnimationFrame(fadeIn);
        } else {
            bImg.onload = fadeIn;
            bImg.onerror = fadeIn;
        }
    }, time / 2);
}

/**
 * Loads a background image to the secondary layer (for transitions)
 * @param {string} url - URL of the background image
 */
function loadNextBackground(url) {
    const bImg = document.getElementById("background2");
    if (bImg) {
        url = resolveResourceUrl(url, ResourceConfig.bgPrefix);
        bImg.src = url;
    } else {
        console.error("Background element not found. Run createContent() first");
    }
}

/**
 * Switches between the two background layers
 * Creates a smooth transition effect by toggling the 'active' class
 */
function switchBackgroundImage() {
    const fImg = document.getElementById("background");
    const sImg = document.getElementById("background2");

    // Validate state
    if (fImg.classList.contains("active") && sImg.classList.contains("active")) {
        console.error("Background Image status error");
        return;
    }

    // Toggle active class
    if (fImg.classList.contains("active")) {
        fImg.classList.remove("active");
        sImg.classList.add("active");
    } else if (sImg.classList.contains("active")) {
        sImg.classList.remove("active");
        fImg.classList.add("active");
    } else {
        console.error("Background Image status error");
    }
}

// ---- Mask (遮罩系统, 对应 mask / mask_off) ----------------------------------
function showMask(color = '#000000', time = 1000, effect = 'fadeIn') {
    // Tyrano 颜色格式 0xRRGGBB -> CSS #RRGGBB
    color = convertColor(color);
    let mask = document.getElementById('mask-overlay');
    if (!mask) {
        mask = document.createElement('div');
        mask.id = 'mask-overlay';
        mask.style.cssText = 'position:fixed;inset:0;z-index:500;opacity:0;pointer-events:none;';
        document.body.appendChild(mask);
    }
    mask.style.backgroundColor = color;
    mask.style.transition = 'opacity ' + time + 'ms ease';
    mask.style.opacity = '1';
}

function hideMask(time = 1000) {
    const mask = document.getElementById('mask-overlay');
    if (mask) {
        mask.style.transition = 'opacity ' + time + 'ms ease';
        mask.style.opacity = '0';
    }
}

function engineShowMask(color, option) {
    option = option || {};
    showMask(color, option.time !== undefined ? option.time : 1000, option.effect);
}

function engineHideMask(option) {
    option = option || {};
    hideMask(option.time !== undefined ? option.time : 1000);
}

// ---- Background movie (对应 bgmovie) ----------------------------------------
function playBgMovie(url, options) {
    options = options || {};
    const world = document.querySelector('.world');
    if (!world) return;
    let video = document.getElementById('bg-video');
    if (video) video.remove();
    video = document.createElement('video');
    video.id = 'bg-video';
    url = resolveResourceUrl(url, ResourceConfig.videoPrefix);
    video.src = url;
    video.loop = options.loop || false;
    video.muted = (options.volume === undefined) ? true : false;
    video.autoplay = true;
    video.style.position = 'absolute';
    video.style.left = '0';
    video.style.top = '0';
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.objectFit = 'cover';
    video.style.zIndex = '3';  // 背景上面、角色下面
    video.style.pointerEvents = 'none';  // 点击穿透
    video.style.transition = 'opacity ' + (options.time || 0) + 'ms ease';
    video.style.opacity = '0';
    const chars = document.querySelector('.characters');
    world.insertBefore(video, chars);

    // 音量渐变（volume 目标音量，0 表示静音）
    const targetVol = (options.volume !== undefined) ? options.volume : 0;
    video.volume = 0;
    video.play().catch(() => {
    });
    void video.offsetWidth;
    video.style.opacity = '1';
    if (targetVol > 0) {
        const duration = options.time || 1000;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = targetVol / steps;
        let cur = 0;
        if (video._volInterval) clearInterval(video._volInterval);
        video._volInterval = setInterval(() => {
            cur += volStep;
            if (cur >= targetVol) {
                cur = targetVol;
                clearInterval(video._volInterval);
                video._volInterval = null;
            }
            video.volume = cur;
        }, stepTime);
    }
}

function stopBgMovie(options) {
    options = options || {};
    const v = document.getElementById('bg-video');
    if (!v) return;
    const duration = options.time || 0;
    if (duration > 0) {
        v.style.transition = 'opacity ' + duration + 'ms ease';
        v.style.opacity = '0';
        if (v._volInterval) {
            clearInterval(v._volInterval);
            v._volInterval = null;
        }
        // 音量渐降
        const startVol = v.volume || 0;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = startVol / steps;
        let cur = startVol;
        v._volInterval = setInterval(() => {
            cur -= volStep;
            if (cur <= 0) {
                clearInterval(v._volInterval);
                v._volInterval = null;
            } else v.volume = cur;
        }, stepTime);
        setTimeout(() => {
            if (v.parentNode) v.remove();
        }, duration);
    } else {
        if (v._volInterval) {
            clearInterval(v._volInterval);
            v._volInterval = null;
        }
        v.remove();
    }
}

// ---- Screen quake (对应 quake) ----------------------------------------------
function quakeScreen(options) {
    options = options || {};
    const world = document.querySelector('.world');
    if (!world) return;
    const duration = options.time || 500;
    const hmax = options.hmax || 10;
    const vmax = options.vmax || 10;
    const count = options.count || 1;
    const animName = 'valita-quake-' + Date.now();
    const keyframes =
        '@keyframes ' + animName + ' {' +
        '0%{transform:translate(0,0);}' +
        '20%{transform:translate(' + hmax + 'px,' + vmax + 'px);}' +
        '40%{transform:translate(-' + hmax + 'px,-' + vmax + 'px);}' +
        '60%{transform:translate(' + (hmax / 1.5) + 'px,' + (vmax / 1.5) + 'px);}' +
        '80%{transform:translate(-' + (hmax / 2) + 'px,' + (vmax / 2) + 'px);}' +
        '100%{transform:translate(0,0);}' +
        '}';
    const styleEl = document.createElement('style');
    styleEl.textContent = keyframes;
    document.head.appendChild(styleEl);
    world.style.animation = 'none';
    void world.offsetWidth;
    world.style.animation = animName + ' ' + (duration / count) + 'ms ease-in-out ' + (count - 1) + ' forwards';
    const onEnd = () => {
        world.style.animation = '';
        if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        world.removeEventListener('animationend', onEnd);
    };
    world.addEventListener('animationend', onEnd);
}

// =============================================================================
// DIALOG BOX CONTROL
// =============================================================================

/**
 * Shows the dialog box
 */
function showDialogBox() {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) {
        dialogBox.classList.remove("hidden");
    } else {
        console.error("Dialog box not found, run createContent() first");
    }
}

/**
 * Hides the dialog box
 */
function hideDialogBox() {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) {
        dialogBox.classList.add("hidden");
    }
}

/**
 * 切换对话框显隐
 */
function toggleDialogBox() {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) {
        dialogBox.classList.toggle("hidden");
    }
}

/**
 * Toggles control bar visibility
 */
function toggleControlBar() {
    const ctrlbar = document.getElementsByClassName('control-bar')[0];
    if (ctrlbar.classList.contains('hidden')) {
        ctrlbar.classList.remove('hidden');
    } else {
        ctrlbar.classList.add('hidden');
    }
}

// =============================================================================
// CHARACTER SYSTEM
// =============================================================================

/**
 * Registers a character with their available states/expressions
 * @param {string} name - Character name identifier
 * @param {Object} option - Configuration object with status array
 * @param {Array} option.status - Array of state objects { name, url }
 */
/**
 * Registers a character with their available states/expressions.
 * Two modes are supported:
 *
 * 1) Legacy flat mode:
 *    regCharacter('Alice', { status: [{ name, url }, ...] })
 *    Each state maps a name to a single (fully composited) image.
 *
 * 2) Layered mode (for assets split into body + expression layers):
 *    regCharacter('Alice', {
 *      layered: true,
 *      defaultCostume: 'school',
 *      costumes: {
 *        school: {
 *          body: 'alice_body.png',           // body / base layer (always shown)
 *          expressions: {                     // expression name -> face layer image
 *            normal: 'alice_face_calm.png',
 *            smile:  'alice_face_smile.png'
 *          }
 *        },
 *        cos: { body: 'alice_cos_body.png', expressions: { ... } }
 *      }
 *    });
 *
 * @param {string} name - Unique identifier for the character
 * @param {Object} option - Character configuration
 */
function setCharacter(name, option) {
    if (!option) {
        console.error('setCharacter: option is required');
        return;
    }

    // ---- Layered mode: body + expression layers, with costumes ----
    if (option.layered) {
        if (!option.costumes || typeof option.costumes !== 'object') {
            console.error('setCharacter: layered character requires a "costumes" object');
            return;
        }
        const costumeNames = Object.keys(option.costumes);
        if (costumeNames.length === 0) {
            console.error('setCharacter: "costumes" object is empty');
            return;
        }
        for (const cName of costumeNames) {
            const c = option.costumes[cName];
            if (!c || !c.body) {
                console.error(`setCharacter: costume "${cName}" must have a "body" image`);
                return;
            }
            if (!c.expressions || typeof c.expressions !== 'object') {
                console.error(`setCharacter: costume "${cName}" must have an "expressions" map`);
                return;
            }
        }
        const defaultCostume = (option.defaultCostume && option.costumes[option.defaultCostume])
            ? option.defaultCostume
            : costumeNames[0];
        characterData[name] = {
            layered: true,
            costumes: option.costumes,
            defaultCostume: defaultCostume,
            activeCostume: defaultCostume
        };
        console.log(`Character "${name}" registered as LAYERED with costumes:`, costumeNames, '| default:', defaultCostume);
        return;
    }

    // ---- Legacy flat mode ----
    if (!Array.isArray(option.status)) {
        console.error('setCharacter: option.status must be an array (or enable layered mode)');
        return;
    }
    const states = {};
    option.status.forEach(function (item) {
        if (item.name && item.url) {
            states[item.name] = item.url;
        } else {
            console.warn('setCharacter: status item must contain name and url', item);
        }
    });
    characterData[name] = {
        layered: false,
        states: states
    };
    console.log(`Character "${name}" registered with states:`, Object.keys(states));
}

/**
 * Displays/shows a character on screen.
 * For layered characters, this composites the active costume's body layer
 * with the requested expression (face) layer.
 *
 * @param {string} name - Character identifier
 * @param {Object} option - Display options
 * @param {string} [option.status] - State (legacy) or expression name (layered)
 * @param {string} [option.position='center'] - 'left' | 'center' | 'right'
 * @param {string} [option.costume] - (layered only) costume to switch to before showing
 */
/**
 * 带淡入淡出的图片切换（4.2 cross 参数）。
 * 先将当前图淡出 (opacity 0)，中途替换 src，再淡入 (opacity 1)。
 * @param {HTMLElement} el - 需要切换 src 的 img 元素
 * @param {string} newSrc - 新图片地址
 * @param {number} time - 过渡时长 (ms)，默认 300
 */
function fadeSwapElement(el, newSrc, time) {
    if (!el) return;
    time = time || 300;
    // 移除旧事件，确保多次调用正常
    el.onload = null;
    el.onerror = null;
    // 先淡出
    el.style.transition = 'opacity ' + (time / 2) + 'ms ease';
    el.style.opacity = '0';
    setTimeout(function () {
        el.src = newSrc;
        // 等新图加载后淡入
        var fadeIn = function () {
            el.style.opacity = '1';
        };
        if (el.complete) {
            requestAnimationFrame(fadeIn);
        } else {
            el.onload = fadeIn;
            el.onerror = fadeIn;
        }
    }, time / 2);
}

function showCharacter(name, option) {
    // Validate character is registered
    if (!characterData[name]) {
        console.error(`showCharacter: Character "${name}" not registered, call setCharacter first`);
        return;
    }
    const charInfo = characterData[name];

    // Costume switch (layered characters only)
    if (option.costume && charInfo.layered) {
        if (charInfo.costumes[option.costume]) {
            charInfo.activeCostume = option.costume;
        } else {
            console.error(`showCharacter: Costume "${option.costume}" not found for "${name}"`);
        }
    }

    const statusName = option.status;
    const position = option.position || 'center';

    // Resolve image URLs depending on character type
    let imgUrl = null;   // legacy single image
    let bodyUrl = null;  // layered body layer
    let faceUrl = null;  // layered expression (face) layer
    let costume = null;  // active costume definition (layered only)
    const fgPrefix = ResourceConfig.fgPrefix;   // 立绘资源前缀
    if (charInfo.layered) {
        costume = charInfo.costumes[charInfo.activeCostume];
        bodyUrl = costume.body;
        if (!bodyUrl) {
            console.error(`showCharacter: Costume "${charInfo.activeCostume}" for "${name}" has no body image`);
            return;
        }
        if (statusName) {
            // Expression directly points to the face image
            faceUrl = costume.expressions[statusName];
            if (!faceUrl) {
                console.error(`showCharacter: Expression "${statusName}" not found in costume "${charInfo.activeCostume}" for "${name}"`);
                return;
            }
        }
    } else {
        const states = charInfo.states || charInfo;
        // Tyrano 的 chara_show/chara_mod 常直接带 storage 指定图片路径。
        // storage 优先于 face 映射（states 查找）。
        // Tyrano's chara_show/chara_mod often pass storage directly; storage
        // takes precedence over face lookup.
        imgUrl = option.storage || states[statusName] || states['default'];
        if (!imgUrl) {
            console.error(`showCharacter: Character "${name}" has no state "${statusName}"`);
            return;
        }
    }

    const charactersDiv = document.querySelector('.characters');
    if (!charactersDiv) {
        console.error('showCharacter: Character container .characters not found');
        return;
    }

    const charId = 'char-' + name.replace(/\s+/g, '_');
    let charWrapper = document.getElementById(charId);
    // 角色是否已在屏幕上（chara_mod 换图时保持位置）
    // Whether the character is already on screen (keep position on chara_mod).
    const wasShown = !!charWrapper;

    if (!charWrapper) {
        // Create wrapper element for positioning
        charWrapper = document.createElement('div');
        charWrapper.id = charId;
        charWrapper.classList.add('character');
        charactersDiv.appendChild(charWrapper);

        if (charInfo.layered) {
            // Layered: a sprite container holds body + skin + face layers
            const sprite = document.createElement('div');
            sprite.classList.add('character-sprite');
            const bodyImg = document.createElement('img');
            bodyImg.classList.add('character-body');
            const skinImg = document.createElement('img');
            skinImg.classList.add('character-skin');
            const faceImg = document.createElement('img');
            faceImg.classList.add('character-face');
            sprite.appendChild(bodyImg);
            sprite.appendChild(skinImg);
            sprite.appendChild(faceImg);
            charWrapper.appendChild(sprite);
        } else {
            // Create image element for animation
            const charImg = document.createElement('img');
            charImg.classList.add('character-img');
            charWrapper.appendChild(charImg);
        }
    }

    if (charInfo.layered) {
        charWrapper.querySelector('.character-body').src = resolveResourceUrl(bodyUrl, fgPrefix);
        // Skin layer (optional body shading). May be a fixed URL or an
        // expression-keyed map with a "default" fallback.
        const skinImg = charWrapper.querySelector('.character-skin');
        const activeCostumeDef = charInfo.costumes[charInfo.activeCostume];
        const skinUrl = resolveLayer(activeCostumeDef ? activeCostumeDef.skin : null, statusName);
        if (skinUrl) {
            skinImg.style.display = '';
            skinImg.src = resolveResourceUrl(skinUrl, fgPrefix);
        } else {
            skinImg.style.display = 'none';
            skinImg.removeAttribute('src');
        }
        const faceImg = charWrapper.querySelector('.character-face');
        if (faceUrl) {
            faceImg.style.display = '';
            if (option.cross) {
                fadeSwapElement(faceImg, resolveResourceUrl(faceUrl, fgPrefix), option.time);
            } else {
                faceImg.src = resolveResourceUrl(faceUrl, fgPrefix);
            }
        } else {
            faceImg.style.display = 'none';
            faceImg.removeAttribute('src');
        }
    } else {
        const charImg = charWrapper.querySelector('.character-img');
        const newSrc = resolveResourceUrl(imgUrl, fgPrefix);
        // Tyrano 双缓冲：先预加载新图，再交叉淡入淡出
        if (wasShown && (option.cross || option.time > 0)) {
            const time = option.time || 300;
            var resolvePromise;
            var promise = new Promise(function (r) { resolvePromise = r; });
            // 预加载新图，加载完成后才启动动画
            var preloadImg = new Image();
            preloadImg.onload = function () {
                doCrossfade(newSrc);
            };
            preloadImg.onerror = function () {
                doCrossfade(newSrc);
            };
            preloadImg.src = newSrc;
            function doCrossfade(src) {
                const clone = charWrapper.cloneNode(true);
                clone.querySelector('.character-img').src = src;
                clone.style.opacity = '0';
                clone.style.transition = 'opacity ' + time + 'ms ease';
                charWrapper.parentElement.appendChild(clone);
                void clone.offsetWidth;
                charWrapper.removeAttribute('id');
                charWrapper.style.transition = 'opacity ' + time + 'ms ease';
                charWrapper.style.opacity = '0';
                clone.style.opacity = '1';
                var done = false;
                var onEnd = function () {
                    if (done) return; done = true;
                    if (charWrapper.parentElement) charWrapper.remove();
                    clone.style.transition = '';
                    resolvePromise();
                };
                clone.addEventListener('transitionend', onEnd, { once: true });
                setTimeout(function () { onEnd(); }, time + 200);
            }
            return promise;
        }
        if (option.cross || option.time > 0) {
            fadeSwapElement(charImg, newSrc, option.time || 300);
        } else {
            charImg.src = newSrc;
        }
        charImg.alt = name + ' - ' + statusName;
    }

    // Remember current state so costume switching can re-render correctly
    charWrapper.dataset.characterName = name;
    charWrapper.dataset.currentExpression = statusName || '';
    charWrapper.dataset.currentPosition = position;

    // Set positioning — Tyrano chara_pos_mode 自动居中
    // 若角色已在屏（chara_mod 换图）且未显式指定位置，保持当前位置不重置。
    if (wasShown && !option.position && option.left === undefined && option.top === undefined) {
        // 保持当前位置
    } else if (option.position === 'left' || option.position === 'l') {
        var posX = (window.__tyranoConfig && window.__tyranoConfig['scPositionX.left']) || 160;
        charWrapper.style.left = scaleCoord(posX, true) + 'px';
        charWrapper.style.right = 'auto';
        charWrapper.style.transform = 'none';
        charWrapper.dataset.initialPosition = 'left';
    } else if (option.position === 'right' || option.position === 'r') {
        var posX = (window.__tyranoConfig && window.__tyranoConfig['scPositionX.right']) || 480;
        charWrapper.style.left = scaleCoord(posX, true) + 'px';
        charWrapper.style.right = 'auto';
        charWrapper.style.transform = 'none';
        charWrapper.dataset.initialPosition = 'right';
    } else if (option.position === 'center' || option.position === 'c') {
        var posX = (window.__tyranoConfig && window.__tyranoConfig['scPositionX.center']) || 320;
        charWrapper.style.left = scaleCoord(posX, true) + 'px';
        charWrapper.style.transform = 'translateX(-50%)';
        charWrapper.style.right = 'auto';
        charWrapper.dataset.initialPosition = 'center';
    } else if (option.left !== undefined || option.top !== undefined) {
        // 显式坐标，不自动居中
    } else {
        // Tyrano chara_pos_mode：自动居中排列
        var allChars = charactersDiv.querySelectorAll('.character');
        var charaCnt = allChars.length + (wasShown ? 0 : 1); // 算上自己
        var scWidth = designWidth || 1280;
        var base = Math.floor(scWidth / (charaCnt + 1));
        var charaWidth = charWrapper.offsetWidth || 200;
        // 已有角色重新排列
        var pos = base;
        allChars.forEach(function (c) {
            if (c !== charWrapper) {
                var cw = c.offsetWidth || 200;
                var left = pos - Math.floor(cw / 2);
                c.style.transition = 'left 0.6s ease';
                c.style.left = scaleCoord(left, true) + 'px';
                c.style.right = 'auto';
                c.style.transform = 'none';
                c.dataset.initialPosition = 'auto';
                pos += base;
            }
        });
        // 新角色放在最后
        var myLeft = pos - Math.floor(charaWidth / 2);
        charWrapper.style.left = scaleCoord(myLeft, true) + 'px';
        charWrapper.style.right = 'auto';
        charWrapper.style.transform = 'none';
        charWrapper.dataset.initialPosition = 'auto';
    }

    charWrapper.style.opacity = '1';

    // 4.1 绝对定位 / 反射：left / top / width / height / reflect
    // Tyrano 坐标基于设计分辨率，需缩放到当前窗口。
    // Tyrano coords are design-resolution based; scale to the current window.
    if (option.left !== undefined) {
        charWrapper.style.left = scaleCoord(option.left, true) + 'px';
        charWrapper.style.right = 'auto';
        charWrapper.dataset.customLeft = option.left;
        charWrapper.dataset.initialPosition = 'custom';
    }
    if (option.top !== undefined) {
        charWrapper.style.top = scaleCoord(option.top, false) + 'px';
        charWrapper.dataset.customTop = option.top;
    }
    if (option.width !== undefined) charWrapper.style.width = scaleCoord(option.width, true) + 'px';
    if (option.height !== undefined) charWrapper.style.height = scaleCoord(option.height, false) + 'px';
    if (option.reflect) charWrapper.dataset.reflect = 'true';
    else if (option.reflect === false) charWrapper.dataset.reflect = 'false';

    // 应用已记录的缩放（setCharScale 可能在出场前已设置）
    applyCharTransform(charWrapper);

    // 2.3 wait=true：等待图片加载完成后再继续（超时 5s 保护）
    if (option.wait === true) {
        const imgs = charWrapper.querySelectorAll('.character-img, .character-body, .character-face, .character-sprite');
        const pending = [];
        imgs.forEach(img => {
            if (img && !img.complete) {
                pending.push(new Promise((resolve) => {
                    img.addEventListener('load', resolve, {once: true});
                    img.addEventListener('error', resolve, {once: true});
                    setTimeout(resolve, 5000);
                }));
            }
        });
        if (pending.length) return Promise.all(pending);
    }
    return Promise.resolve();
}

/**
 * Switches the active costume of a layered character and re-renders it
 * if it is currently shown (preserving position and current expression).
 *
 * @param {string} name - Character identifier
 * @param {string} costume - Costume name to switch to
 */
function setCharacterCostume(name, costume) {
    const info = characterData[name];
    if (!info) {
        console.error(`setCharacterCostume: Character "${name}" not registered`);
        return;
    }
    if (!info.layered) {
        console.error(`setCharacterCostume: Character "${name}" is not a layered character`);
        return;
    }
    if (!info.costumes[costume]) {
        console.error(`setCharacterCostume: Costume "${costume}" not found for "${name}"`);
        return;
    }
    info.activeCostume = costume;

    const charId = 'char-' + name.replace(/\s+/g, '_');
    const charWrapper = document.getElementById(charId);
    if (charWrapper) {
        const expr = charWrapper.dataset.currentExpression || '';
        const pos = charWrapper.dataset.currentPosition || 'center';
        showCharacter(name, {status: expr, position: pos});
    } else {
        console.log(`setCharacterCostume: "${name}" not currently shown; active costume set to "${costume}"`);
    }
}

/**
 * 隐藏角色（淡出 + 重新排列剩余角色）
 */
function hideCharacter(name) {
    const charId = 'char-' + name.replace(/\s+/g, '_');
    const charWrapper = document.getElementById(charId);
    if (!charWrapper) return;
    // 淡出动画
    charWrapper.style.transition = 'opacity 0.6s ease';
    charWrapper.style.opacity = '0';
    setTimeout(function () {
        if (charWrapper.parentElement) charWrapper.remove();
        // 重新排列剩余角色
        repositionCharacters();
    }, 600);
}

/**
 * 重新排列所有可见角色（chara_pos_mode 自动居中）
 */
function repositionCharacters() {
    var chars = document.querySelectorAll('.characters .character');
    var cnt = chars.length;
    if (cnt === 0) return;
    var scWidth = designWidth || 1280;
    var base = Math.floor(scWidth / (cnt + 1));
    var pos = base;
    chars.forEach(function (c) {
        var cw = c.offsetWidth || 200;
        var left = pos - Math.floor(cw / 2);
        c.style.transition = 'left 0.6s ease';
        c.style.left = scaleCoord(left, true) + 'px';
        c.style.right = 'auto';
        c.style.transform = 'none';
        c.dataset.initialPosition = 'auto';
        pos += base;
    });
}

/**
 * 角色说话弹动动画（Tyrano chara_ptext）
 */
function charaTalkAnim(name) {
    var charId = 'char-' + name.replace(/\s+/g, '_');
    var el = document.getElementById(charId);
    if (!el) return;
    var talkVal = (window.__charaTalkAnimValue) || 30;
    var talkTime = (window.__charaTalkAnimTime) || 230;
    var curTop = parseFloat(getComputedStyle(el).top) || 0;
    // 向上弹
    el.style.transition = 'top ' + talkTime + 'ms ease-out';
    el.style.top = (curTop - talkVal) + 'px';
    setTimeout(function () {
        // 回落
        el.style.top = curTop + 'px';
    }, talkTime);
}

/**
 * 全局角色动画配置（Tyrano chara_config）
 */
function applyCharaConfig(pm) {
    if (pm.time !== undefined) window.__charaTime = parseInt(pm.time);
    if (pm.effect !== undefined) window.__charaEffect = pm.effect;
    if (pm.pos_change_time !== undefined) window.__charaPosChangeTime = parseInt(pm.pos_change_time);
    if (pm.anim !== undefined) window.__charaAnim = pm.anim;
    if (pm.talk_anim !== undefined) window.__charaTalkAnim = pm.talk_anim;
    if (pm.talk_anim_time !== undefined) window.__charaTalkAnimTime = parseInt(pm.talk_anim_time);
    if (pm.talk_anim_value !== undefined) window.__charaTalkAnimValue = parseInt(pm.talk_anim_value);
}

/**
 * Resets character to its initial position
 * @param {HTMLElement} charWrapper - Character wrapper element
 */
function engineResetCharacterPosition(charWrapper) {
    const initialPos = charWrapper.dataset.initialPosition;

    if (initialPos === 'left') {
        charWrapper.style.left = charWrapper.dataset.initialLeft || '10%';
        charWrapper.style.right = 'auto';
        charWrapper.style.transform = 'none';
    } else if (initialPos === 'right') {
        charWrapper.style.right = charWrapper.dataset.initialRight || '10%';
        charWrapper.style.left = 'auto';
        charWrapper.style.transform = 'none';
    } else {
        charWrapper.style.left = charWrapper.dataset.initialLeft || '50%';
        charWrapper.style.transform = 'translateX(-50%)';
        charWrapper.style.right = 'auto';
    }
}

/**
 * Plays a character animation
 * @param {string} name - Character name identifier
 * @param {string} animation - Animation name
 * @param {Object} options - Animation options
 * @param {string} options.duration - Animation duration
 * @param {Function} options.onComplete - Callback when animation completes
 */
function animateCharacter(name, animation, options = {}) {
    const charId = 'char-' + name.replace(/\s+/g, '_');
    const charWrapper = document.getElementById(charId);

    if (!charWrapper) {
        console.error(`animateCharacter: Character "${name}" not found`);
        return;
    }

    // For layered characters the animation target is the sprite container,
    // for legacy characters it is the single image.
    const charImg = charWrapper.querySelector('.character-sprite') || charWrapper.querySelector('.character-img');
    if (!charImg) {
        console.error('animateCharacter: Character image not found');
        return;
    }

    // Remove existing animation classes
    charImg.classList.remove(
        'character-nod', 'character-shake',
        'character-leave-left', 'character-leave-right',
        'character-walk-left', 'character-walk-right'
    );

    // Force reflow to reset animation
    void charImg.offsetWidth;

    let animClass = '';
    let isLeaveAnimation = false;

    // Map animation names to CSS classes
    switch (animation) {
        case 'nod':
            animClass = 'character-nod';
            break;
        case 'shake':
            animClass = 'character-shake';
            break;
        case 'leaveLeft':
            animClass = 'character-leave-left';
            isLeaveAnimation = true;
            break;
        case 'leaveRight':
            animClass = 'character-leave-right';
            isLeaveAnimation = true;
            break;
        case 'walkLeft':
            animClass = 'character-walk-left';
            break;
        case 'walkRight':
            animClass = 'character-walk-right';
            break;
        default:
            if (animation) {
                animClass = animation;
                if (animation.includes('leave')) isLeaveAnimation = true;
            } else {
                console.error('animateCharacter: Animation name not specified');
                return;
            }
    }

    // Apply animation
    charImg.classList.add('character-animate', animClass);

    if (options.duration) {
        charImg.style.animationDuration = options.duration;
    }

    /**
     * Animation end handler
     */
    function onAnimationEnd() {
        charImg.classList.remove('character-animate', animClass);
        charImg.style.animationDuration = '';

        if (isLeaveAnimation) {
            charWrapper.style.opacity = '0';
            engineResetCharacterPosition(charWrapper);
        }

        if (options.onComplete && typeof options.onComplete === 'function') {
            options.onComplete();
        }
    }

    charImg.addEventListener('animationend', onAnimationEnd, {once: true});
}

// =============================================================================
// AUDIO SYSTEM
// =============================================================================

/**
 * Plays background music
 * @param {string} url - URL of the BGM file
 */
function playBgm(url, options) {
    options = options || {};
    stopBgm();
    if (!url || gameState.isMuted) return;

    url = resolveResourceUrl(url, ResourceConfig.bgmPrefix);
    const audio = new Audio(url);
    audio.loop = options.loop !== false;
    let targetVol = (options.volume !== undefined) ? options.volume : gameState.bgmVolume;
    if (targetVol > 1) targetVol = targetVol / 100;
    audio.volume = 0;
    safePlay(audio);
    currentBgm = audio;

    // 淡入
    if (options.fadein) {
        const duration = options.time || 1000;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = targetVol / steps;
        let currentVol = 0;
        if (audio._fadeInterval) clearInterval(audio._fadeInterval);
        audio._fadeInterval = setInterval(() => {
            currentVol += volStep;
            if (currentVol >= targetVol) {
                currentVol = targetVol;
                clearInterval(audio._fadeInterval);
                audio._fadeInterval = null;
            }
            audio.volume = currentVol;
        }, stepTime);
    } else {
        audio.volume = targetVol;
    }
}

/**
 * Stops background music (支持淡出)
 */
function stopBgm(options) {
    options = options || {};
    if (currentBgm) {
        if (options.fadeout) {
            const audio = currentBgm;
            const duration = options.time || 1000;
            const stepTime = 50;
            const steps = duration / stepTime;
            const volStep = audio.volume / steps;
            let currentVol = audio.volume;
            if (audio._fadeInterval) clearInterval(audio._fadeInterval);
            audio._fadeInterval = setInterval(() => {
                currentVol -= volStep;
                if (currentVol <= 0) {
                    clearInterval(audio._fadeInterval);
                    audio._fadeInterval = null;
                    audio.pause();
                    audio.currentTime = 0;
                } else {
                    audio.volume = currentVol;
                }
            }, stepTime);
        } else {
            currentBgm.pause();
            currentBgm.currentTime = 0;
        }
        currentBgm = null;
    }
}

/**
 * Plays voice audio
 * @param {string} url - URL of the voice file
 */
function playVoice(url) {
    stopVoice();
    if (!url || gameState.isMuted) return;

    url = resolveResourceUrl(url, ResourceConfig.voicePrefix);
    const audio = new Audio(url);
    audio.loop = false;
    audio.volume = gameState.voiceVolume;
    safePlay(audio);
    currentVoice = audio;

    // Clean up when audio ends
    audio.addEventListener('ended', function () {
        if (currentVoice === audio) currentVoice = null;
    });
}

/**
 * Stops voice audio
 */
function stopVoice() {
    if (currentVoice) {
        currentVoice.pause();
        currentVoice.currentTime = 0;
        currentVoice = null;
    }
}

/**
 * Plays a sound effect (支持 buf 声道缓冲)
 * @param {string} url - URL of the sound effect file
 * @param {Object} options - { buf, loop, volume, fadein, time }
 */
function playSnd(url, options) {
    options = options || {};
    if (!url || gameState.isMuted) return;

    url = resolveResourceUrl(url, ResourceConfig.sndPrefix);
    const audio = new Audio(url);
    audio.loop = options.loop === true;
    let targetVol = (options.volume !== undefined) ? options.volume : gameState.sndVolume;
    if (targetVol > 1) targetVol = targetVol / 100;

    // SE 淡入
    if (options.fadein) {
        audio.volume = 0;
        const duration = options.time || 1000;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = targetVol / steps;
        let currentVol = 0;
        if (audio._fadeInterval) clearInterval(audio._fadeInterval);
        audio._fadeInterval = setInterval(() => {
            currentVol += volStep;
            if (currentVol >= targetVol) {
                currentVol = targetVol;
                clearInterval(audio._fadeInterval);
                audio._fadeInterval = null;
            }
            audio.volume = currentVol;
        }, stepTime);
    } else {
        audio.volume = targetVol;
    }

    // 声道缓冲：覆盖同一 buf 上正在播放的 SE
    if (options.buf !== undefined) {
        const prev = sndChannels[String(options.buf)];
        if (prev && prev !== audio) {
            prev.pause();
            prev.currentTime = 0;
        }
        sndChannels[String(options.buf)] = audio;
    } else {
        sndAudios.push(audio);
    }

    safePlay(audio);

    // Remove from array when audio ends
    audio.addEventListener('ended', function () {
        removeSndAudio(audio);
        if (options.buf !== undefined && sndChannels[String(options.buf)] === audio) {
            delete sndChannels[String(options.buf)];
        }
    });
}

function removeSndAudio(audio) {
    const idx = sndAudios.indexOf(audio);
    if (idx !== -1) sndAudios.splice(idx, 1);
}

/**
 * Stops a specific sound channel (对应 stopse buf=...)
 * @param {string|number} buf - 声道编号
 */
function stopSe(buf, options) {
    options = options || {};
    if (buf !== undefined && sndChannels[String(buf)]) {
        const audio = sndChannels[String(buf)];
        if (options.fadeout) {
            // SE 淡出
            const duration = options.time || 1000;
            const stepTime = 50;
            const steps = duration / stepTime;
            const volStep = audio.volume / steps;
            let currentVol = audio.volume;
            if (audio._fadeInterval) clearInterval(audio._fadeInterval);
            audio._fadeInterval = setInterval(() => {
                currentVol -= volStep;
                if (currentVol <= 0) {
                    clearInterval(audio._fadeInterval);
                    audio._fadeInterval = null;
                    audio.pause();
                    audio.currentTime = 0;
                    delete sndChannels[String(buf)];
                } else {
                    audio.volume = currentVol;
                }
            }, stepTime);
        } else {
            audio.pause();
            audio.currentTime = 0;
            delete sndChannels[String(buf)];
        }
        return;
    }
    // 不指定 buf 则停止所有
    const stopAll = (a) => {
        if (options.fadeout) {
            const duration = options.time || 1000;
            const stepTime = 50;
            const steps = duration / stepTime;
            const volStep = a.volume / steps;
            let cv = a.volume;
            if (a._fadeInterval) clearInterval(a._fadeInterval);
            a._fadeInterval = setInterval(() => {
                cv -= volStep;
                if (cv <= 0) {
                    clearInterval(a._fadeInterval);
                    a._fadeInterval = null;
                    a.pause();
                    a.currentTime = 0;
                } else {
                    a.volume = cv;
                }
            }, stepTime);
        } else {
            a.pause();
            a.currentTime = 0;
        }
    };
    sndAudios.forEach(stopAll);
    sndAudios.length = 0;
    Object.keys(sndChannels).forEach(k => {
        stopAll(sndChannels[k]);
        delete sndChannels[k];
    });
}

/**
 * Stops all sound effects
 */
function stopSnd() {
    sndAudios.forEach(audio => {
        audio.pause();
        audio.currentTime = 0;
    });
    sndAudios = [];
}

// =============================================================================
// LOCALIZATION SYSTEM
// =============================================================================

/**
 * Loads the appropriate language file based on browser settings
 */
function loadLanguage() {
    const userLang = navigator.language || 'zh-CN';
    loadLanguageViaScript(userLang);
}

/**
 * Attempts to load a language file with fallback support
 * @param {string} langCode - Language code (e.g., 'en-US', 'zh-CN')
 */
function loadLanguageViaScript(langCode) {
    tryLoadScript(langCode)
        .catch(() => tryLoadScript(langCode.split('-')[0]))
        .catch(() => tryLoadScript('zh-CN'))
        .catch(() => {
            console.warn('All language files failed to load, using default text');
        });
}

/**
 * Attempts to load a specific language script
 * @param {string} langCode - Language code to load
 * @returns {Promise} Resolves if loaded successfully, rejects otherwise
 */
function tryLoadScript(langCode) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `engine/languages/${langCode}.js`;

        // Callback for language loaded event
        window.__onLanguageLoaded = function (loadedLang, data) {
            if (loadedLang === langCode) {
                updateButtonTexts(data.ctrlButtons);
                resolve();
            } else {
                console.warn(`Loaded language ${loadedLang} does not match requested ${langCode}`);
            }
            delete window.__onLanguageLoaded;
        };

        script.onload = () => {
            setTimeout(() => {
                if (window.__onLanguageLoaded) {
                    console.warn(`Script ${script.src} did not trigger callback`);
                    delete window.__onLanguageLoaded;
                    reject(new Error('Script did not invoke callback'));
                }
            }, 100);
        };

        script.onerror = () => {
            delete window.__onLanguageLoaded;
            reject(new Error(`Script loading failed: ${script.src}`));
        };

        document.head.appendChild(script);
    });
}

/**
 * Updates control button text with localized strings
 * @param {Array} buttonsData - Array of button data objects { id, text }
 */
function updateButtonTexts(buttonsData) {
    const textMap = {};
    buttonsData.forEach(item => textMap[item.id] = item.text);

    document.querySelectorAll('.control-btn').forEach(button => {
        const id = button.getAttribute('data-id');
        const textSpan = button.querySelector('.btn-text');
        if (id && textMap[id] && textSpan) {
            textSpan.textContent = textMap[id];
        }
    });
}

// =============================================================================
// VISUAL EFFECTS ENGINE
// =============================================================================

/**
 * Visual effects engine for rendering canvas-based effects
 * Supports glitch, distortion, and old TV effects
 */
const EffectEngine = {
    canvas: null,
    ctx: null,
    animationId: null,
    currentEffect: null,
    options: {},

    /**
     * Initializes the effect engine
     * @param {HTMLCanvasElement} canvas - Canvas element to render effects on
     */
    init: function (canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
    },

    /**
     * Starts playing a visual effect
     * @param {string} effectName - Name of the effect to play
     * @param {Object} options - Effect-specific options
     */
    start: function (effectName, options) {
        this.stop();
        // 切换效果时重置粒子状态，确保每次都重新生成
        petalParticles = [];
        snowParticles = [];
        this.currentEffect = this.getEffect(effectName);
        this.options = options || {};
        if (this.currentEffect) {
            this.animate();
        }
    },

    /**
     * Stops the current effect and clears the canvas
     */
    stop: function () {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
        this.currentEffect = null;
    },

    /**
     * Animation loop for rendering effects
     */
    animate: function () {
        if (!this.currentEffect) return;
        const loop = (time) => {
            this.currentEffect(this.ctx, this.canvas.width, this.canvas.height, time, this.options);
            this.animationId = requestAnimationFrame(loop);
        };
        loop(performance.now());
    },

    /**
     * Retrieves an effect function by name
     * @param {string} name - Effect name
     * @returns {Function} Effect rendering function
     */
    getEffect: function (name) {
        const effects = {
            'glitch': glitchEffect,
            'distortion': distortionEffect,
            'oldTV': oldTVEffect,
            'petals': petalEffect,
            'snow': snowEffect
        };
        return effects[name];
    }
};

/**
 * Glitch effect - simulates digital corruption
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} w - Canvas width
 * @param {number} h - Canvas height
 * @param {number} time - Current time for animation
 * @param {Object} options - Effect options { intensity }
 */
function glitchEffect(ctx, w, h, time, options) {
    const intensity = options.intensity || 0.5;
    ctx.clearRect(0, 0, w, h);

    // Draw random horizontal strips
    const stripCount = Math.floor(10 + 20 * intensity);
    for (let i = 0; i < stripCount; i++) {
        const y = Math.random() * h;
        const height = Math.random() * 30 + 5;
        const r = Math.floor(Math.random() * 255);
        const g = Math.floor(Math.random() * 255);
        const b = Math.floor(Math.random() * 255);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.2)`;
        ctx.fillRect(0, y, w, height);
    }

    // Draw color-separated blocks
    const blockCount = Math.floor(5 + 10 * intensity);
    for (let i = 0; i < blockCount; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const width = Math.random() * 100 + 20;
        const height = Math.random() * 60 + 10;
        const offsetX = (Math.random() - 0.5) * 20 * intensity;
        const offsetY = (Math.random() - 0.5) * 20 * intensity;

        ctx.fillStyle = 'rgba(255, 0, 0, 0.15)';
        ctx.fillRect(x + offsetX, y + offsetY, width, height);
        ctx.fillStyle = 'rgba(0, 0, 255, 0.15)';
        ctx.fillRect(x - offsetX, y - offsetY, width, height);
        ctx.fillStyle = 'rgba(0, 255, 0, 0.15)';
        ctx.fillRect(x, y, width, height);
    }

    // Add random white pixels at high intensity
    if (intensity > 0.3) {
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 4) {
            if (Math.random() < 0.01 * intensity) {
                data[i] = 255;
                data[i + 1] = 255;
                data[i + 2] = 255;
            }
        }
        ctx.putImageData(imageData, 0, 0);
    }
}

/**
 * Distortion effect - creates wave-like distortions
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} w - Canvas width
 * @param {number} h - Canvas height
 * @param {number} time - Current time for animation
 * @param {Object} options - Effect options { strength }
 */
function distortionEffect(ctx, w, h, time, options) {
    const strength = options.strength || 0.5;
    ctx.clearRect(0, 0, w, h);

    // Draw horizontal wave lines
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 * strength})`;
    ctx.lineWidth = 2;
    const step = 40;
    const freq = 0.02;
    const amp = 20 * strength;

    for (let y = 0; y < h; y += step) {
        ctx.beginPath();
        for (let x = 0; x < w; x += 5) {
            const offsetY = Math.sin(x * freq + time * 0.005) * amp;
            if (x === 0) ctx.moveTo(x, y + offsetY);
            else ctx.lineTo(x, y + offsetY);
        }
        ctx.stroke();
    }

    // Draw vertical wave lines
    for (let x = 0; x < w; x += step) {
        ctx.beginPath();
        for (let y = 0; y < h; y += 5) {
            const offsetX = Math.sin(y * freq + time * 0.005) * amp;
            if (y === 0) ctx.moveTo(x + offsetX, y);
            else ctx.lineTo(x + offsetX, y);
        }
        ctx.stroke();
    }

    // Draw floating circles
    ctx.fillStyle = `rgba(100, 200, 255, 0.05)`;
    for (let i = 0; i < 10; i++) {
        const x = (Math.sin(time * 0.001 + i) * 0.5 + 0.5) * w;
        const y = (Math.cos(time * 0.001 + i) * 0.5 + 0.5) * h;
        ctx.beginPath();
        ctx.arc(x, y, 50 * strength, 0, Math.PI * 2);
        ctx.fill();
    }
}

/**
 * Old TV effect - simulates retro television with scanlines and noise
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} w - Canvas width
 * @param {number} h - Canvas height
 * @param {number} time - Current time for animation
 * @param {Object} options - Effect options { noise, scanline }
 */
function oldTVEffect(ctx, w, h, time, options) {
    const noiseIntensity = options.noise || 0.3;
    const scanlineIntensity = options.scanline || 0.5;
    ctx.clearRect(0, 0, w, h);

    // Draw scanlines
    if (scanlineIntensity > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${0.1 * scanlineIntensity})`;
        for (let y = 0; y < h; y += 4) {
            ctx.fillRect(0, y, w, 2);
        }
    }

    // Add noise
    if (noiseIntensity > 0) {
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 4) {
            if (Math.random() < 0.05 * noiseIntensity) {
                const gray = Math.random() * 255;
                data[i] = gray;
                data[i + 1] = gray;
                data[i + 2] = gray;
            }
        }
        ctx.putImageData(imageData, 0, 0);
    }

    // Add flicker
    const flicker = Math.random() * 0.2;
    ctx.fillStyle = `rgba(0, 0, 0, ${flicker})`;
    ctx.fillRect(0, 0, w, h);

    // Random screen offset
    if (Math.random() < 0.1) {
        const offsetX = (Math.random() - 0.5) * 10;
        const offsetY = (Math.random() - 0.5) * 5;
        ctx.fillStyle = `rgba(0, 0, 0, 0.1)`;
        ctx.fillRect(offsetX, offsetY, w, h);
    }
}

// ---- Particle effect state (cherry blossoms / snow) -------------------------
let petalParticles = [];
let snowParticles = [];

function initPetalParticles(w, h) {
    petalParticles = [];
    const count = 60;
    for (let i = 0; i < count; i++) {
        petalParticles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            size: 8 + Math.random() * 12,
            speedY: 0.6 + Math.random() * 1.6,
            speedX: (Math.random() - 0.5) * 1.2,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.06,
            sway: Math.random() * Math.PI * 2,
            alpha: 0.6 + Math.random() * 0.4
        });
    }
}

function petalEffect(ctx, w, h, time, options) {
    if (petalParticles.length === 0) initPetalParticles(w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    petalParticles.forEach(function (p) {
        p.sway += 0.02;
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.sway) * 0.6;
        p.rot += p.rotSpeed;
        if (p.y > h + 24) {
            p.y = -24;
            p.x = Math.random() * w;
        }
        if (p.x > w + 24) p.x = -24;
        if (p.x < -24) p.x = w + 24;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = options.color || 'rgba(255, 183, 197, 0.9)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size / 2, p.size, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
    ctx.restore();
}

function initSnowParticles(w, h) {
    snowParticles = [];
    const count = 120;
    for (let i = 0; i < count; i++) {
        snowParticles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 1 + Math.random() * 3,
            speedY: 0.4 + Math.random() * 1.2,
            drift: (Math.random() - 0.5) * 0.8,
            sway: Math.random() * Math.PI * 2
        });
    }
}

function snowEffect(ctx, w, h, time, options) {
    if (snowParticles.length === 0) initSnowParticles(w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.fillStyle = options.color || 'rgba(255, 255, 255, 0.9)';
    snowParticles.forEach(function (p) {
        p.sway += 0.03;
        p.y += p.speedY;
        p.x += p.drift + Math.sin(p.sway) * 0.5;
        if (p.y > h + 6) {
            p.y = -6;
            p.x = Math.random() * w;
        }
        if (p.x > w + 6) p.x = -6;
        if (p.x < -6) p.x = w + 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();
}

// =============================================================================
// TITLE SCREEN SYSTEM
// =============================================================================

/**
 * Displays the title screen with menu options
 * @param {Object} option - Title screen configuration
 * @param {string|Object} option.background - Background image URL or configuration object
 * @param {Array} option.menu - Array of menu button objects { name, function, position? }
 * @param {Object} option.menuPos - Optional menu container position { x, y }
 */
function showTitle(option) {
    // Remove existing title screen
    if (titleScreen) {
        titleScreen.remove();
        titleScreen = null;
    }

    gameState.isTitle = true;

    // Hide game interface
    const dialogWrapper = document.querySelector('.dialog-wrapper');
    const controlBar = document.querySelector('.control-bar');
    if (dialogWrapper) dialogWrapper.style.display = 'none';
    if (controlBar) controlBar.style.display = 'none';

    // Create title screen container
    titleScreen = document.createElement('div');
    titleScreen.className = 'title-screen';

    // Set background
    if (option.background) {
        if (typeof option.background === 'string') {
            titleScreen.style.backgroundImage = `url('${option.background}')`;
            titleScreen.style.backgroundSize = 'cover';
            titleScreen.style.backgroundPosition = 'center';
        } else if (typeof option.background === 'object') {
            const bg = option.background;
            if (bg.url) titleScreen.style.backgroundImage = `url('${bg.url}')`;
            if (bg.size) titleScreen.style.backgroundSize = bg.size;
            if (bg.position) titleScreen.style.backgroundPosition = bg.position;
            if (bg.repeat) titleScreen.style.backgroundRepeat = bg.repeat;
        }
    }

    // Create menu container
    const menuDiv = document.createElement('div');
    menuDiv.className = 'title-menu';

    // Check if any button has absolute positioning
    const hasPosition = option.menu && option.menu.some(item => item.position);
    if (hasPosition) {
        menuDiv.classList.add('absolute-mode');
    }

    // Set menu container position
    if (option.menuPos) {
        menuDiv.style.position = 'absolute';
        if (option.menuPos.x !== undefined) menuDiv.style.left = option.menuPos.x;
        if (option.menuPos.y !== undefined) menuDiv.style.top = option.menuPos.y;
        if (!hasPosition) {
            menuDiv.style.transform = 'translate(-50%, -50%)';
        }
    } else {
        // Default centered position
        menuDiv.style.position = 'absolute';
        menuDiv.style.left = '50%';
        menuDiv.style.top = '50%';
        menuDiv.style.transform = 'translate(-50%, -50%)';
    }

    // Add menu buttons
    if (option.menu && Array.isArray(option.menu)) {
        option.menu.forEach(item => {
            const btn = document.createElement('button');
            btn.className = 'title-menu-item';
            btn.textContent = item.name;

            if (item.function && typeof item.function === 'function') {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    item.function();
                });
            }

            // Set absolute position if provided
            if (hasPosition && item.position) {
                if (item.position.x !== undefined) btn.style.left = item.position.x;
                if (item.position.y !== undefined) btn.style.top = item.position.y;
            }

            menuDiv.appendChild(btn);
        });
    }

    titleScreen.appendChild(menuDiv);
    document.body.appendChild(titleScreen);
}

/**
 * Starts the game - resets all state and begins script execution
 */
function startGame() {
    // Remove title screen
    if (titleScreen) {
        titleScreen.remove();
        titleScreen = null;
    }
    gameState.isTitle = false;

    // Show game interface
    const dialogWrapper = document.querySelector('.dialog-wrapper');
    const controlBar = document.querySelector('.control-bar');
    if (dialogWrapper) {
        dialogWrapper.style.display = '';
        showDialogBox();
    }
    if (controlBar) {
        controlBar.style.display = '';
        controlBar.classList.remove('hidden');
    }

    // Stop all audio
    stopBgm();
    stopSnd();
    stopVoice();

    // Stop typewriter effect
    if (typingTimer) {
        clearTimeout(typingTimer);
        typingTimer = null;
    }
    isTyping = false;
    fullMessage = "";
    currentVoiceUrl = "";

    // Stop visual effects
    EffectEngine.stop();

    // Clear dialog content
    if (nameTag) nameTag.textContent = "";
    if (messageBox) messageBox.textContent = "";
    if (nextIndicator) {
        nextIndicator.style.opacity = '0';
        nextIndicator.textContent = '▼';
    }

    // Hide all characters
    document.querySelectorAll('.character').forEach(char => {
        char.style.opacity = '0';
    });

    // Reset game state
    currentInstruction = 0;
    waitingForClick = false;
    gameState.history = [];
    gameState.historyIndex = -1;
    gameState.skipMode = false;
    if (skipTimer) {
        clearTimeout(skipTimer);
        skipTimer = null;
    }

    // Start script execution
    executeNext();
}

// =============================================================================
// EXTENDED FEATURES (additive)
// Renders directly at the window size (no ratio scaling). The scene fills the
// visible window and adapts automatically on resize via the percentage-based
// layout plus the resize handler in createContent().
// =============================================================================

// ---- Runtime configuration (no design-space scaling) -----------------------
const config = {
    orientation: 'landscape',
    typeSpeed: 50,            // typewriter delay in ms (configurable in settings)
    skipUnread: false,
    globalCharScale: 1.0      // default per-character scale multiplier
};

// ---- Extended runtime state -------------------------------------------------
const variables = {};                 // user-defined variables
const switchesState = {};             // user-defined on/off switches
let worldEl = null;                   // .world wrapper (for camera/lens)
let lensTransform = {tx: 0, ty: 0, scale: 1, rot: 0};
const charScaleMap = {};              // per-character scale overrides
let screenLayerEl = null;             // 全屏页面/菜单容器（openScreen/closeScreen 使用）
// Full-screen page/menu container (used by openScreen/closeScreen)
let hudLayerEl = null;               // 常驻自定义 HUD 容器（setCustomUI 使用，独立于页面层）
// Persistent custom HUD container (used by setCustomUI, separate from the page layer)
const customUIElements = [];
let videoOverlayEl = null;
const preloadPromises = [];
const engineBgMovableState = {movable: false, x: 0, y: 0};

// ---- Initialization ---------------------------------------------------------
function initExtendedFeatures() {
    buildScreenLayer();
    worldEl = document.querySelector('.world');
    applyCamera();
    applyBgTransform();
}

// Maps the public regCharacter() helper (from scriptGen.js) to the engine's
// setCharacter(). The 2nd/3rd args (displayName, key) are metadata only.
function regCharacter(name, displayName, key, config) {
    setCharacter(name, config || {});
}

function buildScreenLayer() {
    if (screenLayerEl) return screenLayerEl;
    screenLayerEl = document.createElement('div');
    screenLayerEl.id = 'screen-layer';
    screenLayerEl.className = 'screen-layer';
    screenLayerEl.style.display = 'none';
    document.body.appendChild(screenLayerEl);
    return screenLayerEl;
}

// 构建常驻 HUD 层（独立于页面层，openScreen/closeScreen 不会清除它）
// Build the persistent HUD layer (independent of the page layer; openScreen/closeScreen won't clear it)
function buildHudLayer() {
    if (hudLayerEl) return hudLayerEl;
    hudLayerEl = document.createElement('div');
    hudLayerEl.id = 'hud-layer';
    hudLayerEl.className = 'hud-layer';
    hudLayerEl.style.display = 'none';
    document.body.appendChild(hudLayerEl);
    return hudLayerEl;
}

// ---- Variables & switches ---------------------------------------------------
// Tyrano 变量作用域：sf（永久，持久化到 localStorage）、f（临时）、tf（临时）。
// Tyrano variable scopes: sf (permanent, persisted), f (temporary), tf (temporary).
function engineSetValue(k, v) {
    if (typeof k === 'string' && k.startsWith('sf.')) {
        const key = k.slice(3);
        window.sf[key] = v;
        try {
            localStorage.setItem('valita_sf', JSON.stringify(window.sf));
        } catch (e) {
        }
        return;
    }
    if (typeof k === 'string' && k.startsWith('tf.')) {
        const key = k.slice(3);
        window.tf[key] = v;
        return;
    }
    if (typeof k === 'string' && k.startsWith('f.')) {
        const key = k.slice(2);
        window.f[key] = v;
        return;
    }
    variables[k] = v;
}

function getValue(k) {
    if (typeof k === 'string' && k.startsWith('sf.')) {
        const key = k.slice(3);
        return window.sf ? window.sf[key] : undefined;
    }
    if (typeof k === 'string' && k.startsWith('tf.')) {
        const key = k.slice(3);
        return window.tf ? window.tf[key] : undefined;
    }
    if (typeof k === 'string' && k.startsWith('f.')) {
        const key = k.slice(2);
        return window.f ? window.f[key] : undefined;
    }
    return variables[k];
}

function enginePushValue(k, v) {
    if (!Array.isArray(variables[k])) variables[k] = [];
    variables[k].push(v);
}

function engineSetSwitch(k, v) {
    switchesState[k] = !!v;
}

function getSwitch(k) {
    return !!switchesState[k];
}

// ---- Character scale / move / reset ----------------------------------------

/**
 * 缓动函数库 (Easing Functions) —— 供 moveChar 等动画使用
 */
const Easing = {
    easeInOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    easeInOutQuad: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    linear: (t) => t,
    easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
    easeInQuad: (t) => t * t
};

/**
 * 应用角色完整变换（位置 + 缩放合并到单一 transform）。
 * 位置保持写在 wrapper (left/top)，居中定位的 translateX(-50%) 与 scale 合并写入
 * 子元素 (.character-sprite / .character-img)，避免互相覆盖。
 * @param {HTMLElement} wrapper - .character 容器
 */
function applyCharTransform(wrapper) {
    if (!wrapper) return;
    const name = wrapper.dataset.characterName;
    if (!name) return;

    const scale = (charScaleMap[name] !== undefined) ? charScaleMap[name] : config.globalCharScale;
    const pos = wrapper.dataset.initialPosition || 'center';

    let transformStr = '';
    // 居中定位：wrapper 已 left:50%，子元素用 translateX(-50%) 居中
    if (pos === 'center' && !wrapper.dataset.customLeft) {
        transformStr += 'translateX(-50%) ';
    }
    // auto：不额外处理（位置由 chara_pos_mode 计算）
    // 4.1 反射（水平翻转）：在 scale 前插入 scaleX(-1)
    const reflect = wrapper.dataset.reflect;
    transformStr += 'scale(' + scale + ')';
    if (reflect === 'true') transformStr = 'scaleX(-1) ' + transformStr;

    const inner = wrapper.querySelector('.character-sprite') || wrapper.querySelector('.character-img');
    if (inner) inner.style.transform = transformStr;

    if (wrapper.dataset.customLeft) wrapper.style.left = wrapper.dataset.customLeft;
    if (wrapper.dataset.customTop) wrapper.style.top = wrapper.dataset.customTop;
}

function applyCharScale(charName) {
    if (!charName) return;
    const w = document.getElementById('char-' + charName.replace(/\s+/g, '_'));
    if (!w) return;
    applyCharTransform(w);
}

function engineSetCharScale(name, scale) {
    charScaleMap[name] = scale;
    applyCharScale(name);
}

function engineSetGlobalCharScale(scale) {
    if (scale === undefined) return;
    config.globalCharScale = scale;
    document.querySelectorAll('.character').forEach(function (w) {
        applyCharScale(w.dataset.characterName);
    });
}

function engineResetCharacterTransform(w) {
    if (!w) return;
    const pos = w.dataset.initialPosition || 'center';
    if (pos === 'left') {
        w.style.left = w.dataset.initialLeft || '10%';
        w.style.right = 'auto';
        w.style.transform = 'none';
    } else if (pos === 'right') {
        w.style.right = w.dataset.initialRight || '10%';
        w.style.left = 'auto';
        w.style.transform = 'none';
    } else {
        w.style.left = '50%';
        w.style.right = 'auto';
        w.style.transform = 'translateX(-50%)';
    }
    w.style.bottom = '0';
    w.style.opacity = '1';
}

function engineResetChar(name) {
    charScaleMap[name] = config.globalCharScale;
    const w = document.getElementById('char-' + name.replace(/\s+/g, '_'));
    engineResetCharacterTransform(w);
    applyCharTransform(w);
}

function engineMoveChar(name, option) {
    option = option || {};
    const w = document.getElementById('char-' + name.replace(/\s+/g, '_'));
    if (!w) return;

    // 预设位置（保留原有逻辑）
    if (option.position) {
        if (option.position === 'left') {
            w.style.left = '10%';
            w.style.right = 'auto';
            w.style.transform = 'none';
            w.dataset.initialPosition = 'left';
            w.dataset.initialLeft = '10%';
        } else if (option.position === 'right') {
            w.style.right = '10%';
            w.style.left = 'auto';
            w.style.transform = 'none';
            w.dataset.initialPosition = 'right';
            w.dataset.initialRight = '10%';
        } else {
            w.style.left = '50%';
            w.style.right = 'auto';
            w.style.transform = 'translateX(-50%)';
            w.dataset.initialPosition = 'center';
        }
    }
    if (option.x !== undefined) {
        w.style.left = option.x;
        w.dataset.customLeft = option.x;
    }
    if (option.y !== undefined) {
        w.style.bottom = option.y;
        w.dataset.customTop = option.y;
    }
    // 兼容 left/top 参数名（Tyrano chara_move）
    if (option.left !== undefined) {
        w.style.left = scaleCoord(option.left, true) + 'px';
        w.dataset.customLeft = option.left;
    }
    if (option.top !== undefined) {
        w.style.top = scaleCoord(option.top, false) + 'px';
        w.dataset.customTop = option.top;
    }
    w.style.opacity = '1';

    // 若指定时间则执行缓动移动（left/top + 可选 width/height）
    if (option.time || option.effect) {
        const p = moveCharWithEasing(name, option);
        if (option.wait === true) return p;
        return Promise.resolve();
    }
    applyCharTransform(w);
    return Promise.resolve();
}

/**
 * 执行缓动动画（requestAnimationFrame 线性插值）。
 * 支持 left / top / width / height 在 duration 内以指定缓动移动。
 * @param {string} name - 角色名
 * @param {Object} option - { left, top, width, height, time, effect, wait }
 * @returns {Promise} 动画结束的 Promise
 */
function moveCharWithEasing(name, option) {
    return new Promise((resolve) => {
        const wrapper = document.getElementById('char-' + name.replace(/\s+/g, '_'));
        if (!wrapper) return resolve();

        const duration = option.time || 1000;
        const startTime = performance.now();
        const easingFunc = Easing[option.effect] || Easing.linear;

        // 使用 getComputedStyle 获取像素值，避免百分比→数字错误
        const cs = getComputedStyle(wrapper);
        const startLeft = parseFloat(cs.left) || 0;
        const targetLeft = option.left !== undefined ? scaleCoord(option.left, true) : startLeft;
        const startTop = parseFloat(cs.top) || 0;
        const targetTop = option.top !== undefined ? scaleCoord(option.top, false) : startTop;
        const startWidth = wrapper.offsetWidth || 0;
        const targetWidth = option.width !== undefined ? parseFloat(option.width) : startWidth;
        const startHeight = wrapper.offsetHeight || 0;
        const targetHeight = option.height !== undefined ? parseFloat(option.height) : startHeight;

        function animateStep(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = easingFunc(progress);

            if (option.left !== undefined) wrapper.style.left = (startLeft + (targetLeft - startLeft) * eased) + 'px';
            if (option.top !== undefined) wrapper.style.top = (startTop + (targetTop - startTop) * eased) + 'px';
            if (option.width !== undefined) wrapper.style.width = (startWidth + (targetWidth - startWidth) * eased) + 'px';
            if (option.height !== undefined) wrapper.style.height = (startHeight + (targetHeight - startHeight) * eased) + 'px';

            if (progress < 1) {
                requestAnimationFrame(animateStep);
            } else {
                if (option.left !== undefined) wrapper.style.left = option.left;
                if (option.top !== undefined) wrapper.style.top = option.top;
                if (option.width !== undefined) wrapper.style.width = option.width;
                if (option.height !== undefined) wrapper.style.height = option.height;
                resolve();
            }
        }

        requestAnimationFrame(animateStep);
    });
}

/**
 * 高级角色震动（对应 tb_chara_shake）。
 * @param {string} name - 角色名
 * @param {Object} options - { direction:'x'|'y', count, swing, time }
 */
function shakeCharacter(name, options) {
    options = options || {};
    const wrapper = document.getElementById('char-' + name.replace(/\s+/g, '_'));
    if (!wrapper) return;
    const direction = options.direction || 'x';
    const count = options.count || 1;
    const swing = options.swing || 10;
    const duration = options.time || 400;
    const axis = direction.toUpperCase();

    const animName = 'valita-shake-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    const keyframes =
        '@keyframes ' + animName + ' {' +
        '0% { transform: translate' + axis + '(0); }' +
        '15% { transform: translate' + axis + '(' + swing + 'px); }' +
        '30% { transform: translate' + axis + '(-' + swing + 'px); }' +
        '45% { transform: translate' + axis + '(' + (swing / 1.5) + 'px); }' +
        '60% { transform: translate' + axis + '(-' + (swing / 1.5) + 'px); }' +
        '75% { transform: translate' + axis + '(' + (swing / 2) + 'px); }' +
        '100% { transform: translate' + axis + '(0); }' +
        '}';

    let styleEl = document.createElement('style');
    styleEl.textContent = keyframes;
    document.head.appendChild(styleEl);

    wrapper.style.animation = animName + ' ' + (duration / count) + 'ms ease-in-out ' + (count - 1) + ' ';
    // 重置以便重复触发
    wrapper.style.animation = 'none';
    void wrapper.offsetWidth;
    wrapper.style.animation = animName + ' ' + (duration / count) + 'ms ease-in-out ' + (count - 1) + ' forwards';

    const onEnd = () => {
        wrapper.style.animation = '';
        if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        wrapper.removeEventListener('animationend', onEnd);
    };
    wrapper.addEventListener('animationend', onEnd);
}

function engineShakeChar(name, option) {
    shakeCharacter(name, option || {});
}

// ---- Camera / lens (applied to .world) -------------------------------------
function applyCamera() {
    if (!worldEl) worldEl = document.querySelector('.world');
    if (!worldEl) return;
    const t = lensTransform;
    worldEl.style.transformOrigin = 'center center';
    worldEl.style.transform = 'translate(' + t.tx + 'px,' + t.ty + 'px) scale(' + t.scale + ') rotate(' + t.rot + 'deg)';
}

function engineCameraMove(option) {
    option = option || {};
    if (option.x !== undefined) lensTransform.tx = option.x;
    if (option.y !== undefined) lensTransform.ty = option.y;
    if (option.scale !== undefined) lensTransform.scale = option.scale;
    if (option.rot !== undefined) lensTransform.rot = option.rot;
    applyCamera();
}

function lensReset() {
    lensTransform = {tx: 0, ty: 0, scale: 1, rot: 0};
    applyCamera();
}

// ---- Movable background -----------------------------------------------------
function applyBgTransform() {
    ['background', 'background2'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.style.transform = 'translate(' + engineBgMovableState.x + 'px,' + engineBgMovableState.y + 'px)';
    });
}

function engineMoveBg(option) {
    option = option || {};
    if (option.x !== undefined) engineBgMovableState.x = option.x;
    if (option.y !== undefined) engineBgMovableState.y = option.y;
    applyBgTransform();
}

function engineBgMovable(enabled) {
    engineBgMovableState.movable = !!enabled;
    applyBgTransform();
}

function engineLensMoveBg(option) {
    engineMoveBg(option);
}

// ---- Video -----------------------------------------------------------------
function playVideo(option, onComplete) {
    option = option || {};
    var url = option.url || '';
    var resolvedUrl = resolveResourceUrl(url, ResourceConfig.videoPrefix);

    // OGV 格式直接使用 OGVPlayer 解码（npm ogv 包）
    if (/\.ogv$/i.test(url)) {
        try {
            var ogv = (window as any).ogvjs || (typeof require !== 'undefined' ? require('ogv') : null);
            if (ogv && ogv.OGVPlayer) {
                if (!ogv.OGVLoader.base) ogv.OGVLoader.base = 'node_modules/ogv/dist/';
                playOGV(resolvedUrl, option, ogv, function () {
                    if (typeof onComplete === 'function') onComplete();
                });
                return;
            }
        } catch (e) {
            console.warn('OGV.js not available, skipping:', e);
        }
        if (typeof onComplete === 'function') onComplete();
        return;
    }

    if (!videoOverlayEl) {
        videoOverlayEl = document.createElement('video');
        videoOverlayEl.id = 'video-overlay';
        videoOverlayEl.className = 'video-overlay';
        videoOverlayEl.style.cssText = 'position:fixed;inset:0;z-index:9000;display:none;cursor:pointer;background:#000;width:100vw;height:100vh;object-fit:cover;';
        document.body.appendChild(videoOverlayEl);
    }
    const v = videoOverlayEl;
    let vol = option.volume !== undefined ? option.volume : 1
    if (vol > 1) vol = vol / 100
    v.volume = vol;

    let finished = false;
    let videoTimeout = null;
    const finish = function () {
        if (finished) return;
        finished = true;
        if (videoTimeout) clearTimeout(videoTimeout);
        engineStopVideo();
        if (typeof onComplete === 'function') onComplete();
    };
    v.onended = finish;
    v.onerror = function () {
        console.warn('Video failed to load, closing overlay');
        finish();
    };
    v.onclick = function () {
        if (option.skip !== false) finish();
    };

    v.src = resolvedUrl;
    v.loop = !!option.loop;
    v.controls = false;
    v.muted = option.muted ? true : (!!gameState.isMuted);
    v.style.display = 'block';
    v.style.pointerEvents = 'auto';
    safePlay(v, true);
    videoTimeout = setTimeout(function () {
        if (!finished && v.currentTime === 0 && v.readyState < 3) {
            console.warn('Video autoplay timeout, skipping');
            finish();
        }
    }, 3000);
}

function engineStopVideo() {
    if (videoOverlayEl) {
        videoOverlayEl.pause();
        videoOverlayEl.style.display = 'none';
        videoOverlayEl.style.pointerEvents = 'none';
        videoOverlayEl.onended = null;
        videoOverlayEl.onerror = null;
        videoOverlayEl.onclick = null;
    }
    // 清理 OGV canvas
    var ogvCanvas = document.getElementById('ogv-canvas');
    if (ogvCanvas) { ogvCanvas.style.display = 'none'; ogvCanvas.onclick = null; }
}

/**
 * 使用 OGVPlayer 解码并播放 OGV 视频，音画同步由 OGVPlayer 内部处理。
 */
function playOGV(url, option, ogvModule, finish) {
    try {
        var player = new ogvModule.OGVPlayer();
        var canvas = document.getElementById('ogv-canvas');
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.id = 'ogv-canvas';
            canvas.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#000;cursor:pointer;width:100vw;height:100vh;object-fit:cover;';
            document.body.appendChild(canvas);
        }
        canvas.style.display = 'block';
        player.src = url;
        // 音量
        var vol = option.volume !== undefined ? option.volume : 1;
        if (vol > 1) vol = vol / 100;
        player.volume = vol;
        // 事件
        player.addEventListener('ended', function () {
            canvas.style.display = 'none';
            finish();
        });
        player.addEventListener('error', function () {
            canvas.style.display = 'none';
            finish();
        });
        // 点击跳过
        canvas.onclick = function () {
            if (option.skip !== false) {
                player.pause();
                canvas.style.display = 'none';
                finish();
            }
        };
        // 渲染帧到 canvas（OGVPlayer 内部处理音画同步）
        var renderFrame = function () {
            if (canvas.style.display === 'none') return;
            if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
                canvas.width = window.innerWidth;
                canvas.height = window.innerHeight;
            }
            var ctx = canvas.getContext('2d');
            if (player.currentFrame) {
                ctx.drawImage(player.currentFrame, 0, 0, canvas.width, canvas.height);
            }
            requestAnimationFrame(renderFrame);
        };
        renderFrame();
    } catch (e) {
        console.warn('OGVPlayer failed:', e);
        finish();
    }
}

// ---- Preload ---------------------------------------------------------------
function preloadAsset(url) {
    if (!url) return Promise.resolve();
    url = resolveResourceUrl(url, ResourceConfig.imagePrefix);
    return new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () {
            resolve(url);
        };
        img.onerror = function () {
            resolve(url);
        };
        img.src = url;
    });
}

function startPreload(urls) {
    if (!Array.isArray(urls)) return;
    urls.forEach(function (u) {
        preloadPromises.push(preloadAsset(u));
    });
}

/**
 * 资源预加载：
 * 1) 先加载「首屏资源」(first)，可 await 其完成后再开始游戏；
 * 2) 首屏完成后，后台持续加载「剩余资源」(rest)，不阻塞游戏。
 * @param {Array<string>} first - 首屏必须资源
 * @param {Array<string>} rest - 其余资源（后台加载）
 * @returns {Promise} 首屏资源加载完成的 Promise
 */
function preload(first, rest) {
    first = first || [];
    rest = rest || [];
    const load = function (list) {
        return Promise.all((list || []).map(function (u) {
            try {
                return preloadAsset(u);
            } catch (e) {
                return Promise.resolve();
            }
        }));
    };
    const firstP = load(first);
    firstP.then(function () {
        load(rest);
    });
    return firstP;
}

// ---- Custom UI / screens / pages -------------------------------------------
function engineSetCustomUI(html, option) {
    option = option || {};
    // 写入独立 HUD 层，避免被 openScreen/closeScreen 清空
    // Write into the independent HUD layer so it isn't wiped by openScreen/closeScreen
    buildHudLayer();
    if (typeof html === 'string') {
        hudLayerEl.innerHTML = html;
    } else if (html && html.nodeType) {
        hudLayerEl.innerHTML = '';
        hudLayerEl.appendChild(html);
    }
    hudLayerEl.style.display = 'block';
    // block=true 时该自定义 HUD 阻断对话推进（如全屏菜单）；默认不阻断
    // block=true makes this custom HUD block dialogue advancement (e.g. full-screen menu); default does not block
    hudLayerEl.dataset.blocking = (option.block === true) ? 'true' : 'false';
}

function registerPage(name, builder) {
    if (!window.__vePages) window.__vePages = {};
    window.__vePages[name] = builder;
}

function engineOpenScreen(name) {
    // 仅操作页面层（screen-layer），不会影响常驻 HUD 层（hud-layer）
    // Only operates on the page layer (screen-layer); does not affect the persistent HUD layer (hud-layer)
    buildScreenLayer();
    screenLayerEl.innerHTML = '';
    const builder = window.__vePages && window.__vePages[name];
    if (typeof builder === 'function') {
        const el = builder();
        if (el) screenLayerEl.appendChild(el);
    } else {
        const ph = document.createElement('div');
        ph.className = 'custom-screen';
        ph.textContent = String(name);
        screenLayerEl.appendChild(ph);
    }
    screenLayerEl.style.display = 'block';
}

function engineCloseScreen() {
    // 仅隐藏页面层，不触达 HUD 层
    // Only hides the page layer; does not touch the HUD layer
    if (screenLayerEl) screenLayerEl.style.display = 'none';
}

function isScreenOpen() {
    return !!(screenLayerEl && screenLayerEl.style.display !== 'none');
}

// ---- History rewind + voice replay -----------------------------------------
function playVoiceUrl(url) {
    if (url && !gameState.isMuted) playVoice(url);
}

function rewindToHistory(index) {
    if (index < 0 || index >= gameState.history.length) return;
    const item = gameState.history[index];
    updateNameTag(item.name);
    messageBox.textContent = item.text;
    fullMessage = item.text;
    currentVoiceUrl = item.voice || '';
    stopVoice();
    if (currentVoiceUrl && !gameState.isMuted) playVoice(currentVoiceUrl);
    if (item.scene) applyScene(item.scene);
    gameState.historyIndex = index;
    isTyping = false;
    if (typingTimer) {
        clearTimeout(typingTimer);
        typingTimer = null;
    }
    waitingForClick = true;
    nextIndicator.textContent = '▼';
    nextIndicator.style.opacity = '1';
    const panel = document.getElementById('history-panel');
    if (panel) panel.style.display = 'none';
}

// ---- Settings panel (enhanced) ---------------------------------------------
function openSettings() {
    let panel = document.getElementById('settings-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'settings-panel';
        panel.className = 'settings-panel';
        panel.innerHTML =
            '<div class="settings-box">' +
            '<h2 class="settings-title">设置</h2>' +
            '<label class="settings-row">BGM 音量 <input type="range" min="0" max="100" id="set-bgm" value="' + Math.round((gameState.bgmVolume !== undefined ? gameState.bgmVolume : 0.8) * 100) + '"></label>' +
            '<label class="settings-row">音效 音量 <input type="range" min="0" max="100" id="set-se" value="' + Math.round((gameState.sndVolume !== undefined ? gameState.sndVolume : 0.6) * 100) + '"></label>' +
            '<label class="settings-row">语音 音量 <input type="range" min="0" max="100" id="set-voice" value="' + Math.round((gameState.voiceVolume !== undefined ? gameState.voiceVolume : 1.0) * 100) + '"></label>' +
            '<label class="settings-row">文字 速度 <input type="range" min="0" max="100" id="set-speed" value="' + config.typeSpeed + '"></label>' +
            '<label class="settings-row"><span>静音</span> <input type="checkbox" id="set-mute"' + (gameState.isMuted ? ' checked' : '') + '></label>' +
            '<label class="settings-row"><span>跳过未读</span> <input type="checkbox" id="set-skip"' + (config.skipUnread ? ' checked' : '') + '></label>' +
            '<button class="settings-close" id="set-close">关闭</button>' +
            '</div>';
        document.body.appendChild(panel);

        const bgm = panel.querySelector('#set-bgm');
        const se = panel.querySelector('#set-se');
        const voice = panel.querySelector('#set-voice');
        const speed = panel.querySelector('#set-speed');
        const mute = panel.querySelector('#set-mute');
        const skip = panel.querySelector('#set-skip');

        bgm.addEventListener('input', function () {
            gameState.bgmVolume = bgm.value / 100;
        });
        se.addEventListener('input', function () {
            gameState.sndVolume = se.value / 100;
        });
        voice.addEventListener('input', function () {
            gameState.voiceVolume = voice.value / 100;
        });
        speed.addEventListener('input', function () {
            config.typeSpeed = parseInt(speed.value, 10);
        });
        mute.addEventListener('change', function () {
            gameState.isMuted = mute.checked;
            if (gameState.isMuted) {
                stopVoice();
                stopBgm();
            }
        });
        skip.addEventListener('change', function () {
            config.skipUnread = skip.checked;
        });

        panel.querySelector('#set-close').addEventListener('click', function () {
            panel.style.display = 'none';
        });
        panel.addEventListener('click', function (e) {
            if (e.target === panel) panel.style.display = 'none';
        });
    }
    panel.style.display = 'flex';
}

// ---- History panel (enhanced with rewind + voice) --------------------------
function showHistory() {
    let panel = document.getElementById('history-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'history-panel';
        panel.className = 'history-panel';
        document.body.appendChild(panel);
    }
    panel.innerHTML = '';

    const title = document.createElement('div');
    title.className = 'history-title';
    title.textContent = 'History';
    panel.appendChild(title);

    gameState.history.forEach(function (item, index) {
        const entry = document.createElement('div');
        entry.className = 'history-entry';
        entry.style.cursor = 'pointer';

        const time = document.createElement('span');
        time.className = 'history-time';
        time.textContent = new Date().toLocaleTimeString();

        const name = document.createElement('span');
        name.className = 'history-name';
        name.textContent = item.name || '';

        const text = document.createElement('span');
        text.className = 'history-text';
        text.textContent = item.text || '';

        entry.appendChild(time);
        entry.appendChild(name);
        entry.appendChild(text);

        if (item.voice) {
            const vbtn = document.createElement('button');
            vbtn.className = 'history-voice-btn';
            vbtn.textContent = '🔊';
            vbtn.addEventListener('click', function (e) {
                e.stopPropagation();
                playVoiceUrl(item.voice);
            });
            entry.appendChild(vbtn);
        }

        entry.addEventListener('click', function () {
            rewindToHistory(index);
        });
        panel.appendChild(entry);
    });

    const closeBtn = document.createElement('button');
    closeBtn.className = 'history-close';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', function () {
        panel.style.display = 'none';
    });
    panel.appendChild(closeBtn);

    panel.style.display = 'block';
}

// ---- Save / load (persist variables & switches) ----------------------------
function saveGame() {
    const saveData = {
        currentLine: currentLine,
        history: gameState.history,
        variables: variables,
        switches: switchesState
    };
    localStorage.setItem('valita_save', JSON.stringify(saveData));
    console.log('Game saved');
}

function loadGame() {
    const saveData = localStorage.getItem('valita_save');
    if (!saveData) {
        console.log('No save data found');
        return;
    }
    try {
        const data = JSON.parse(saveData);
        currentLine = data.currentLine;
        gameState.history = data.history || [];
        if (data.variables) Object.assign(variables, data.variables);
        if (data.switches) Object.assign(switchesState, data.switches);
        if (gameState.history.length > 0) {
            const lastEntry = gameState.history[gameState.history.length - 1];
            if (nameTag) nameTag.textContent = lastEntry.name;
            if (messageBox) messageBox.textContent = lastEntry.text;
        }
        console.log('Game loaded');
    } catch (e) {
        console.error('Failed to load game:', e);
    }
}

// ---- Public API -------------------------------------------------------------
window.ve = {
    config: config,
    setValue: engineSetValue, getValue: getValue, pushValue: enginePushValue,
    setSwitch: engineSetSwitch, getSwitch: getSwitch,
    setCharScale: engineSetCharScale, setGlobalCharScale: engineSetGlobalCharScale,
    moveChar: engineMoveChar, resetChar: engineResetChar,
    shakeChar: engineShakeChar,
    cameraMove: engineCameraMove, lensReset: lensReset,
    moveBg: engineMoveBg, bgMovable: engineBgMovable, lensMoveBg: engineLensMoveBg,
    playVideo: playVideo, stopVideo: engineStopVideo,
    preload: preload, preloadAsset: preloadAsset, startPreload: startPreload,
    setCustomUI: engineSetCustomUI, registerPage: registerPage,
    regCharacter: regCharacter,
    openScreen: engineOpenScreen, closeScreen: engineCloseScreen, isScreenOpen: isScreenOpen,
    openSettings: openSettings, showHistory: showHistory, say: showSayLine,
    rewindToHistory: rewindToHistory, replayVoice: replayVoice,
    saveGame: saveGame, loadGame: loadGame,
    applyCamera: applyCamera, applyBgTransform: applyBgTransform,
    // ---- 新增 API ----
    showMask: engineShowMask, hideMask: engineHideMask,
    playBgMovie: playBgMovie, stopBgMovie: stopBgMovie,
    quake: quakeScreen,
    playBgm: playBgm, stopBgm: stopBgm, playSnd: playSnd, stopSe: stopSe, playVoice: playVoice, stopVoice: stopVoice,
    jumpToLabel: jumpToLabel, evalCondition: evalCondition,
    unlockCG: unlockCG, openCG: openCGGallery, cgList: cgList,
    Easing: Easing, engineMoveCharWithEasing: moveCharWithEasing,
    // ---- v2.0 新增 API ----
    showChar: showCharacter, hideChar: hideCharacter, setCostume: setCharacterCostume,
    showStaticText: showStaticText, clearStaticText: clearStaticText,
    fadeSwapElement: fadeSwapElement,
    mtext: (text, opt) => showStaticText(text, opt), ptext: (text, opt) => showStaticText(text, opt),
    clearText: clearStaticText,
    returnCall: () => { /* 由 return 指令处理 */
    },
    // ---- v3.0 新增 API ----
    startCGSlideshow: startCGSlideshow,
    hideMenuButton: hideMenuButton, showMenuButton: showMenuButton,
    stopKeyconfig: stopKeyconfig, startKeyconfig: startKeyconfig,
    clearFix: clearFix, fixedButtons: fixedButtons,
    hideAllCharacters: hideAllCharacters,
    keyboardEnabled: () => keyboardEnabled,
    // ---- Tyrano 兼容：按钮 / 等待点击 ----
    button: (o) => createButton({options: o || {}}),
    glink: (o) => createGlinkButton({options: o || {}}),
    waitClick: () => {
        waitingForClick = true;
    },
    // ---- Tyrano 兼容：睡眠/唤醒（自定义页面）与跨文件跳转 ----
    sleepGame: engineSleepGame, awakeGame: engineAwakeGame,
    jumpToScenarioLabel: jumpToScenarioLabel, handleButtonAction: handleButtonAction,
    backToTitle: backToTitle, toggleFullscreen: toggleFullscreen,
    // ---- 脚本上下文管理 ----
    defineScript: defineScript, goScript: goScript,
    loadPage: loadPage, closePage: closePage,
    getActiveContext: () => activeContext,
    getContexts: () => scriptContexts,
    // ---- 字体 ----
    setCustomFont: setCustomFont,
};

// =============================================================================
// 全局函数暴露（供 IIFE 打包后 scriptGen / userscripts 访问）
// =============================================================================
(function() {
    var funcs = [
        // 脚本执行
        'executeNext', 'doNext', 'startGame', 'createContent', 'useDefaultUI',
        'executeInstruction', 'jumpToLabel', 'jumpToScenarioLabel',
        'loadExternalScenario', 'engineSleepGame', 'engineAwakeGame',
        'defineScript', 'goScript', 'closePage', 'loadPage', 'bindPageHooks',
        // 对话
        'showSayLine', 'showStaticText', 'clearStaticText',
        'showDialogBox', 'hideDialogBox', 'toggleDialogBox',
        'finishSayLine', 'updateNameTag',
        // 角色
        'setCharacter', 'showCharacter', 'hideCharacter', 'hideAllCharacters',
        'engineMoveChar', 'engineShakeChar', 'setCharacterCostume',
        'moveCharWithEasing', 'shakeCharacter', 'applyCharTransform',
        // 背景
        'loadBackground', 'loadNextBackground', 'switchBackgroundImage',
        'engineMoveBg', 'engineBgMovable', 'engineLensMoveBg',
        'showMask', 'hideMask', 'engineShowMask', 'engineHideMask', 'quakeScreen',
        'playBgMovie', 'stopBgMovie',
        // 音频
        'playBgm', 'stopBgm', 'playVoice', 'stopVoice', 'playSnd', 'stopSe', 'stopSnd',
        'replayVoice', 'toggleMute',
        // 视频
        'playVideo', 'engineStopVideo',
        // 按钮
        'createButton', 'createGlinkButton', 'handleButtonAction',
        'clearUiButtons', 'getOrCreateLayer', 'appendToLayer',
        'getOrCreateImageLayer', 'showEngineImage', 'freeEngineImage',
        // 条件/变量
        'evalCondition', 'evalExpr', 'resolveDynamic',
        'engineSetValue', 'getValue', 'enginePushValue', 'engineSetSwitch', 'getSwitch',
        // 特效
        'engineSetCharScale', 'engineSetGlobalCharScale', 'engineResetChar',
        'engineCameraMove', 'lensReset',
        'engineSetCustomUI', 'registerPage', 'engineOpenScreen', 'engineCloseScreen',
        'openCGGallery', 'unlockCG', 'startCGSlideshow',
        'hideMenuButton', 'showMenuButton', 'stopKeyconfig', 'startKeyconfig', 'clearFix',
        // 资源
        'preload', 'preloadAsset', 'startPreload',
        'saveGame', 'loadGame', 'openSettings', 'showHistory',
        'setCustomFont', 'loadFont',
        // 初始化
        'initPlugins', 'registerInstructionHandler',
        'initExtendedFeatures', 'buildScreenLayer', 'buildHudLayer',
        'loadLanguage', 'toggleControlBar',
        'captureScene', 'applyScene', 'applyCamera', 'applyBgTransform',
        // 类型检查
        'isAnyOverlayOpen', 'hideMessageWindow',
        // 工具
        'convertColor', 'scaleCoord', 'resolveResourceUrl', 'resolveFolderUrl', 'cleanLabelName',
        'safePlay', 'loadCSS', 'loadScript',
        'fadeSwapElement',
    ];
    var funcMap = {
        executeNext: executeNext, doNext: doNext, startGame: startGame, createContent: createContent, useDefaultUI: useDefaultUI,
        executeInstruction: executeInstruction, jumpToLabel: jumpToLabel, jumpToScenarioLabel: jumpToScenarioLabel,
        loadExternalScenario: loadExternalScenario, engineSleepGame: engineSleepGame, engineAwakeGame: engineAwakeGame,
        defineScript: defineScript, goScript: goScript, closePage: closePage, loadPage: loadPage, bindPageHooks: bindPageHooks,
        showSayLine: showSayLine, showStaticText: showStaticText, clearStaticText: clearStaticText,
        showDialogBox: showDialogBox, hideDialogBox: hideDialogBox, toggleDialogBox: toggleDialogBox,
        finishSayLine: finishSayLine, updateNameTag: updateNameTag,
        setCharacter: setCharacter, showCharacter: showCharacter, hideCharacter: hideCharacter, hideAllCharacters: hideAllCharacters,
        engineMoveChar: engineMoveChar, engineShakeChar: engineShakeChar, setCharacterCostume: setCharacterCostume,
        moveCharWithEasing: moveCharWithEasing, shakeCharacter: shakeCharacter, applyCharTransform: applyCharTransform,
        loadBackground: loadBackground, loadNextBackground: loadNextBackground, switchBackgroundImage: switchBackgroundImage,
        engineMoveBg: engineMoveBg, engineBgMovable: engineBgMovable, engineLensMoveBg: engineLensMoveBg,
        showMask: showMask, hideMask: hideMask, engineShowMask: engineShowMask, engineHideMask: engineHideMask, quakeScreen: quakeScreen,
        playBgMovie: playBgMovie, stopBgMovie: stopBgMovie,
        playBgm: playBgm, stopBgm: stopBgm, playVoice: playVoice, stopVoice: stopVoice, playSnd: playSnd, stopSe: stopSe, stopSnd: stopSnd,
        replayVoice: replayVoice, toggleMute: toggleMute,
        playVideo: playVideo, engineStopVideo: engineStopVideo,
        createButton: createButton, createGlinkButton: createGlinkButton, handleButtonAction: handleButtonAction,
        clearUiButtons: clearUiButtons, getOrCreateLayer: getOrCreateLayer, appendToLayer: appendToLayer,
        getOrCreateImageLayer: getOrCreateImageLayer, showEngineImage: showEngineImage, freeEngineImage: freeEngineImage,
        evalCondition: evalCondition, evalExpr: evalExpr, resolveDynamic: resolveDynamic,
        engineSetValue: engineSetValue, getValue: getValue, enginePushValue: enginePushValue, engineSetSwitch: engineSetSwitch, getSwitch: getSwitch,
        engineSetCharScale: engineSetCharScale, engineSetGlobalCharScale: engineSetGlobalCharScale, engineResetChar: engineResetChar,
        engineCameraMove: engineCameraMove, lensReset: lensReset,
        engineSetCustomUI: engineSetCustomUI, registerPage: registerPage, engineOpenScreen: engineOpenScreen, engineCloseScreen: engineCloseScreen,
        openCGGallery: openCGGallery, unlockCG: unlockCG, startCGSlideshow: startCGSlideshow,
        hideMenuButton: hideMenuButton, showMenuButton: showMenuButton, stopKeyconfig: stopKeyconfig, startKeyconfig: startKeyconfig, clearFix: clearFix,
        preload: preload, preloadAsset: preloadAsset, startPreload: startPreload,
        saveGame: saveGame, loadGame: loadGame, openSettings: openSettings, showHistory: showHistory,
        setCustomFont: setCustomFont, loadFont: loadFont,
        initPlugins: initPlugins, registerInstructionHandler: registerInstructionHandler,
        initExtendedFeatures: initExtendedFeatures, buildScreenLayer: buildScreenLayer, buildHudLayer: buildHudLayer,
        loadLanguage: loadLanguage, toggleControlBar: toggleControlBar,
        captureScene: captureScene, applyScene: applyScene, applyCamera: applyCamera, applyBgTransform: applyBgTransform,
        isAnyOverlayOpen: isAnyOverlayOpen, hideMessageWindow: hideMessageWindow,
        convertColor: convertColor, scaleCoord: scaleCoord, resolveResourceUrl: resolveResourceUrl, resolveFolderUrl: resolveFolderUrl, cleanLabelName: cleanLabelName,
        safePlay: safePlay, loadCSS: loadCSS, loadScript: loadScript,
        fadeSwapElement: fadeSwapElement,
    };
    funcs.forEach(function(name) {
        if (funcMap[name] !== undefined) window[name] = funcMap[name];
    });
    // 全局变量
    window.ResourceConfig = ResourceConfig;
    window.dataPrefix = dataPrefix;
    window.scenarioPrefix = scenarioPrefix;
    window.designWidth = designWidth;
    window.designHeight = designHeight;
    window.gameState = gameState;
    window.script = script;
    window.currentInstruction = currentInstruction;
    window.waitingForClick = waitingForClick;
    window.callStack = callStack;
    window.sleepStack = sleepStack;
    window.titleScenarioFile = titleScenarioFile;
    window.pluginList = pluginList;
    window.pluginHandlers = pluginHandlers;
    window.sf = sf;
    window.f = f;
    window.tf = tf;
    window.EffectEngine = EffectEngine;
    window.Easing = Easing;
    window.variables = variables;
    window.switchesState = switchesState;
    window.scriptContexts = scriptContexts;
    window.activeContext = activeContext;
    window.fixedButtons = fixedButtons;
    window.keyboardEnabled = keyboardEnabled;
    window.config = config;
    window.cgList = cgList;
    window.sndChannels = sndChannels;
    window.sndAudios = sndAudios;
    window.currentBgm = currentBgm;
    window.currentVoice = currentVoice;
    window.characterData = characterData;
    window.videoOverlayEl = videoOverlayEl;
    window.titleScreen = titleScreen;
    window.preloadPromises = preloadPromises;
    window.engineBgMovableState = engineBgMovableState;
})();
