// fix-imports.cjs — 为每个模块补齐跨模块 import + cfg/S 替换 + 特殊全局
const fs = require('fs');

// 函数名 → 所在模块
const FN_SRC = {};
function reg(mod, names) { names.forEach(n => FN_SRC[n] = mod); }
reg('./script', ['executeNext','executeInstruction','isAnyOverlayOpen','doNext','jumpToLabel','jumpToScenarioLabel','loadExternalScenario','engineSleepGame','engineAwakeGame','backToTitle','toggleFullscreen','toggleSkipMode','skipNext','showPrevLine']);
reg('./character', ['setCharacter','showCharacter','hideCharacter','hideAllCharacters','setCharacterCostume','repositionCharacters','charaTalkAnim','applyCharaConfig','engineResetCharacterPosition','animateCharacter','applyCharTransform','engineMoveChar','moveCharWithEasing','shakeCharacter','engineShakeChar','renderChoices','captureScene','applyScene','applyCharScale','engineSetCharScale','engineSetGlobalCharScale','engineResetCharacterTransform','engineResetChar']);
reg('./background', ['loadBackground','loadNextBackground','switchBackgroundImage','playBgMovie','stopBgMovie','engineMoveBg','engineBgMovable','engineLensMoveBg','applyBgTransform']);
reg('./audio', ['playBgm','stopBgm','playVoice','stopVoice','playSnd','stopSe','stopSnd','replayVoice','toggleMute','removeSndAudio']);
reg('./video', ['playVideo','engineStopVideo']);
reg('./mask', ['showMask','hideMask','engineShowMask','engineHideMask','quakeScreen']);
reg('./button', ['getOrCreateLayer','getOrCreateImageLayer','showEngineImage','freeEngineImage','appendToLayer','clearUiButtons','hideMenuButton','showMenuButton','stopKeyconfig','startKeyconfig','clearFix','handleButtonAction','createButton','createGlinkButton']);
reg('./dialogue', ['updateNameTag','showSayLine','finishSayLine','showStaticText','clearStaticText','showDialogBox','hideDialogBox','toggleDialogBox','resolveLayer']);
reg('./context', ['defineScript','goScript','closePage','loadPage','bindPageHooks']);
reg('./font', ['loadFont','setCustomFont']);
reg('./utils', ['resolveResourceUrl','scaleCoord','convertColor','resolveFolderUrl','cleanLabelName','safePlay','loadCSS','loadScript','fadeSwapElement','parseTjsConfig','evalExpr','resolveDynamic','evalCondition','unlockAudio']);
reg('./core', ['bindTyranoKeys','hideMessageWindow','loadTyranoConfig','loadTyranoKeyConfig','loadTyranoPluginMacros','initPlugins','useDefaultUI','registerInstructionHandler','createContent','startQTE','showInputModal','unlockCG','openCGGallery','startCGSlideshow','handleControlButton','quitGame','toggleControlBar','loadLanguage','loadLanguageViaScript','tryLoadScript','updateButtonTexts','glitchEffect','distortionEffect','oldTVEffect','initPetalParticles','petalEffect','initSnowParticles','snowEffect','showTitle','startGame','initExtendedFeatures','regCharacter','buildScreenLayer','buildHudLayer','engineSetValue','getValue','enginePushValue','engineSetSwitch','getSwitch','applyCamera','engineCameraMove','lensReset','preloadAsset','startPreload','preload','engineSetCustomUI','registerPage','engineOpenScreen','engineCloseScreen','isScreenOpen','playVoiceUrl','rewindToHistory','openSettings','showHistory','saveGame','loadGame']);

// 直接从 state 导出的对象/数组（可变引用）
const STATE_DIRECT = ['pluginList','pluginHandlers','callStack','sleepStack','scriptContexts','characterData','cgList','sndAudios','sndChannels','pendingAudios','fixedButtons','preloadPromises','sf','f','tf','ResourceConfig','gameState','config','variables','switchesState','Easing','engineBgMovableState','charScaleMap','EffectEngine'];
// state 的 S 对象属性
const S_VARS = ['script','currentInstruction','waitingForClick','currentLine','currentVoiceUrl','isTyping','typingTimer','fullMessage','currentBgm','currentVoice','audioUnlocked','videoOverlayEl','titleScreen','bgTimer','keyboardEnabled','activeContext','lensTransform','currentHistoryIndex','nameTag','messageBox','nextIndicator','effectCanvas','screenLayerEl','hudLayerEl','worldEl','petalParticles','snowParticles','skipTimer'];
// cfg 属性
const CFG_VARS = ['designWidth','designHeight','dataPrefix','scenarioPrefix','titleScenarioFile'];

function localNames(src) {
    const locals = new Set();
    for (const m of src.matchAll(/\b(?:function|const|let|var|class)\s+(\w+)/g)) locals.add(m[1]);
    for (const m of src.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)) locals.add(m[1]);
    // import 的名称
    for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from/g)) {
        m[1].split(',').forEach(p => { const n = p.trim().split(/\s+as\s+/).pop().trim(); if (n) locals.add(n); });
    }
    for (const m of src.matchAll(/import\s+\*\s+as\s+(\w+)/g)) locals.add(m[1]);
    for (const m of src.matchAll(/import\s+(\w+)\s+from/g)) locals.add(m[1]);
    return locals;
}
function funcParams(src) {
    const p = new Set();
    for (const m of src.matchAll(/function\s*\w*\s*\(([^)]*)\)/g)) m[1].split(',').forEach(x => { const n = x.trim().split(/[=\s]/)[0]; if (n) p.add(n); });
    for (const m of src.matchAll(/=>\s*\(([^)]*)\)/g)) m[1].split(',').forEach(x => { const n = x.trim().split(/[=\s]/)[0]; if (n) p.add(n); });
    return p;
}

function fixFile(path) {
    let src = fs.readFileSync(path, 'utf8');
    const selfName = './' + path.split('/').pop().replace(/\.ts$/, '');
    const locals = localNames(src);
    const params = funcParams(src);

    // 1) cfg 替换
    let needCfg = false;
    for (const v of CFG_VARS) {
        if (locals.has(v)) continue;
        const re = new RegExp('(?<![.\\w$])\\b' + v + '\\b(?![\\w$\'":])', 'g');
        if (re.test(src)) { needCfg = true; src = src.replace(re, 'cfg.' + v); }
    }
    // 2) S 替换
    let needS = false;
    for (const v of S_VARS) {
        if (locals.has(v) || params.has(v)) continue;
        const re = new RegExp('(?<![.\\w$])\\b' + v + '\\b(?![\\w$\'":])', 'g');
        if (re.test(src)) { needS = true; src = src.replace(re, 'S.' + v); }
    }

    // 3) 收集需要 import 的函数（按模块分组）与 state 直接量
    const needByMod = {};
    const needState = new Set();
    if (needS) needState.add('S');
    if (needCfg) needState.add('cfg');
    const allIdent = new Set();
    for (const m of src.matchAll(/\b([A-Za-z_$][\w$]*)\b/g)) allIdent.add(m[1]);
    const locals2 = localNames(src); // 重算（含 S/cfg）
    for (const id of allIdent) {
        if (locals2.has(id) || params.has(id)) continue;
        if (FN_SRC[id]) {
            const mod = FN_SRC[id];
            if (mod === selfName) continue;
            (needByMod[mod] = needByMod[mod] || new Set()).add(id);
        } else if (STATE_DIRECT.includes(id)) {
            needState.add(id);
        }
    }

    // 4) 合并/插入 import
    function mergeImport(modPath, names) {
        const arr = [...names];
        const re = new RegExp("import\\s*\\{([^}]*)\\}\\s*from\\s*'" + modPath.replace('/', '\\/') + "'");
        const m = src.match(re);
        if (m) {
            const existing = m[1].split(',').map(s => s.trim()).filter(Boolean);
            const merged = [...new Set([...existing, ...arr])];
            src = src.replace(re, "import { " + merged.join(', ') + " } from '" + modPath + "'");
        } else {
            // 插到最后一个 import 后，或文件头
            const imps = [...src.matchAll(/^import .*$/gm)];
            const insert = "import { " + arr.join(', ') + " } from '" + modPath + "';\n";
            if (imps.length) {
                const last = imps[imps.length - 1];
                const pos = last.index + last[0].length;
                src = src.slice(0, pos) + '\n' + insert + src.slice(pos);
            } else {
                src = insert + src;
            }
        }
    }
    if (needState.size) mergeImport('./state', needState);
    for (const mod of Object.keys(needByMod)) mergeImport(mod, needByMod[mod]);

    fs.writeFileSync(path, src, 'utf8');
    console.log(path + ' fixed: state=' + [...needState].join(',') + ' mods=' + Object.keys(needByMod).join(','));
}

['src/engine/audio.ts','src/engine/character.ts','src/engine/script.ts','src/engine/core.ts',
 'src/engine/dialogue.ts','src/engine/button.ts','src/engine/background.ts','src/engine/context.ts',
 'src/engine/mask.ts','src/engine/video.ts','src/engine/font.ts','src/engine/utils.ts'].forEach(f => {
    try { fixFile(f); } catch (e) { console.log('ERR ' + f + ':', e.message); }
});
