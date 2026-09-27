/**
 * character.ts — 角色系统
 */
import { S, characterData, charScaleMap, ResourceConfig, cfg, Easing, gameState, config } from './state';
import { resolveResourceUrl, scaleCoord, fadeSwapElement, resolveFolderUrl, cleanLabelName } from './utils';
import { executeNext } from './script';
import { mountThemeComponent } from './theme';


export function setCharacter(name, option) {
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

export function showCharacter(name, option) {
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

export function hideCharacter(name) {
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

export function hideAllCharacters(time, wait) {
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

// 切换表情（文档约定的 charFace）：等价于 showCharacter(name, { status: face })
export function charFace(name: string, face: string) {
  showCharacter(name, { status: face });
}

export function setCharacterCostume(name, costume) {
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

export function repositionCharacters() {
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

export function charaTalkAnim(name) {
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

export function applyCharaConfig(pm) {
    if (pm.time !== undefined) window.__charaTime = parseInt(pm.time);
    if (pm.effect !== undefined) window.__charaEffect = pm.effect;
    if (pm.pos_change_time !== undefined) window.__charaPosChangeTime = parseInt(pm.pos_change_time);
    if (pm.anim !== undefined) window.__charaAnim = pm.anim;
    if (pm.talk_anim !== undefined) window.__charaTalkAnim = pm.talk_anim;
    if (pm.talk_anim_time !== undefined) window.__charaTalkAnimTime = parseInt(pm.talk_anim_time);
    if (pm.talk_anim_value !== undefined) window.__charaTalkAnimValue = parseInt(pm.talk_anim_value);
}

export function engineResetCharacterPosition(charWrapper) {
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

export function animateCharacter(name, animation, options = {}) {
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

export function applyCharTransform(wrapper) {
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

export function engineMoveChar(name, option) {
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

export function moveCharWithEasing(name, option) {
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

export function shakeCharacter(name, options) {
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

export function engineShakeChar(name, option) {
    shakeCharacter(name, option || {});
}

export function renderChoices(options) {
    const existing = document.querySelector('.choice-container');
    if (existing) existing.remove();

    const container = document.createElement('div');
    container.className = 'choice-container';

    const themed = mountThemeComponent('choice', container);
    const list = themed ? container.querySelector('.choice-list') : null;
    const target = list || container;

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
                S.currentInstruction++;
                executeNext();
                return;
            }
            const targetIndex = S.script.findIndex(function (item) {
                return item.type === 'label' && item.name === opt.jump;
            });
            if (targetIndex !== -1) {
                S.currentInstruction = targetIndex + 1;
            } else {
                console.error('Choice target label not found:', opt.jump);
                S.currentInstruction++;
            }
            executeNext();
        });
        target.appendChild(btn);
    });

    (S.stageEl || document.body).appendChild(container);
}

export function captureScene() {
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

export function applyScene(scene) {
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

export function applyCharScale(charName) {
    if (!charName) return;
    const w = document.getElementById('char-' + charName.replace(/\s+/g, '_'));
    if (!w) return;
    applyCharTransform(w);
}

export function engineSetCharScale(name, scale) {
    charScaleMap[name] = scale;
    applyCharScale(name);
}

export function engineSetGlobalCharScale(scale) {
    if (scale === undefined) return;
    config.globalCharScale = scale;
    document.querySelectorAll('.character').forEach(function (w) {
        applyCharScale(w.dataset.characterName);
    });
}

export function engineResetCharacterTransform(w) {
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

export function engineResetChar(name) {
    charScaleMap[name] = config.globalCharScale;
    const w = document.getElementById('char-' + name.replace(/\s+/g, '_'));
    engineResetCharacterTransform(w);
    applyCharTransform(w);
}
