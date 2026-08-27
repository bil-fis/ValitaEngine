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

function hideMessageWindow() {
    const msg = document.querySelector('.message-box, .message, .name-tag');
    if (msg) {
        const parent = msg.closest('.message-window, .message-area, .text-window');
        if (parent) parent.style.display = 'none';
        else msg.style.display = 'none';
    }
}

function initPlugins() {
    for (const plugin of pluginList) {
        loadScript(plugin.path, () => {
            console.log(`Plugin loaded: ${plugin.name}`);
        });
    }
}

function useDefaultUI() {
    loadCSS("engine/css/valita.main.css");
}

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

function unlockCG(id) {
    if (!id) return;
    gameState.cgUnlocked = gameState.cgUnlocked || {};
    gameState.cgUnlocked[id] = true;
    try {
        if (typeof saveSystem !== 'undefined' && saveSystem.saveFlag) saveSystem.saveFlag('cg_unlocked', gameState.cgUnlocked);
    } catch (e) {
    }
}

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

function quitGame() {
    // TODO: Implement quit functionality
    console.log('Quit not yet implemented');
}

function toggleControlBar() {
    const ctrlbar = document.getElementsByClassName('control-bar')[0];
    if (ctrlbar.classList.contains('hidden')) {
        ctrlbar.classList.remove('hidden');
    } else {
        ctrlbar.classList.add('hidden');
    }
}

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

function removeSndAudio(audio) {
    const idx = sndAudios.indexOf(audio);
    if (idx !== -1) sndAudios.splice(idx, 1);
}

function loadLanguage() {
    const userLang = navigator.language || 'zh-CN';
    loadLanguageViaScript(userLang);
}

function loadLanguageViaScript(langCode) {
    tryLoadScript(langCode)
        .catch(() => tryLoadScript(langCode.split('-')[0]))
        .catch(() => tryLoadScript('zh-CN'))
        .catch(() => {
            console.warn('All language files failed to load, using default text');
        });
}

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

function initExtendedFeatures() {
    buildScreenLayer();
    worldEl = document.querySelector('.world');
    applyCamera();
    applyBgTransform();
}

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

function buildHudLayer() {
    if (hudLayerEl) return hudLayerEl;
    hudLayerEl = document.createElement('div');
    hudLayerEl.id = 'hud-layer';
    hudLayerEl.className = 'hud-layer';
    hudLayerEl.style.display = 'none';
    document.body.appendChild(hudLayerEl);
    return hudLayerEl;
}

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

function applyBgTransform() {
    ['background', 'background2'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.style.transform = 'translate(' + engineBgMovableState.x + 'px,' + engineBgMovableState.y + 'px)';
    });
}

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
