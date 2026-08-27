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

function clearFix() {
    fixedButtons.forEach(btn => {
        if (btn.parentNode) btn.parentNode.removeChild(btn);
    });
    fixedButtons = [];
}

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

function freeEngineImage(ins) {
    ins = ins || {};
    const el = document.getElementById('image-layer-' + (ins.layer !== undefined ? ins.layer : '0'));
    if (el) el.innerHTML = '';
}

function clearUiButtons() {
    const uiLayer = document.getElementById('ui-layer');
    if (uiLayer) uiLayer.innerHTML = '';
    const fixLayer = document.getElementById('fix-layer');
    if (fixLayer) fixLayer.innerHTML = '';
}