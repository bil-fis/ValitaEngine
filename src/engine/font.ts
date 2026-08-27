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