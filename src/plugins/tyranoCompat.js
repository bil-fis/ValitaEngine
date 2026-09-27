/**
 * tyranoCompat.js — TyranoScript 兼容层插件
 * =============================================================================
 * 将 Tyrano 特有的运行时环境（sf/f/tf 变量、Config.tjs/KeyConfig.js 加载、
 * 键盘绑定、Tyrano 特有指令映射）注册到 Valita 引擎。
 *
 * 引擎通过 registerInstructionHandler(type, handler) 暴露插件注册机制，
 * 本插件在加载时注册所有 Tyrano 特有指令的处理器。
 *
 * 依赖：引擎 core（valita.main.js）、ksConverter.js（.ks 解析）
 * 注意：convertColor / scaleCoord / resolveFolderUrl / cleanLabelName /
 *        handleButtonAction / engineSleepGame / showEngineImage 等通用工具
 *       函数由引擎提供，本插件直接引用全局版本。
 * =============================================================================
 */
(function () {
    'use strict';

    // =========================================================================
    // 1. Tyrano 兼容变量（sf / f / tf）
    // =========================================================================
    window.sf = window.sf || {};
    window.f = window.f || {};
    window.tf = window.tf || {};

    // 从 localStorage 恢复永久变量 sf
    try {
        var savedSf = localStorage.getItem('valita_sf');
        if (savedSf) {
            var parsed = JSON.parse(savedSf);
            if (parsed && typeof parsed === 'object') Object.assign(window.sf, parsed);
        }
    } catch (e) {}

    // =========================================================================
    // 2. Tyrano 配置加载（Config.tjs / KeyConfig.js）
    // =========================================================================

    function parseTjsConfig(text) {
        var cfg = {};
        if (!text) return cfg;
        String(text).split(/\r?\n/).forEach(function (line) {
            var t = line.trim();
            if (!t || t[0] !== ';') return;
            var body = t.slice(1);
            var eq = body.indexOf('=');
            if (eq < 0) return;
            var key = body.slice(0, eq).trim();
            var val = body.slice(eq + 1).trim();
            if ((val[0] === '"' && val[val.length - 1] === '"') ||
                (val[0] === "'" && val[val.length - 1] === "'")) {
                val = val.slice(1, -1);
            }
            cfg[key] = val;
        });
        return cfg;
    }

    async function loadTyranoConfig(url) {
        var target = url || (window.dataPrefix || './data/') + 'system/Config.tjs';
        try {
            var resp = await fetch(target);
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            var cfg = parseTjsConfig(await resp.text());
            if (cfg.scWidth)  window.designWidth  = parseInt(cfg.scWidth, 10)  || window.designWidth;
            if (cfg.scHeight) window.designHeight = parseInt(cfg.scHeight, 10) || window.designHeight;
            if (cfg.defaultFontSize) window.__tyranoDefaultFontSize = parseInt(cfg.defaultFontSize, 10);
            if (cfg.userFace) {
                window.__tyranoUserFace = cfg.userFace;
                var fontUrl = (window.dataPrefix || './data/') + 'others/' + cfg.userFace + '.ttf';
                try {
                    var style = document.createElement('style');
                    style.textContent = "@font-face { font-family: '" + cfg.userFace + "'; src: url('" + fontUrl + "') format('truetype'); }";
                    document.head.appendChild(style);
                } catch (e2) {}
            }
            window.__tyranoConfig = cfg;
            console.log('Tyrano Config loaded: scWidth=' + cfg.scWidth + ' scHeight=' + cfg.scHeight);
            return cfg;
        } catch (e) {
            console.warn('loadTyranoConfig failed:', e);
            return {};
        }
    }

    async function loadTyranoKeyConfig(url) {
        var target = url || (window.dataPrefix || './data/') + 'system/KeyConfig.js';
        try {
            var resp = await fetch(target);
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            var text = await resp.text();
            var cfg = null;
            try {
                var fn = new Function('window', text + '\n;return typeof __tyrano_key_config !== "undefined" ? __tyrano_key_config : null;');
                cfg = fn(window);
            } catch (e2) {}
            window.__tyranoKeyConfig = cfg || null;
            bindTyranoKeys(cfg);
            return cfg;
        } catch (e) {
            console.warn('loadTyranoKeyConfig failed:', e);
            return null;
        }
    }

    function bindTyranoKeys(cfg) {
        if (!cfg) return;
        var keyMap = cfg.key || {};
        document.addEventListener('keydown', function (e) {
            var action = keyMap[String(e.keyCode)];
            if (!action) return;
            if (typeof action === 'function') { try { action(); } catch (err) {} return; }
            switch (action) {
                case 'next':
                    if (typeof doNext === 'function') doNext();
                    break;
                case 'hidemessage':
                    if (typeof toggleDialogBox === 'function') toggleDialogBox();
                    break;
                case 'skip':
                    if (typeof gameState !== 'undefined') gameState.skipMode = !gameState.skipMode;
                    break;
                case 'menu':
                    if (typeof openSettings === 'function') openSettings();
                    break;
            }
        });
        var mouseMap = cfg.mouse || {};
        document.addEventListener('contextmenu', function (e) {
            if (mouseMap['right'] === 'hidemessage' && typeof gameState !== 'undefined' && !gameState.isTitle) {
                if (typeof toggleDialogBox === 'function') toggleDialogBox();
            }
            e.preventDefault();
        });
    }

    // =========================================================================
    // 3. Tyrano 插件宏加载
    // =========================================================================

    async function loadTyranoPluginMacros(name) {
        if (!name) return;
        var path = (window.dataPrefix || './data/') + 'others/plugin/' + name + '/init.ks';
        try {
            var resp = await fetch(path);
            if (!resp.ok) { console.warn('loadTyranoPluginMacros: not found', name); return; }
            var text = await resp.text();
            if (typeof KSConverter !== 'undefined' && typeof KSConverter.registerMacros === 'function') {
                KSConverter.registerMacros(text);
                console.log('Tyrano plugin macros registered:', name);
            }
        } catch (e) {
            console.warn('loadTyranoPluginMacros failed:', name, e);
        }
    }

    // =========================================================================
    // 4. 注册 Tyrano 特有指令处理器
    //    引擎 switch-case 中已移除这些类型，由本插件接管。
    //    每个 handler 调用引擎原生函数，并自行推进 currentInstruction。
    // =========================================================================

    function Advance() { currentInstruction++; executeNext(); }

    // Tyrano BGM 别名 → 引擎原生 stopBgm / playBgm
    registerInstructionHandler('fadeoutbgm', function (ins) {
        if (typeof stopBgm === 'function') stopBgm(ins.option || { fadeout: true });
        Advance();
    });
    registerInstructionHandler('xchgbgm', function (ins) {
        if (typeof stopBgm === 'function') stopBgm({ fadeout: true });
        if (typeof playBgm === 'function') playBgm(ins.url, ins.option || {});
        Advance();
    });

    // Tyrano 背景视频停止别名
    registerInstructionHandler('stop_bgmovie', function (ins) {
        if (typeof stopBgMovie === 'function') stopBgMovie(ins.option || {});
        Advance();
    });

    // Tyrano 内置菜单 → 引擎原生 save/load/settings
    registerInstructionHandler('showload', function () {
        if (typeof goScript === 'function') goScript('load');
        else if (typeof loadGame === 'function') loadGame();
        Advance();
    });
    registerInstructionHandler('showsave', function () {
        if (typeof goScript === 'function') goScript('save');
        else if (typeof saveGame === 'function') saveGame();
        Advance();
    });
    registerInstructionHandler('showmenu', function () {
        if (typeof goScript === 'function') goScript('menu');
        else if (typeof openSettings === 'function') openSettings();
        Advance();
    });
    registerInstructionHandler('showhistory', function () {
        if (typeof goScript === 'function') goScript('backlog');
        else if (typeof showHistory === 'function') showHistory();
        Advance();
    });
    registerInstructionHandler('backtitle', function () {
        if (typeof backToTitle === 'function') backToTitle();
    });

    // Tyrano sleepgame / awakegame → 多脚本上下文 goScript / closePage
    registerInstructionHandler('sleepgame', function (ins) {
        if (typeof goScript === 'function') {
            goScript(ins.file || ins.label || 'sub', ins.label);
        } else if (typeof engineSleepGame === 'function') {
            engineSleepGame({ file: ins.file, label: ins.label });
        }
    });
    registerInstructionHandler('awakegame', function () {
        if (typeof closePage === 'function') {
            closePage();
        } else {
            Advance();
        }
    });

    // Tyrano 消息窗口显隐 → 引擎原生 showDialogBox / hideDialogBox
    registerInstructionHandler('hidemessage', function () {
        if (typeof hideDialogBox === 'function') hideDialogBox(); Advance();
    });
    registerInstructionHandler('showmessage', function () {
        if (typeof showDialogBox === 'function') showDialogBox(); Advance();
    });

    // Tyrano 图片图层 → 引擎原生 showEngineImage / freeEngineImage
    registerInstructionHandler('image', function (ins) {
        if (typeof showEngineImage === 'function') showEngineImage(ins); Advance();
    });
    registerInstructionHandler('freeimage', function (ins) {
        if (typeof freeEngineImage === 'function') freeEngineImage({ layer: ins.layer, page: ins.page }); Advance();
    });
    registerInstructionHandler('freeelement', function (ins) {
        document.querySelectorAll('[data-name="' + (ins.name || '') + '"]').forEach(function (el) { el.remove(); });
        Advance();
    });

    // Tyrano 插件系统
    registerInstructionHandler('plugin', function (ins) {
        loadTyranoPluginMacros(ins.name).then(function () { Advance(); });
    });
    registerInstructionHandler('loadcss', function (ins) {
        if (typeof loadCSS === 'function') loadCSS(ins.url); Advance();
    });
    registerInstructionHandler('loadjs', function (ins) {
        if (typeof loadScript === 'function') loadScript(ins.url); Advance();
    });

    // =========================================================================
    // 5. 暴露给 userscripts / 全局
    // =========================================================================
    window.loadTyranoConfig     = loadTyranoConfig;
    window.loadTyranoKeyConfig  = loadTyranoKeyConfig;
    window.loadTyranoPluginMacros = loadTyranoPluginMacros;

    console.log('tyranoCompat: TyranoScript compatibility layer loaded');
})();