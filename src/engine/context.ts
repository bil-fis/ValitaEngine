function defineScript(name, instructions) {
    scriptContexts[name] = {
        script: instructions || [],
        index: 0,
        callStack: [],
        sleepStack: [],
        type: 'script',
        container: null,
        previous: null,
        onEnter: null,
        onLeave: null
    };
    if (!activeContext) {
        activeContext = name;
        script = scriptContexts[name].script;
        currentInstruction = 0;
        callStack = [];
        sleepStack = [];
    }
}

function goScript(name, label) {
    // 保存当前上下文
    if (activeContext && scriptContexts[activeContext]) {
        const current = scriptContexts[activeContext];
        current.script = script;
        current.index = currentInstruction;
        current.callStack = callStack.slice();
        current.sleepStack = sleepStack.slice();
        if (current.onLeave) current.onLeave();
    }

    const ctx = scriptContexts[name];
    if (!ctx) {
        console.error('goScript: context not found:', name);
        return;
    }

    ctx.previous = activeContext;
    activeContext = name;
    script = ctx.script;
    currentInstruction = label
        ? script.findIndex(i => i.type === 'label' && i.name === label) + 1
        : ctx.index;
    callStack = ctx.callStack.slice();
    sleepStack = ctx.sleepStack.slice();
    waitingForClick = false;

    if (ctx.onEnter) ctx.onEnter();

    if (ctx.type === 'script' && script.length > 0) {
        executeNext();
    }
}

function closePage() {
    const ctx = scriptContexts[activeContext];
    if (ctx && ctx.previous) {
        goScript(ctx.previous);
    }
}

function loadPage(name, url, options) {
    options = options || {};
    // 创建上下文占位
    scriptContexts[name] = {
        script: [],
        index: 0,
        callStack: [],
        sleepStack: [],
        type: 'html',
        container: null,
        previous: activeContext,
        onEnter: null,
        onLeave: null
    };

    fetch(url).then(r => r.text()).then(html => {
        const ctx = scriptContexts[name];
        const container = document.createElement('div');
        container.id = 'page-' + name;
        container.style.cssText = 'position:fixed;inset:0;z-index:800;display:none;overflow:auto;';
        document.body.appendChild(container);

        // 渲染模板数据（JsRender 模板）
        let rendered = html;
        if (typeof $ !== 'undefined' && $.templates) {
            try {
                const tmpl = $.templates(rendered);
                rendered = tmpl.render(options.data || {});
            } catch (e) { /* 渲染失败则保留原始 HTML */
            }
        }
        container.innerHTML = rendered;

        // 修正 HTML 模板中的相对路径（data/ → demo/out/data/）
        container.querySelectorAll('img[src]').forEach(function (img) {
            var src = img.getAttribute('src');
            if (src && src.indexOf('data/') === 0) {
                img.setAttribute('src', 'demo/out/' + src);
            }
        });

        ctx.container = container;
        ctx.onEnter = function () {
            container.style.display = 'block';
        };
        ctx.onLeave = function () {
            container.style.display = 'none';
        };

        // 执行页面内 <script>
        container.querySelectorAll('script').forEach(function (s) {
            try {
                new Function(s.textContent)();
            } catch (e) {
            }
        });

        // 绑定 Tyrano 通用 CSS 钩子
        bindPageHooks(container, name);

        if (options.onLoad) options.onLoad(container);
        console.log('loadPage: loaded', name, url);
    });

    // 不自动切换，由调用方显式 goScript(name) 切换
}

function bindPageHooks(container, pageName) {
    // 关闭按钮
    container.querySelectorAll('.menu_close').forEach(function (el) {
        el.addEventListener('click', function () {
            closePage();
        });
    });
    // 存档按钮
    container.querySelectorAll('.menu_save').forEach(function (el) {
        el.addEventListener('click', function () {
            if (typeof saveGame === 'function') saveGame();
            closePage();
        });
    });
    // 读档按钮
    container.querySelectorAll('.menu_load').forEach(function (el) {
        el.addEventListener('click', function () {
            if (typeof loadGame === 'function') loadGame();
            closePage();
        });
    });
    // 回标题
    container.querySelectorAll('.menu_back_title').forEach(function (el) {
        el.addEventListener('click', function () {
            if (typeof backToTitle === 'function') backToTitle();
        });
    });
    // 存档槽点击（读档/存档）
    container.querySelectorAll('.save_list_item').forEach(function (el) {
        el.addEventListener('click', function () {
            var num = el.getAttribute('data-num');
            if (pageName === 'load' && typeof loadGame === 'function') loadGame();
            else if (pageName === 'save' && typeof saveGame === 'function') saveGame();
            closePage();
        });
    });
}