/**
 * script.ts — 脚本执行引擎
 */
import { S, scriptContexts, callStack, sleepStack, gameState, cfg, pluginHandlers, characterData, ResourceConfig } from './state';
import { evalCondition, evalExpr, resolveDynamic, cleanLabelName, scaleCoord, convertColor, resolveFolderUrl, resolveResourceUrl, loadScript } from './utils';
import { showSayLine, finishSayLine, showStaticText, clearStaticText, updateNameTag, showDialogBox, hideDialogBox, toggleDialogBox } from './dialogue';
import { showCharacter, hideCharacter, hideAllCharacters, engineMoveChar, engineShakeChar, animateCharacter, renderChoices, setCharacter } from './character';
import { loadBackground, playBgMovie, stopBgMovie } from './background';
import { playBgm, stopBgm, playVoice, playSnd, stopSe, toggleMute } from './audio';
import { playVideo, engineStopVideo } from './video';
import { showMask, hideMask, engineShowMask, engineHideMask, quakeScreen } from './mask';
import { createButton, createGlinkButton, clearUiButtons, hideMenuButton, showMenuButton, stopKeyconfig, startKeyconfig, clearFix, freeEngineImage, showEngineImage, getOrCreateLayer, getOrCreateImageLayer } from './button';
import { themeApi } from './themeApi';
import { goScript, closePage, loadPage } from './context';
import { setCustomFont, loadFont } from './font';


export function executeNext() {
    // Don't auto-advance if waiting for user click (after say instruction)
    if (S.waitingForClick) return;

    if (S.currentInstruction < S.script.length) {
        // Execute next instruction
        const ins = S.script[S.currentInstruction];
        executeInstruction(ins);
    } else {
        // 脚本结束：若有调用栈（call 加载的子脚本），自动返回调用点。
        // Script finished: if there's a call stack, auto-return to the caller.
        if (callStack.length) {
            const frame = callStack.pop();
            S.script = frame.script;
            S.currentInstruction = frame.index;
            executeNext();
            return;
        }
        // Script has finished
        console.log('Script execution complete');
        S.nextIndicator.textContent = 'END';
        S.nextIndicator.style.opacity = '1';
    }
}

export function executeInstruction(ins) {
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
            // 通知主题（UI 特效钩子）
            themeApi.events.emit('onDialog', ins.text, ins.name);
            S.waitingForClick = true;
            S.currentInstruction++;
            break;

        case 'waitClick':
            // 等待用户点击后推进（对应 Tyrano [s] 停止等待）
            // Block until user click (Tyrano [s] stop-wait).
            S.waitingForClick = true;
            S.currentInstruction++;
            break;

        case 'mtext': {
            // 静态文字（瞬时，可 wait 阻塞）
            const r = showStaticText(ins.text, ins.option || {});
            if (ins.option && ins.option.wait && r && typeof r.then === 'function') {
                r.then(() => {
                    S.currentInstruction++;
                    executeNext();
                });
            } else {
                S.currentInstruction++;
                executeNext();
            }
            break;
        }

        case 'ptext': {
            // 持久静态文字（不阻塞，不自动清除）
            showStaticText(ins.text, ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;
        }

        case 'clearText':
            // 清空所有静态文字 + UI 按钮
            clearStaticText();
            clearUiButtons();
            S.currentInstruction++;
            executeNext();
            break;

        case 'bg':
            // Load background image (layer 1) with optional transition
            loadBackground(ins.url, ins.option && ins.option.method, ins.option && ins.option.time);
            S.currentInstruction++;
            executeNext();
            break;

        case 'bgNext':
            // Load background image to next layer (for transitions)
            loadNextBackground(ins.url);
            S.currentInstruction++;
            executeNext();
            break;

        case 'bgSwitch':
            // Switch between background layers
            switchBackgroundImage();
            S.currentInstruction++;
            executeNext();
            break;

        case 'setCharacter':
            // Register character with available states
            setCharacter(ins.name, ins.options);
            S.currentInstruction++;
            executeNext();
            break;

        case 'setCostume':
            // Switch active costume of a layered character
            setCharacterCostume(ins.name, ins.costume);
            S.currentInstruction++;
            executeNext();
            break;

        case 'choice':
            // Branch / choice point. Presents options and waits for player input.
            // Skip mode stops here (we only auto-skip up to the next decision).
            gameState.awaitingChoice = true;
            gameState.skipMode = false;
            S.waitingForClick = false;
            renderChoices(ins.options);
            S.currentInstruction++;
            break;

        case 'charFace':
            // Change character expression
            showCharacter(ins.name, {status: ins.face, position: ins.position});
            S.currentInstruction++;
            executeNext();
            break;

        case 'showCharacter': {
            // Show character at specified position (支持 wait 阻塞)
            const p = showCharacter(ins.name, ins.option || {});
            if (ins.option && ins.option.wait === true && p && typeof p.then === 'function') {
                p.then(() => {
                    S.currentInstruction++;
                    executeNext();
                });
            } else {
                S.currentInstruction++;
                executeNext();
            }
            break;
        }

        case 'hideCharacter':
            // Hide character
            hideCharacter(ins.name);
            S.currentInstruction++;
            executeNext();
            break;

        case 'anim':
            // Play character animation
            animateCharacter(ins.name, ins.anim, {
                duration: ins.options?.duration,
                onComplete: function () {
                    S.currentInstruction++;
                    executeNext();
                }
            });
            break;

        case 'bgm':
            // Play background music (支持 fadein/time/volume/loop)
            playBgm(ins.url, ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'stopBgm':
            // Stop background music (支持 fadeout/time)
            stopBgm(ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'voice':
            // Play voice audio
            playVoice(ins.url);
            S.currentInstruction++;
            executeNext();
            break;

        case 'stopVoice':
            // Stop voice audio
            stopVoice();
            S.currentInstruction++;
            executeNext();
            break;

        case 'snd':
            // Play sound effect (支持 buf/volume/loop/fadein)
            playSnd(ins.url, ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'stopSnd':
            // Stop all sound effects
            stopSnd();
            S.currentInstruction++;
            executeNext();
            break;

        case 'stopSeCmd':
            // 停止指定声道或全部（对应 stopse buf=...，支持 fadeout/time）
            stopSe(ins.buf, ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'call': {
            // 调用外部脚本标签（保存返回点，支持跨文件与嵌套）
            // Call an external/same-file S.script label (keeps return point, cross-file + nested).
            const targetLabel = ins.label;
            if (ins.file) {
                // 跨文件调用：加载外部场景并跳转
                // Cross-file call: load the external scenario then jump.
                loadExternalScenario(ins.file).then(newInstrs => {
                    callStack.push({script: S.script, index: S.currentInstruction + 1});
                    S.script = newInstrs;
                    S.currentInstruction = S.script.findIndex(item => item.type === 'label' && item.name === targetLabel);
                    if (S.currentInstruction === -1) {
                        if (targetLabel) console.warn('call: label not found in external file:', ins.file, targetLabel);
                        S.currentInstruction = 0;
                    } else {
                        S.currentInstruction++;
                    }
                    executeNext();
                });
            } else {
                callStack.push({script: S.script, index: S.currentInstruction + 1});
                jumpToLabel(targetLabel);
            }
            break;
        }

        case 'return': {
            // 从 call 返回调用点（恢复脚本与指令指针，支持跨文件嵌套）
            // Return from call (restore S.script + instruction pointer, cross-file nested).
            if (callStack.length) {
                const frame = callStack.pop();
                S.script = frame.script;
                S.currentInstruction = frame.index;
            } else if (sleepStack.length) {
                // 子场景（sleepgame 页面）脚本末尾：等价 awakegame 恢复主流程。
                // Sub-scenario (sleepgame page) ended: resume the main flow.
                const frame = sleepStack.pop();
                S.script = frame.script;
                S.currentInstruction = frame.index;
            } else {
                console.warn('return: call stack empty');
                S.currentInstruction++;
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
            S.currentInstruction++;
            executeNext();
            break;

        case 'showload':
            loadGame();
            S.currentInstruction++;
            executeNext();
            break;

        case 'showsave':
            saveGame();
            S.currentInstruction++;
            executeNext();
            break;

        case 'showmenu':
            if (typeof openSettings === 'function') openSettings();
            S.currentInstruction++;
            executeNext();
            break;

        case 'showhistory':
            if (typeof showHistory === 'function') showHistory();
            S.currentInstruction++;
            executeNext();
            break;

        case 'backtitle':
            backToTitle();
            break;

        case 'effect':
            // Start visual effect
            EffectEngine.start(ins.effect, ins.options);
            S.currentInstruction++;
            executeNext();
            break;

        case 'stopEffect':
            // Stop visual effect
            EffectEngine.stop();
            S.currentInstruction++;
            executeNext();
            break;

        case 'wait':
            // Wait for specified duration
            setTimeout(function () {
                S.currentInstruction++;
                executeNext();
            }, ins.duration);
            break;

        case 'title':
            // Show title screen
            showTitle(ins.option);
            S.currentInstruction++;
            executeNext();
            break;

        case 'label': {
            // 节锚点。默认不自动进入该节（需显式 @jmp / @jump 切换）。
            // 例外：该节带 autoin（自动顺延进入），或它是脚本入口
            // （currentInstruction === 0，由 start/jump 触发，引擎内部 @if
            // 合成的透明标签也都带 autoin）。
            if (ins.autoin || S.currentInstruction === 0) {
                S.currentInstruction++;
                executeNext();
            } else {
                // 非 autoin 节边界：线性流在此终结，不自动进入该节。
                // 上一节已播放完毕，指示「END」，点击「下一步」不会进入该节。
                S.waitingForClick = false;
                if (S.nextIndicator) {
                    S.nextIndicator.textContent = 'END';
                    S.nextIndicator.style.opacity = '1';
                }
                // 防止自动快进在边界上死循环
                if (gameState.skipMode) {
                    gameState.skipMode = false;
                    if (typeof skipTimer !== 'undefined') skipTimer = null;
                }
            }
            break;
        }

        case 'jump':
            // 跳转到指定标签；ins.file 存在时为跨文件跳转（加载外部场景并替换脚本）
            // Jump to a label; cross-file jump when ins.file is present (load external scenario).
            if (ins.file) {
                // 跨文件跳转前显示遮罩，加载完成后淡出
                if (typeof showMask === 'function') showMask('#000000', 0);
                loadExternalScenario(ins.file).then(newInstrs => {
                    S.script = newInstrs;
                    if (typeof stopBgm === 'function') stopBgm();
                    if (typeof hideMask === 'function') hideMask(800);
                    const label = cleanLabelName(ins.label);
                    const ti = S.script.findIndex(item => item.type === 'label' && item.name === label);
                    if (ti !== -1) {
                        S.currentInstruction = ti + 1;
                    } else {
                        if (label) console.error('Label not found in external file:', ins.file, label);
                        S.currentInstruction = 0;
                    }
                    executeNext();
                });
            } else {
                const label = cleanLabelName(ins.label);
                const targetIndex = S.script.findIndex(item => item.type === 'label' && item.name === label);
                if (targetIndex !== -1) {
                    S.currentInstruction = targetIndex + 1;
                } else {
                    console.error('Label not found:', label);
                    S.currentInstruction++;
                }
                executeNext();
            }
            break;

        case 'setValue':
            engineSetValue(ins.key, ins.value);
            S.currentInstruction++;
            executeNext();
            break;

        case 'setSwitch':
            engineSetSwitch(ins.key, ins.value);
            S.currentInstruction++;
            executeNext();
            break;

        case 'pushValue':
            enginePushValue(ins.key, ins.value);
            S.currentInstruction++;
            executeNext();
            break;

        case 'moveChar': {
            const p = engineMoveChar(ins.name, ins.option || {});
            if (ins.option && ins.option.wait === true && p && typeof p.then === 'function') {
                p.then(() => {
                    S.currentInstruction++;
                    executeNext();
                });
            } else {
                S.currentInstruction++;
                executeNext();
            }
            break;
        }

        case 'setCharScale':
            engineSetCharScale(ins.name, ins.scale);
            S.currentInstruction++;
            executeNext();
            break;

        case 'setGlobalCharScale':
            engineSetGlobalCharScale(ins.scale);
            S.currentInstruction++;
            executeNext();
            break;

        case 'resetChar':
            engineResetChar(ins.name);
            S.currentInstruction++;
            executeNext();
            break;

        case 'moveBg':
            engineMoveBg(ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'bgMovable':
            engineBgMovable(ins.enabled);
            S.currentInstruction++;
            executeNext();
            break;

        case 'lensMoveBg':
            engineMoveBg(ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'cameraMove':
            engineCameraMove(ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'lens':
            if (ins.option && ins.option.reset) {
                lensReset();
            } else {
                engineCameraMove(ins.option || {});
            }
            S.currentInstruction++;
            executeNext();
            break;

        case 'video':
            // 视频阻塞播放：结束后（或点击跳过）才继续脚本
            // Blocking video: continue only after it ends (or is skipped).
            playVideo(ins.option || {}, function () {
                S.currentInstruction++;
                executeNext();
            });
            break;

        case 'stopVideo':
            engineStopVideo();
            S.currentInstruction++;
            executeNext();
            break;

        case 'setCustomUI':
            engineSetCustomUI(ins.html, ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'image':
            showEngineImage(ins);
            S.currentInstruction++;
            executeNext();
            break;

        case 'freeimage':
            freeEngineImage({layer: ins.layer, page: ins.page});
            S.currentInstruction++;
            executeNext();
            break;

        case 'freeelement':
            // 移除所有 data-name 匹配的静态文字元素（对应 Tyrano free name="xxx"）
            document.querySelectorAll('[data-name="' + (ins.name || '') + '"]').forEach(el => el.remove());
            S.currentInstruction++;
            executeNext();
            break;

        case 'openScreen':
            engineOpenScreen(ins.name);
            S.currentInstruction++;
            executeNext();
            break;

        case 'closeScreen':
            engineCloseScreen();
            S.currentInstruction++;
            executeNext();
            break;

        case 'regCharacter':
            // Characters are registered at S.script build time via window.ve.regCharacter,
            // so there is nothing to do during playback.
            S.currentInstruction++;
            executeNext();
            break;

        case 'registerPage':
            registerPage(ins.name, ins.builder);
            S.currentInstruction++;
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
                    const ti = S.script.findIndex(item => item.type === 'label' && item.name === ins.then.jump);
                    if (ti !== -1) S.currentInstruction = ti + 1;
                    else S.currentInstruction++;
                } else if (ins.then.exec) {
                    // 顺序执行下一条
                    S.currentInstruction++;
                } else {
                    S.currentInstruction++;
                }
            } else if (!condResult && ins.else) {
                if (ins.else.jump) {
                    const ei = S.script.findIndex(item => item.type === 'label' && item.name === ins.else.jump);
                    if (ei !== -1) S.currentInstruction = ei + 1;
                    else S.currentInstruction++;
                } else {
                    S.currentInstruction++;
                }
            } else {
                S.currentInstruction++;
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
            S.currentInstruction++;
            executeNext();
            break;

        // ---- Mask / quake / shake / bgmovie (新增) ----
        case 'mask':
            engineShowMask(ins.color, ins.option);
            S.currentInstruction++;
            executeNext();
            break;

        case 'maskOff':
            engineHideMask(ins.option);
            S.currentInstruction++;
            executeNext();
            break;

        case 'quake':
            quakeScreen(ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'shakeChar':
            engineShakeChar(ins.name, ins.option);
            S.currentInstruction++;
            executeNext();
            break;

        case 'bgmovie':
            playBgMovie(ins.url, ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        case 'bgmovieOff':
            stopBgMovie(ins.option || {});
            S.currentInstruction++;
            executeNext();
            break;

        // ---- Interaction: button / qte / input / cg (新增) ----
        case 'button':
            createButton(ins);
            S.currentInstruction++;
            executeNext();
            break;

        case 'glink':
            // 图片 + 文字按钮（Tyrano glink），累积显示，点击跳转
            // Image + text button (Tyrano glink), accumulates, jumps on click.
            createGlinkButton(ins);
            S.currentInstruction++;
            executeNext();
            break;

        case 'qte':
            startQTE(ins);
            S.currentInstruction++;
            executeNext();
            break;

        case 'input':
            showInputModal(ins);
            S.currentInstruction++;
            executeNext();
            break;

        case 'unlockCG':
            unlockCG(ins.id);
            S.currentInstruction++;
            executeNext();
            break;

        case 'openCG':
            openCGGallery();
            S.currentInstruction++;
            executeNext();
            break;

        case 'plugin':
            // 异步加载 Tyrano 插件 init.ks 并注册宏（如 add_theme_button）
            // Asynchronously loads a Tyrano plugin init.ks and registers its macros.
            loadTyranoPluginMacros(ins.name).then(() => {
                S.currentInstruction++;
                executeNext();
            });
            break;

        case 'loadcss':
            loadCSS(ins.url);
            S.currentInstruction++;
            executeNext();
            break;

        case 'loadjs':
            loadScript(ins.url);
            S.currentInstruction++;
            executeNext();
            break;

        // ---- v3.0: 菜单/键盘/固定按钮/批量隐藏 ----
        case 'hidemenubutton':
            hideMenuButton();
            S.currentInstruction++;
            executeNext();
            break;

        case 'showmenubutton':
            showMenuButton();
            S.currentInstruction++;
            executeNext();
            break;

        case 'hidemessage':
            hideDialogBox();
            S.currentInstruction++;
            executeNext();
            break;

        case 'showmessage':
            showDialogBox();
            S.currentInstruction++;
            executeNext();
            break;

        case 'stopkeyconfig':
            stopKeyconfig();
            S.currentInstruction++;
            executeNext();
            break;

        case 'startkeyconfig':
            startKeyconfig();
            S.currentInstruction++;
            executeNext();
            break;

        case 'clearfix':
            clearFix();
            S.currentInstruction++;
            executeNext();
            break;

        case 'hideAllCharacters': {
            const p = hideAllCharacters(ins.time, ins.wait);
            if (ins.wait && p && typeof p.then === 'function') {
                p.then(() => {
                    S.currentInstruction++;
                    executeNext();
                });
            } else {
                S.currentInstruction++;
                executeNext();
            }
            break;
        }

        default:
            console.warn('Unknown instruction type:', ins.type);
            S.currentInstruction++;
            executeNext();
    }
}

export function isAnyOverlayOpen() {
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

export function doNext() {
    // 快进模式不检查覆盖层
    if (!gameState.skipMode && isAnyOverlayOpen()) return;
    if (gameState.awaitingChoice) return;

    if (S.isTyping) {
        // If typing in progress, show full text immediately
        if (S.typingTimer) clearTimeout(S.typingTimer);
        S.messageBox.textContent = S.fullMessage;
        S.isTyping = false;
        finishSayLine();
    } else if (S.waitingForClick) {
        // If waiting for click, check if in history browsing mode

        if (gameState.historyIndex !== -1 && gameState.historyIndex < gameState.history.length - 1) {
            // In history browsing mode - advance to next history entry
            gameState.historyIndex++;
            const nextHistory = gameState.history[gameState.historyIndex];

            updateNameTag(nextHistory.name);
            S.messageBox.textContent = nextHistory.text;
            S.fullMessage = nextHistory.text;
            S.currentVoiceUrl = nextHistory.voice || '';

            stopVoice();
            if (S.currentVoiceUrl && !gameState.isMuted) {
                playVoice(S.currentVoiceUrl);
            }

            // Restore the visual scene (backgrounds + characters) captured at this line
            applyScene(nextHistory.scene);

            S.isTyping = false;
            if (S.typingTimer) {
                clearTimeout(S.typingTimer);
                S.typingTimer = null;
            }

            S.waitingForClick = true;
            S.nextIndicator.textContent = '▼';
            S.nextIndicator.style.opacity = '1';
            return;
        }

        // Exit history browsing mode and continue S.script
        if (gameState.historyIndex !== -1) {
            gameState.historyIndex = -1;
            // Set instruction index to continue from where we left off
            if (gameState.history.length > 0) {
                S.currentInstruction = gameState.history[gameState.history.length - 1].instruction + 1;
            }
        }

        S.waitingForClick = false;
        executeNext();
    } else {
        // Not in waiting state - may be resuming after history navigation
        if (gameState.history.length > 0 && S.currentInstruction < S.script.length) {
            const nextIns = S.script[S.currentInstruction];
            if (nextIns) {
                executeInstruction(nextIns);
            }
        } else if (S.currentInstruction >= S.script.length) {
            console.log('Script has ended');
        } else {
            console.warn('doNext called but not in valid state');
        }
    }
}

export function jumpToLabel(label) {
    if (!label) return;
    const targetIndex = S.script.findIndex(item => item.type === 'label' && item.name === label);
    if (targetIndex !== -1) {
        S.currentInstruction = targetIndex + 1;
        S.waitingForClick = false;
        executeNext();
    } else {
        console.error('Label not found:', label);
    }
}

export function jumpToScenarioLabel(file, label) {
    label = cleanLabelName(label);
    if (!file) {
        jumpToLabel(label);
        return;
    }
    loadExternalScenario(file).then(newInstrs => {
        S.script = newInstrs;
        // 跨文件跳转时停止当前 BGM
        if (typeof stopBgm === 'function') stopBgm({fadeout: true, time: 500});
        const ti = label ? S.script.findIndex(item => item.type === 'label' && item.name === label) : 0;
        S.currentInstruction = ti !== -1 ? ti + 1 : 0;
        S.waitingForClick = false;
        executeNext();
    }).catch(() => {
        console.error('jumpToScenarioLabel failed:', file, label);
    });
}

export async function loadExternalScenario(file) {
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

export function engineSleepGame(opt) {
    opt = opt || {};
    if (!opt.file) {
        console.warn('sleepgame: missing file');
        return;
    }
    sleepStack.push({script: S.script, index: S.currentInstruction});
    jumpToScenarioLabel(opt.file, opt.label || '');
}

export function engineAwakeGame() {
    if (sleepStack.length) {
        const frame = sleepStack.pop();
        S.script = frame.script;
        S.currentInstruction = frame.index;
        executeNext();
    } else {
        console.warn('awakegame: sleep stack empty');
        S.currentInstruction++;
        executeNext();
    }
}

export function backToTitle() {
    jumpToScenarioLabel(titleScenarioFile, '');
}

export function toggleFullscreen() {
    if (document.fullscreenElement) {
        document.exitFullscreen && document.exitFullscreen();
    } else {
        document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    }
}

export function toggleSkipMode() {
    gameState.skipMode = !gameState.skipMode;
    console.log('Skip mode:', gameState.skipMode);

    if (gameState.skipMode) {
        // Complete current line if typing
        if (S.isTyping) {
            if (S.typingTimer) clearTimeout(S.typingTimer);
            S.messageBox.textContent = S.fullMessage;
            S.isTyping = false;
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

export function skipNext() {
    if (!gameState.skipMode) return;

    if (S.currentInstruction < S.script.length) {
        doNext();
    }

    // Stops when skip was cancelled (e.g. a choice was reached) or S.script ended
    if (gameState.skipMode && S.currentInstruction < S.script.length) {
        skipTimer = setTimeout(skipNext, 100);
    } else {
        gameState.skipMode = false;
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }
}

export function showPrevLine() {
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
        S.messageBox.textContent = prev.text;
        S.fullMessage = prev.text;
        S.currentVoiceUrl = prev.voice || '';

        stopVoice();
        if (S.currentVoiceUrl && !gameState.isMuted) {
            playVoice(S.currentVoiceUrl);
        }

        // Restore the visual scene (backgrounds + characters) captured at this line
        applyScene(prev.scene);

        S.isTyping = false;
        if (S.typingTimer) {
            clearTimeout(S.typingTimer);
            S.typingTimer = null;
        }

        S.waitingForClick = true;
        S.nextIndicator.textContent = '▼';
        S.nextIndicator.style.opacity = '1';
    } else {
        // At first history entry - clear dialog
        updateNameTag('');
        if (S.messageBox) S.messageBox.textContent = '';
        S.fullMessage = '';
        S.currentVoiceUrl = '';
        stopVoice();
        S.isTyping = false;
        if (S.typingTimer) {
            clearTimeout(S.typingTimer);
            S.typingTimer = null;
        }
        S.waitingForClick = false;
        gameState.historyIndex = -1;
        S.nextIndicator.style.opacity = '0';
    }
}
