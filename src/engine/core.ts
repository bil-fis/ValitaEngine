/**
 * core.ts — 引擎核心：DOM 创建、初始化、设置/存档、特效
 */
import { S, cfg, gameState, config, variables, switchesState, pluginList, pluginHandlers,
    characterData, cgList, sndChannels, sndAudios, scriptContexts, fixedButtons, Easing,
    EffectEngine, ResourceConfig, sf, f, tf, callStack, sleepStack, charScaleMap, preloadPromises } from './state';
import { loadCSS, loadScript, resolveResourceUrl, scaleCoord, convertColor, evalExpr, evalCondition,
    resolveDynamic, parseTjsConfig, safePlay, cleanLabelName, UI_OFFSET_X, UI_OFFSET_Y } from './utils';
import { setCustomFont, loadFont } from './font';
import { defineScript, goScript, closePage, loadPage } from './context';
import { executeNext, executeInstruction, jumpToScenarioLabel, backToTitle, toggleSkipMode, isAnyOverlayOpen } from './script';
import { showSayLine, finishSayLine, updateNameTag } from './dialogue';
import { playBgm, stopBgm, playVoice, stopVoice } from './audio';
import { playVideo, engineStopVideo } from './video';
import { loadBackground } from './background';
import { showMask, hideMask } from './mask';
import { clearUiButtons } from './button';
import { showCharacter, hideAllCharacters } from './character';
import { mountThemeComponent } from './theme';


export function bindTyranoKeys(cfg) {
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
                toggleSkipMode();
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
        // 仅在游戏场景内允许右键对话操作；标题屏及其他页面（isTitle / 各类 overlay 打开时）不显示对话框
        if (action === 'hidemessage' && !gameState.isTitle && !isAnyOverlayOpen()) {
            hideMessageWindow();
        }
        e.preventDefault();
    });
}

export function hideMessageWindow() {
    const msg = document.querySelector('.message-box, .message, .name-tag');
    if (msg) {
        const parent = msg.closest('.message-window, .message-area, .text-window');
        if (parent) parent.style.display = 'none';
        else msg.style.display = 'none';
    }
}

export async function loadTyranoConfig(url) {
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

export async function loadTyranoKeyConfig(url) {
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

export async function loadTyranoPluginMacros(name) {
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

export function initPlugins(): Promise<void> {
    // 依次加载插件，全部就绪后再 resolve，确保全局（如 KSConverter）在用户脚本运行前可用。
    const loads = pluginList.map((plugin: any) => new Promise<void>((resolve) => {
        const s = document.createElement('script');
        s.type = 'text/javascript';
        s.src = plugin.path + '?' + Date.now();
        s.onload = () => { console.log(`Plugin loaded: ${plugin.name}`); resolve(); };
        s.onerror = () => { console.warn(`Plugin load failed: ${plugin.path}`); resolve(); };
        document.body.appendChild(s);
    }));
    return Promise.all(loads).then(() => undefined);
}

export function useDefaultUI() {
    loadCSS("engine/css/valita.main.css");
}

export function registerInstructionHandler(type, handler) {
    if (typeof handler === 'function') {
        pluginHandlers[type] = handler;
    }
}

/**
 * 等比缩放舞台以铺满窗口（letterbox）：固定设计分辨率，按 min(宽比,高比) 缩放，
 * 居中留黑边。所有 UI 像素坐标均为设计分辨率，舞台 transform 仅做视觉缩放。
 * 设计分辨率取自 cfg.designWidth / cfg.designHeight（可被 engine.config 或主题覆盖）。
 */
export function fitStage() {
    const stage = S.stageEl;
    if (!stage) return;
    const dw = cfg.designWidth || 1280;
    const dh = cfg.designHeight || 720;
    stage.style.width = dw + 'px';
    stage.style.height = dh + 'px';
    const s = Math.min(window.innerWidth / dw, window.innerHeight / dh);
    stage.style.transform = 'scale(' + s + ')';
    stage.style.left = Math.max(0, Math.round((window.innerWidth - dw * s) / 2)) + 'px';
    stage.style.top = Math.max(0, Math.round((window.innerHeight - dh * s) / 2)) + 'px';
}

/**
 * 从 engine.config.json 读取设计分辨率（app.window），使「UI 自适应大小」可由配置指定。
 * best-effort：读取失败则保留默认 1280×720。
 */
export async function initConfig() {
    try {
        const r = await fetch('engine.config.json');
        if (!r.ok) return;
        const j = await r.json();
        if (j && j.app && j.app.window) {
            if (j.app.window.width) cfg.designWidth = j.app.window.width;
            if (j.app.window.height) cfg.designHeight = j.app.window.height;
        }
        // 主题选择 + 页面标题 + 留白颜色（由 engine.config.json 决定）
        if (j && j.app && j.app.theme) cfg.theme = j.app.theme;
        if (j && j.app && j.app.title) cfg.title = j.app.title;
        if (j && j.app && j.app.letterbox) cfg.letterbox = j.app.letterbox;
    } catch (e) {
        /* 保持默认设计分辨率 */
    }
}

export function createContent() {
    // ---- 自适应舞台：固定设计分辨率根容器，用 transform:scale 等比铺满窗口（letterbox）----
    // 所有引擎 UI（世界/对话框/控制栏/选项/历史/设置/标题/CG 等）均挂载到舞台内，
    // 因此随窗口缩放时像素坐标保持设计分辨率比例，立绘定位精确、背景不变形。
    const stage = document.createElement("div");
    stage.id = "valita-stage";
    document.body.appendChild(stage);
    S.stageEl = stage;

    // Main content container（处于舞台内，尺寸 = 设计分辨率）
    const content = document.createElement("div");
    content.classList.add("content-div");
    stage.appendChild(content);

    // 窗口尺寸变化时重排舞台缩放
    window.addEventListener("resize", fitStage);
    window.addEventListener("orientationchange", fitStage);
    fitStage();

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

    // 对话框 / 控制栏：先尝试挂载主题，失败则用引擎内置实现（向后兼容）
    const dialogWrapper = document.createElement("div");
    dialogWrapper.classList.add("dialog-wrapper");

    const controlBar = document.createElement("div");
    controlBar.classList.add("control-bar");

    const dialogThemed = mountThemeComponent('dialog', dialogWrapper);
    const ctrlThemed = mountThemeComponent('controlbar', controlBar);

    if (!dialogThemed) {
        // 引擎内置对话框结构（无主题时回退）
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
        dialogWrapper.appendChild(dialog);
    }

    if (!ctrlThemed) {
        // 引擎内置控制栏按钮（无主题时回退）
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
            const img = document.createElement('img');
            img.src = 'engine/img/controls/' + btn.id + '.png';
            img.alt = btn.text;
            button.appendChild(img);
            const textSpan = document.createElement('span');
            textSpan.classList.add('btn-text');
            textSpan.textContent = btn.text;
            button.appendChild(textSpan);
            button.addEventListener('click', function (e) {
                e.stopPropagation();
                handleControlButton(btn.id);
            });
            controlBar.appendChild(button);
        });
    }

    content.appendChild(dialogWrapper);
    content.appendChild(controlBar);

    // Store references to DOM elements
    S.nameTag = document.querySelector('.name-tag');
    S.messageBox = document.querySelector('.message');
    S.nextIndicator = document.querySelector('.next-indicator');

    // Click anywhere on screen advances dialogue, except interactive UI:
    // control bar, title screen, history panel, and choice options.
    document.addEventListener('click', function (e) {
        // 任何弹出/覆盖层打开时，点击不推进剧情
        if (isAnyOverlayOpen()) return;
        // A click while skipping cancels skip mode (does not advance)
        if (gameState.skipMode) {
            toggleSkipMode();
            return;
        }
        if (gameState.isTitle) return;
        if (gameState.awaitingChoice) return;
        if (e.target.closest('.control-bar')) return;
        if (e.target.closest('.title-screen')) return;
        if (e.target.closest('#history-panel')) return;
        if (e.target.closest('.choice-container')) return;
        // 有菜单按钮时，空白点击不推进（按钮自带处理）
        if (S.waitingForClick) {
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

export function startQTE(ins) {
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
    (S.stageEl || document.body).appendChild(overlay);

    if (o.time) {
        setTimeout(() => finish(false), o.time);
    }
}

export function showInputModal(ins) {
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
    (S.stageEl || document.body).appendChild(overlay);
    input.focus();
}

export function unlockCG(id) {
    if (!id) return;
    gameState.cgUnlocked = gameState.cgUnlocked || {};
    gameState.cgUnlocked[id] = true;
    try {
        if (typeof saveSystem !== 'undefined' && saveSystem.saveFlag) saveSystem.saveFlag('cg_unlocked', gameState.cgUnlocked);
    } catch (e) {
    }
}

export function openCGGallery() {
    const list = (typeof cgList !== 'undefined') ? cgList : [];
    const overlay = document.createElement('div');
    overlay.className = 'cg-gallery';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,0.9);overflow:auto;padding:24px;';

    const themed = mountThemeComponent('cg', overlay);
    const grid = overlay.querySelector('.cg-grid');
    const unlocked = gameState.cgUnlocked || {};

    if (themed && grid) {
        // 主题提供结构：装载到 .cg-grid（关闭按钮由主题 data-action="closeCG" 绑定）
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
                    const images = Array.isArray(cg.storage) ? cg.storage : [cg.storage];
                    startCGSlideshow(images);
                });
            }
            grid.appendChild(cell);
        });
    } else {
        // 回退：内置实现
        const title = document.createElement('div');
        title.textContent = 'CG 鉴赏';
        title.style.cssText = 'color:#fff;font-size:24px;text-align:center;margin-bottom:16px;';
        const grid2 = document.createElement('div');
        grid2.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;';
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
                    const images = Array.isArray(cg.storage) ? cg.storage : [cg.storage];
                    startCGSlideshow(images);
                });
            }
            grid2.appendChild(cell);
        });
        const close = document.createElement('div');
        close.textContent = '关闭';
        close.style.cssText = 'color:#fff;font-size:18px;text-align:center;margin-top:20px;cursor:pointer;';
        close.addEventListener('click', () => {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        });
        overlay.appendChild(title);
        overlay.appendChild(grid2);
        overlay.appendChild(close);
    }
    (S.stageEl || document.body).appendChild(overlay);
}

export function startCGSlideshow(images) {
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
    (S.stageEl || document.body).appendChild(overlay);
    showNext();
}

export function handleControlButton(action) {
    // Any manual control interaction cancels skip mode
    if (gameState.skipMode && action !== 'skip') {
        toggleSkipMode();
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

// —— 预留接口（no-op）：文档约定的自动模式 / 快速存读档入口 ——
export function toggleAutoMode(on?: boolean): void {
  // TODO: 自动模式（预留）
}
export function quickSaveGame(): void {
  // TODO: 快速存档（预留）
}
export function quickLoadGame(): void {
  // TODO: 快速读档（预留）
}

export function quitGame() {
    // TODO: Implement quit functionality
    console.log('Quit not yet implemented');
}

export function toggleControlBar() {
    const ctrlbar = document.getElementsByClassName('control-bar')[0];
    if (ctrlbar.classList.contains('hidden')) {
        ctrlbar.classList.remove('hidden');
    } else {
        ctrlbar.classList.add('hidden');
    }
}

export function loadLanguage() {
    const userLang = navigator.language || 'zh-CN';
    loadLanguageViaScript(userLang);
}

export function loadLanguageViaScript(langCode) {
    tryLoadScript(langCode)
        .catch(() => tryLoadScript(langCode.split('-')[0]))
        .catch(() => tryLoadScript('zh-CN'))
        .catch(() => {
            console.warn('All language files failed to load, using default text');
        });
}

export function tryLoadScript(langCode) {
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

export function updateButtonTexts(buttonsData) {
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

export function glitchEffect(ctx, w, h, time, options) {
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

export function distortionEffect(ctx, w, h, time, options) {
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

export function oldTVEffect(ctx, w, h, time, options) {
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

export function initPetalParticles(w, h) {
    S.petalParticles = [];
    const count = 60;
    for (let i = 0; i < count; i++) {
        S.petalParticles.push({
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

export function petalEffect(ctx, w, h, time, options) {
    if (S.petalParticles.length === 0) initPetalParticles(w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    S.petalParticles.forEach(function (p) {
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

export function initSnowParticles(w, h) {
    S.snowParticles = [];
    const count = 120;
    for (let i = 0; i < count; i++) {
        S.snowParticles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 1 + Math.random() * 3,
            speedY: 0.4 + Math.random() * 1.2,
            drift: (Math.random() - 0.5) * 0.8,
            sway: Math.random() * Math.PI * 2
        });
    }
}

export function snowEffect(ctx, w, h, time, options) {
    if (S.snowParticles.length === 0) initSnowParticles(w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.fillStyle = options.color || 'rgba(255, 255, 255, 0.9)';
    S.snowParticles.forEach(function (p) {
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

export function showTitle(option) {
    // Remove existing title screen
    if (S.titleScreen) {
        S.titleScreen.remove();
        S.titleScreen = null;
    }

    gameState.isTitle = true;

    // Hide game interface
    const dialogWrapper = document.querySelector('.dialog-wrapper');
    const controlBar = document.querySelector('.control-bar');
    if (dialogWrapper) dialogWrapper.style.display = 'none';
    if (controlBar) controlBar.style.display = 'none';

    // Create title screen container
    S.titleScreen = document.createElement('div');
    S.titleScreen.className = 'title-screen';

    // Set background
    if (option.background) {
        if (typeof option.background === 'string') {
            S.titleScreen.style.backgroundImage = `url('${option.background}')`;
            S.titleScreen.style.backgroundSize = '100% 100%';
            S.titleScreen.style.backgroundPosition = 'center';
        } else if (typeof option.background === 'object') {
            const bg = option.background;
            if (bg.url) S.titleScreen.style.backgroundImage = `url('${bg.url}')`;
            if (bg.size) S.titleScreen.style.backgroundSize = bg.size;
            if (bg.position) S.titleScreen.style.backgroundPosition = bg.position;
            if (bg.repeat) S.titleScreen.style.backgroundRepeat = bg.repeat;
        }
    }

    // 挂载主题（title.html 提供 .title-menu 结构）；无主题时回退到内置
    mountThemeComponent('title', S.titleScreen);
    let menuDiv = S.titleScreen.querySelector('.title-menu');
    if (!menuDiv) {
        menuDiv = document.createElement('div');
        menuDiv.className = 'title-menu';
    }
    menuDiv.innerHTML = '';

    // Check if any button has absolute positioning
    const hasPosition = option.menu && option.menu.some(item => item.position);
    if (hasPosition) {
        menuDiv.classList.add('absolute-mode');
    }

    // Set menu container position
    if (option.menuPos) {
        menuDiv.style.position = 'absolute';
        if (option.menuPos.x !== undefined) menuDiv.style.left = (typeof option.menuPos.x === 'number' ? scaleCoord(option.menuPos.x, true) + 'px' : option.menuPos.x);
        if (option.menuPos.y !== undefined) menuDiv.style.top = (typeof option.menuPos.y === 'number' ? scaleCoord(option.menuPos.y, false) + 'px' : option.menuPos.y);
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

    // 仅平移 UI 坐标系统（上下左右偏移），不影响尺寸/字体；背景不动：
    const uiOff = 'translate(' + UI_OFFSET_X + 'px,' + UI_OFFSET_Y + 'px)';
    menuDiv.style.transform = (hasPosition ? '' : menuDiv.style.transform + ' ') + uiOff;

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
                if (item.position.x !== undefined) btn.style.left = (typeof item.position.x === 'number' ? scaleCoord(item.position.x, true) + 'px' : item.position.x);
                if (item.position.y !== undefined) btn.style.top = (typeof item.position.y === 'number' ? scaleCoord(item.position.y, false) + 'px' : item.position.y);
            }

            menuDiv.appendChild(btn);
        });
    }

    if (!S.titleScreen.contains(menuDiv)) S.titleScreen.appendChild(menuDiv);
    (S.stageEl || document.body).appendChild(S.titleScreen);
}

export function startGame() {
    // Remove title screen
    if (S.titleScreen) {
        S.titleScreen.remove();
        S.titleScreen = null;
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
    if (S.typingTimer) {
        clearTimeout(S.typingTimer);
        S.typingTimer = null;
    }
    S.isTyping = false;
    S.fullMessage = "";
    S.currentVoiceUrl = "";

    // Stop visual effects
    EffectEngine.stop();

    // Clear dialog content
    if (S.nameTag) S.nameTag.textContent = "";
    if (S.messageBox) S.messageBox.textContent = "";
    if (S.nextIndicator) {
        S.nextIndicator.style.opacity = '0';
        S.nextIndicator.textContent = '▼';
    }

    // Hide all characters
    document.querySelectorAll('.character').forEach(char => {
        char.style.opacity = '0';
    });

    // Reset game state
    S.currentInstruction = 0;
    S.waitingForClick = false;
    gameState.history = [];
    gameState.historyIndex = -1;
    gameState.skipMode = false;

    // Start S.script execution
    executeNext();
}

export function initExtendedFeatures() {
    buildScreenLayer();
    S.worldEl = document.querySelector('.world');
    applyCamera();
    applyBgTransform();
}

export function regCharacter(name, displayName, key, config) {
    setCharacter(name, config || {});
}

export function buildScreenLayer() {
    if (S.screenLayerEl) return S.screenLayerEl;
    S.screenLayerEl = document.createElement('div');
    S.screenLayerEl.id = 'screen-layer';
    S.screenLayerEl.className = 'screen-layer';
    S.screenLayerEl.style.display = 'none';
    (S.stageEl || document.body).appendChild(S.screenLayerEl);
    return S.screenLayerEl;
}

export function buildHudLayer() {
    if (S.hudLayerEl) return S.hudLayerEl;
    S.hudLayerEl = document.createElement('div');
    S.hudLayerEl.id = 'hud-layer';
    S.hudLayerEl.className = 'hud-layer';
    S.hudLayerEl.style.display = 'none';
    (S.stageEl || document.body).appendChild(S.hudLayerEl);
    return S.hudLayerEl;
}

export function engineSetValue(k, v) {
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

export function getValue(k) {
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

export function enginePushValue(k, v) {
    if (!Array.isArray(variables[k])) variables[k] = [];
    variables[k].push(v);
}

export function engineSetSwitch(k, v) {
    switchesState[k] = !!v;
}

export function getSwitch(k) {
    return !!switchesState[k];
}

export function applyCamera() {
    if (!S.worldEl) S.worldEl = document.querySelector('.world');
    if (!S.worldEl) return;
    const t = S.lensTransform;
    S.worldEl.style.transformOrigin = 'center center';
    S.worldEl.style.transform = 'translate(' + t.tx + 'px,' + t.ty + 'px) scale(' + t.scale + ') rotate(' + t.rot + 'deg)';
}

export function engineCameraMove(option) {
    option = option || {};
    if (option.x !== undefined) S.lensTransform.tx = option.x;
    if (option.y !== undefined) S.lensTransform.ty = option.y;
    if (option.scale !== undefined) S.lensTransform.scale = option.scale;
    if (option.rot !== undefined) S.lensTransform.rot = option.rot;
    applyCamera();
}

export function lensReset() {
    S.lensTransform = {tx: 0, ty: 0, scale: 1, rot: 0};
    applyCamera();
}

export function preloadAsset(url) {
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

export function startPreload(urls) {
    if (!Array.isArray(urls)) return;
    urls.forEach(function (u) {
        preloadPromises.push(preloadAsset(u));
    });
}

export function preload(first, rest) {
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

export function engineSetCustomUI(html, option) {
    option = option || {};
    // 写入独立 HUD 层，避免被 openScreen/closeScreen 清空
    // Write into the independent HUD layer so it isn't wiped by openScreen/closeScreen
    buildHudLayer();
    if (typeof html === 'string') {
        S.hudLayerEl.innerHTML = html;
    } else if (html && html.nodeType) {
        S.hudLayerEl.innerHTML = '';
        S.hudLayerEl.appendChild(html);
    }
    S.hudLayerEl.style.display = 'block';
    // block=true 时该自定义 HUD 阻断对话推进（如全屏菜单）；默认不阻断
    // block=true makes this custom HUD block dialogue advancement (e.g. full-screen menu); default does not block
    S.hudLayerEl.dataset.blocking = (option.block === true) ? 'true' : 'false';
}

export function registerPage(name, builder) {
    if (!window.__vePages) window.__vePages = {};
    window.__vePages[name] = builder;
}

export function engineOpenScreen(name) {
    // 仅操作页面层（screen-layer），不会影响常驻 HUD 层（hud-layer）
    // Only operates on the page layer (screen-layer); does not affect the persistent HUD layer (hud-layer)
    buildScreenLayer();
    S.screenLayerEl.innerHTML = '';
    const builder = window.__vePages && window.__vePages[name];
    if (typeof builder === 'function') {
        const el = builder();
        if (el) S.screenLayerEl.appendChild(el);
    } else {
        const ph = document.createElement('div');
        ph.className = 'custom-screen';
        ph.textContent = String(name);
        S.screenLayerEl.appendChild(ph);
    }
    S.screenLayerEl.style.display = 'block';
}

export function engineCloseScreen() {
    // 仅隐藏页面层，不触达 HUD 层
    // Only hides the page layer; does not touch the HUD layer
    if (S.screenLayerEl) S.screenLayerEl.style.display = 'none';
}

export function isScreenOpen() {
    return !!(S.screenLayerEl && S.screenLayerEl.style.display !== 'none');
}

export function playVoiceUrl(url) {
    if (url && !gameState.isMuted) playVoice(url);
}

export function rewindToHistory(index) {
    if (index < 0 || index >= gameState.history.length) return;
    const item = gameState.history[index];
    updateNameTag(item.name);
    S.messageBox.textContent = item.text;
    S.fullMessage = item.text;
    S.currentVoiceUrl = item.voice || '';
    stopVoice();
    if (S.currentVoiceUrl && !gameState.isMuted) playVoice(S.currentVoiceUrl);
    if (item.scene) applyScene(item.scene);
    gameState.historyIndex = index;
    S.isTyping = false;
    if (S.typingTimer) {
        clearTimeout(S.typingTimer);
        S.typingTimer = null;
    }
    S.waitingForClick = true;
    S.nextIndicator.textContent = '▼';
    S.nextIndicator.style.opacity = '1';
    const panel = document.getElementById('history-panel');
    if (panel) panel.style.display = 'none';
}

export function openSettings() {
    let panel = document.getElementById('settings-panel');
    let built = false;
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'settings-panel';
        panel.className = 'settings-panel';
        (S.stageEl || document.body).appendChild(panel);
        built = true;
    }

    const themed = mountThemeComponent('settings', panel);
    if (!themed && built) {
        // 无主题：内置结构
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
    }

    // 绑定控件逻辑（赋值方式，重开不叠加监听）
    const bgm = panel.querySelector('#set-bgm');
    const se = panel.querySelector('#set-se');
    const voice = panel.querySelector('#set-voice');
    const speed = panel.querySelector('#set-speed');
    const mute = panel.querySelector('#set-mute');
    const skip = panel.querySelector('#set-skip');

    if (bgm) bgm.oninput = function () { gameState.bgmVolume = bgm.value / 100; };
    if (se) se.oninput = function () { gameState.sndVolume = se.value / 100; };
    if (voice) voice.oninput = function () { gameState.voiceVolume = voice.value / 100; };
    if (speed) speed.oninput = function () { config.typeSpeed = parseInt(speed.value, 10); };
    if (mute) mute.onchange = function () {
        gameState.isMuted = mute.checked;
        if (gameState.isMuted) { stopVoice(); stopBgm(); }
    };
    if (skip) skip.onchange = function () { config.skipUnread = skip.checked; };

    const closeBtn = panel.querySelector('#set-close');
    if (closeBtn) closeBtn.onclick = function () { panel.style.display = 'none'; };
    panel.onclick = function (e) { if (e.target === panel) panel.style.display = 'none'; };

    panel.style.display = 'flex';
}

export function showHistory() {
    let panel = document.getElementById('history-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'history-panel';
        panel.className = 'history-panel';
        (S.stageEl || document.body).appendChild(panel);
    }
    const themed = mountThemeComponent('history', panel);
    const list = themed ? panel.querySelector('.history-list') : null;

    const buildEntry = function (item: any, index: number) {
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
        return entry;
    };

    if (themed && list) {
        list.innerHTML = '';
        gameState.history.forEach(function (item, index) { list.appendChild(buildEntry(item, index)); });
    } else {
        // 回退：内置结构
        panel.innerHTML = '';
        const title = document.createElement('div');
        title.className = 'history-title';
        title.textContent = 'History';
        panel.appendChild(title);
        gameState.history.forEach(function (item, index) { panel.appendChild(buildEntry(item, index)); });
        const closeBtn = document.createElement('button');
        closeBtn.className = 'history-close';
        closeBtn.textContent = 'Close';
        closeBtn.addEventListener('click', function () { panel.style.display = 'none'; });
        panel.appendChild(closeBtn);
    }
    panel.style.display = 'block';
}

export function saveGame() {
    const saveData = {
        currentLine: S.currentLine,
        history: gameState.history,
        variables: variables,
        switches: switchesState
    };
    localStorage.setItem('valita_save', JSON.stringify(saveData));
    console.log('Game saved');
}

export function loadGame() {
    const saveData = localStorage.getItem('valita_save');
    if (!saveData) {
        console.log('No save data found');
        return;
    }
    try {
        const data = JSON.parse(saveData);
        S.currentLine = data.currentLine;
        gameState.history = data.history || [];
        if (data.variables) Object.assign(variables, data.variables);
        if (data.switches) Object.assign(switchesState, data.switches);
        if (gameState.history.length > 0) {
            const lastEntry = gameState.history[gameState.history.length - 1];
            if (S.nameTag) S.nameTag.textContent = lastEntry.name;
            if (S.messageBox) S.messageBox.textContent = lastEntry.text;
        }
        console.log('Game loaded');
    } catch (e) {
        console.error('Failed to load game:', e);
    }
}
