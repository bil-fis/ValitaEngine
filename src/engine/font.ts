/**
 * font.ts — 字体系统
 */
export function loadFont(family: string, url: string): void {
    if (!family || !url) return;
    try {
        const style = document.createElement('style');
        style.textContent = "@font-face { font-family: '" + family + "'; src: url('" + url + "') format('truetype'); }";
        document.head.appendChild(style);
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
 * 设置自定义字体：生成唯一 class + !important 样式 + MutationObserver。
 */
export function setCustomFont(family: string, url: string): string {
    if (!family) return '';
    const className = 'cfnt_' + Math.random().toString(36).slice(2, 10);
    const style = document.createElement('style');
    style.textContent =
        (url ? "@font-face { font-family: '" + family + "'; src: url('" + url + "') format('truetype'); }\n" : '') +
        '.' + className + ' { font-family: "' + family + '" !important; }\n' +
        '.' + className + ' * { font-family: "' + family + '" !important; }';
    document.head.appendChild(style);

    const textSel = '.message, .name-tag, .static-text, .glink-button, .dialog-box, .title-screen, .title-menu, ' +
        '.settings-panel, .history-panel, .history-entry, .choice-btn, button, input, textarea, ' +
        '.control-bar, .qte-overlay';
    document.querySelectorAll(textSel).forEach(function (el) {
        el.classList.add(className);
    });
    document.body.classList.add(className);

    const observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
            m.addedNodes.forEach(function (node) {
                if (node.nodeType === 1) {
                    if ((node as HTMLElement).matches && (node as HTMLElement).matches(textSel)) (node as HTMLElement).classList.add(className);
                    if ((node as HTMLElement).querySelectorAll) (node as HTMLElement).querySelectorAll(textSel).forEach(function (c: any) { c.classList.add(className); });
                }
            });
        });
    });
    observer.observe(document.body, { childList: true, subtree: true });

    console.log('setCustomFont:', family, 'class:', className);
    return className;
}