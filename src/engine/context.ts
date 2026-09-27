/**
 * context.ts — 多脚本上下文管理
 */
import { S, scriptContexts } from './state';
import { loadScript } from './utils';
import { executeNext } from './script';

export function defineScript(name: string, instructions: any[]): void {
    scriptContexts[name] = {
        script: instructions || [],
        index: 0,
        callStack: [],
        sleepStack: [],
        type: 'script',
        container: null,
        previous: null,
        onEnter: null,
        onLeave: null,
    };
    if (!S.activeContext) {
        S.activeContext = name;
        S.script = scriptContexts[name].script;
        S.currentInstruction = 0;
    }
}

export function goScript(name: string, label?: string): void {
    if (S.activeContext && scriptContexts[S.activeContext]) {
        const current = scriptContexts[S.activeContext];
        current.script = S.script;
        current.index = S.currentInstruction;
        if (current.onLeave) current.onLeave();
    }
    const ctx = scriptContexts[name];
    if (!ctx) { console.error('goScript: context not found:', name); return; }
    ctx.previous = S.activeContext;
    S.activeContext = name;
    S.script = ctx.script;
    S.currentInstruction = label
        ? S.script.findIndex((i: any) => i.type === 'label' && i.name === label) + 1
        : ctx.index;
    if (ctx.onEnter) ctx.onEnter();
    if (ctx.type === 'script' && S.script.length > 0) {
        executeNext();
    }
}

export function closePage(): void {
    const ctx = scriptContexts[S.activeContext as string];
    if (ctx && ctx.previous) {
        goScript(ctx.previous);
    }
}

export function loadPage(name: string, url: string, options?: any): void {
    options = options || {};
    scriptContexts[name] = {
        script: [],
        index: 0,
        callStack: [],
        sleepStack: [],
        type: 'html',
        container: null,
        previous: S.activeContext,
        onEnter: null,
        onLeave: null,
    };
    fetch(url).then(r => r.text()).then(html => {
        const ctx = scriptContexts[name];
        const container = document.createElement('div');
        container.id = 'page-' + name;
        container.style.cssText = 'position:fixed;inset:0;z-index:800;display:none;overflow:auto;';
        (S.stageEl || document.body).appendChild(container);

        let rendered = html;
        if (typeof (window as any).$ !== 'undefined' && (window as any).$.templates) {
            try {
                const tmpl = (window as any).$.templates(rendered);
                rendered = tmpl.render(options.data || {});
            } catch (e) { }
        }
        container.innerHTML = rendered;

        container.querySelectorAll('img[src]').forEach(function (img: any) {
            const src = img.getAttribute('src');
            if (src && src.indexOf('data/') === 0) {
                img.setAttribute('src', 'demo/out/' + src);
            }
        });

        ctx.container = container;
        ctx.onEnter = function () { container.style.display = 'block'; };
        ctx.onLeave = function () { container.style.display = 'none'; };

        container.querySelectorAll('script').forEach(function (s: any) {
            try { new Function(s.textContent)(); } catch (e) { }
        });
        bindPageHooks(container, name);
        if (options.onLoad) options.onLoad(container);
        console.log('loadPage: loaded', name, url);
    });
}

function bindPageHooks(container: HTMLElement, pageName: string): void {
    container.querySelectorAll('.menu_close').forEach(function (el: any) {
        el.addEventListener('click', function () { closePage(); });
    });
    container.querySelectorAll('.menu_save').forEach(function (el: any) {
        el.addEventListener('click', function () {
            if (typeof (window as any).saveGame === 'function') (window as any).saveGame();
            closePage();
        });
    });
    container.querySelectorAll('.menu_load').forEach(function (el: any) {
        el.addEventListener('click', function () {
            if (typeof (window as any).loadGame === 'function') (window as any).loadGame();
            closePage();
        });
    });
    container.querySelectorAll('.menu_back_title').forEach(function (el: any) {
        el.addEventListener('click', function () {
            if (typeof (window as any).backToTitle === 'function') (window as any).backToTitle();
        });
    });
    container.querySelectorAll('.save_list_item').forEach(function (el: any) {
        el.addEventListener('click', function () {
            if (pageName === 'load' && typeof (window as any).loadGame === 'function') (window as any).loadGame();
            else if (pageName === 'save' && typeof (window as any).saveGame === 'function') (window as any).saveGame();
            closePage();
        });
    });
}