/**
 * button.ts — 按钮系统（button / glink / layer 管理）
 */
import { S } from './state';
import { scaleCoord, convertColor, resolveFolderUrl, cleanLabelName, UI_OFFSET_X, UI_OFFSET_Y } from './utils';

export function getOrCreateLayer(id: string): HTMLElement {
    let layer = document.getElementById(id);
    if (!layer) {
        layer = document.createElement('div');
        layer.id = id;
        layer.style.cssText = 'position:absolute;inset:0;z-index:600;pointer-events:none;';
        // 仅平移 UI 坐标系统（上下左右偏移），不影响尺寸/字体：
        layer.style.transform = 'translate(' + UI_OFFSET_X + 'px,' + UI_OFFSET_Y + 'px)';
        // 关键：UI 图层挂在 .world 内，与背景/角色共享同一坐标系与舞台变换
        // (camera/lens transform)，否则按钮坐标按 world.client* 单独换算会相对
        // 背景偏移。Tyrano 中按钮同样处于舞台层内。
        const parent = document.querySelector('.world') || document.querySelector('.content-div') || document.body;
        parent.appendChild(layer);
    }
    return layer;
}

export function getOrCreateImageLayer(layer: any): HTMLElement {
    const id = 'image-layer-' + (layer !== undefined ? layer : '0');
    let el = document.getElementById(id);
    if (!el) {
        el = document.createElement('div');
        el.id = id;
        el.style.cssText = 'position:absolute;inset:0;z-index:100;pointer-events:none;';
        // 仅平移 UI 坐标系统（上下左右偏移），不影响尺寸/字体：
        el.style.transform = 'translate(' + UI_OFFSET_X + 'px,' + UI_OFFSET_Y + 'px)';
        const parent = document.querySelector('.world') || document.querySelector('.content-div') || document.body;
        parent.appendChild(el);
    }
    return el;
}

export function showEngineImage(ins: any): any {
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

export function freeEngineImage(ins: any): void {
    ins = ins || {};
    const el = document.getElementById('image-layer-' + (ins.layer !== undefined ? ins.layer : '0'));
    if (el) el.innerHTML = '';
}

export function appendToLayer(el: HTMLElement, layerName: string): void {
    el.style.pointerEvents = 'auto';
    if (layerName === 'fix') {
        const fixLayer = getOrCreateLayer('fix-layer');
        fixLayer.appendChild(el);
        return;
    }
    const uiLayer = getOrCreateLayer('ui-layer');
    uiLayer.appendChild(el);
}

export function clearUiButtons(): void {
    const uiLayer = document.getElementById('ui-layer');
    if (uiLayer) uiLayer.innerHTML = '';
    const fixLayer = document.getElementById('fix-layer');
    if (fixLayer) fixLayer.innerHTML = '';
}

export function hideMenuButton(): void {
    const bar = document.querySelector('.control-bar');
    if (bar) bar.style.display = 'none';
}

export function showMenuButton(): void {
    const bar = document.querySelector('.control-bar');
    if (bar) bar.style.display = '';
}

export function stopKeyconfig(): void {
    S.keyboardEnabled = false;
}

export function startKeyconfig(): void {
    S.keyboardEnabled = true;
}

export function clearFix(): void {
    import('./state').then(m => {
        m.fixedButtons.forEach(btn => {
            if (btn.parentNode) btn.parentNode.removeChild(btn);
        });
        m.fixedButtons.length = 0;
    });
}

export function handleButtonAction(o: any): void {
    o = o || {};
    if (o.role) {
        switch (o.role) {
            case 'sleepgame':
                import('./script').then(m => m.engineSleepGame({ file: o.storage, label: o.target }));
                return;
            case 'save':
                import('./core').then(m => m.saveGame());
                return;
            case 'load':
                import('./core').then(m => m.loadGame());
                return;
            case 'title':
                import('./script').then(m => m.backToTitle());
                return;
            case 'menu':
                import('./core').then(m => { if (typeof m.openSettings === 'function') m.openSettings(); });
                return;
            case 'backlog':
                import('./core').then(m => { if (typeof m.showHistory === 'function') m.showHistory(); });
                return;
            case 'fullscreen':
                import('./script').then(m => m.toggleFullscreen());
                return;
            case 'skip':
                import('./script').then(m => m.toggleSkipMode());
                return;
            case 'auto':
                import('./script').then(m => { if (m.gameState.skipMode) m.toggleSkipMode(); });
                return;
            case 'window':
                const msg = document.querySelector('.message-box, .message, .name-tag');
                if (msg) {
                    const parent = msg.closest('.message-window, .message-area, .text-window');
                    if (parent) parent.style.display = 'none';
                    else (msg as HTMLElement).style.display = 'none';
                }
                return;
        }
    }
    if (o.storage) {
        import('./script').then(m => m.jumpToScenarioLabel(o.storage, o.target || ''));
    } else if (o.target) {
        import('./script').then(m => m.jumpToLabel(cleanLabelName(o.target)));
    }
}

export function createButton(ins: any): HTMLElement {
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

    if (enterUrl) {
        btn.addEventListener('mouseenter', () => { btn.src = enterUrl; });
        btn.addEventListener('mouseleave', () => { btn.src = baseUrl; });
    }
    if (activeUrl) {
        btn.addEventListener('mousedown', () => { btn.src = activeUrl; });
        btn.addEventListener('mouseup', () => { btn.src = enterUrl || baseUrl; });
    }
    if (o.hint) { btn.title = o.hint; btn.alt = o.hint; }

    if (o.fix === true || o.fix === 'true') {
        btn.dataset.fix = 'true';
        btn.classList.add('fix-layer');
        import('./state').then(m => m.fixedButtons.push(btn));
    }
    if (o.visible === false || o.visible === 'false') btn.style.display = 'none';

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (clickUrl) { btn.src = clickUrl; }
        handleButtonAction(o);
    });
    appendToLayer(btn, o.fix === true || o.fix === 'true' ? 'fix' : 'ui');
    return btn;
}

/**
 * 将按钮元素尺寸对齐到其图形（graphic/enterimg/...）的原始尺寸。
 * Tyrano 的 button/glink 以图形原始像素作为按钮盒子大小，文字居中于其中；
 * 注意 graphic 常常是 1x1 的透明占位图（如 blank.png），真正的可视尺寸在
 * enterimg/lig.png 上，因此取所有图形中的最大尺寸。未显式指定 width/height 时
 * 才用图形尺寸；显式指定则优先（并按设计分辨率缩放）。
 */
export function sizeButtonToGraphics(btn: HTMLElement, urls: string[], o: any): void {
    const useW = o.width !== undefined;
    const useH = o.height !== undefined;
    if (useW) btn.style.width = scaleCoord(o.width, true) + 'px';
    if (useH) btn.style.height = scaleCoord(o.height, false) + 'px';
    if (useW && useH) return;
    let maxW = 0, maxH = 0, pending = 0;
    urls.filter(Boolean).forEach((u) => {
        const img = new Image();
        pending++;
        img.onload = img.onerror = () => {
            if (img.naturalWidth > maxW) maxW = img.naturalWidth;
            if (img.naturalHeight > maxH) maxH = img.naturalHeight;
            if (--pending === 0) {
                if (!useW && maxW > 0) btn.style.width = scaleCoord(maxW, true) + 'px';
                if (!useH && maxH > 0) btn.style.height = scaleCoord(maxH, false) + 'px';
            }
        };
        img.src = u;
    });
}

export function createGlinkButton(ins: any): HTMLElement {
    const o = ins.options || {};
    const btn = document.createElement('div');
    btn.className = 'glink-button';
    const baseUrl = o.graphic ? resolveFolderUrl(o.graphic, 'image') : '';
    const enterUrl = o.enterimg ? resolveFolderUrl(o.enterimg, 'image') : '';
    const activeUrl = o.activeimg ? resolveFolderUrl(o.activeimg, 'image') : '';
    const clickUrl = o.clickimg ? resolveFolderUrl(o.clickimg, 'image') : '';

    btn.style.position = 'absolute';
    if (o.x === 'auto') {
        btn.style.left = '50%';
        btn.style.transform = 'translateX(-50%)';
    } else {
        btn.style.left = scaleCoord(o.x, true) + 'px';
    }
    btn.style.top = scaleCoord(o.y, false) + 'px';
    btn.style.cursor = 'pointer';
    btn.style.zIndex = '400';
    // 文字在按钮图形内居中（与 Tyrano 一致，避免文字只贴在左上角造成偏移）
    btn.style.display = 'flex';
    btn.style.alignItems = 'center';
    btn.style.justifyContent = 'center';
    btn.style.textAlign = 'center';
    btn.style.boxSizing = 'border-box';
    btn.style.lineHeight = 'normal';

    if (baseUrl) {
        btn.style.backgroundImage = 'url(' + baseUrl + ')';
        btn.style.backgroundRepeat = 'no-repeat';
        btn.style.backgroundPosition = 'center center';
        btn.style.backgroundSize = '100% 100%';
    }
    sizeButtonToGraphics(btn, [baseUrl, enterUrl, activeUrl, clickUrl], o);
    btn.textContent = o.text || '';
    if (o.size !== undefined) btn.style.fontSize = scaleCoord(o.size, false) + 'px';
    if (o.font_color) btn.style.color = convertColor(o.font_color);
    if (o.bold === true || o.bold === 'true') btn.style.fontWeight = 'bold';

    if (enterUrl) {
        btn.addEventListener('mouseenter', () => { btn.style.backgroundImage = 'url(' + enterUrl + ')'; });
        btn.addEventListener('mouseleave', () => { btn.style.backgroundImage = 'url(' + baseUrl + ')'; });
    }
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearUiButtons();
        handleButtonAction(o);
    });
    appendToLayer(btn, 'ui');
    return btn;
}