(async function () {
    // 资源路径前缀（按资源类型）
    // Resource path prefixes (per resource type)
    if (window.ResourceConfig) {
        window.ResourceConfig.bgPrefix = './demo/out/data/bgimage/';
        window.ResourceConfig.fgPrefix = './demo/out/data/fgimage/';
        window.ResourceConfig.bgmPrefix = './demo/out/data/bgm/';
        window.ResourceConfig.voicePrefix = './demo/out/data/sound/voice/';
        window.ResourceConfig.sndPrefix = './demo/out/data/sound/';
        window.ResourceConfig.videoPrefix = './demo/out/data/video/';
        window.ResourceConfig.imagePrefix = './demo/out/data/image/';
    }

    // 数据目录前缀（Config.tjs / KeyConfig.js / 字体等）
    window.dataPrefix = './demo/out/data/';

    // 跨文件场景目录前缀
    window.scenarioPrefix = 'demo/out/data/scenario/';

    // 主题插件 HTML 模板路径
    var themeHtmlPath = window.dataPrefix + 'others/plugin/theme_kopanda_16/html/';

    // 1. 加载 Tyrano 配置
    var cfg = await loadTyranoConfig();
    await loadTyranoKeyConfig();

    // 1b. 应用 Tyrano 字体
    if (cfg.userFace) {
        setCustomFont(cfg.userFace, dataPrefix + 'others/' + cfg.userFace + '.ttf');
    }

    // 2. 预加载系统 HTML 页面（存档/读档/菜单/回溯）
    loadPage('save', themeHtmlPath + 'save.html');
    loadPage('load', themeHtmlPath + 'load.html');
    loadPage('menu', themeHtmlPath + 'menu.html');
    loadPage('backlog', themeHtmlPath + 'backlog.html');

    // 3. 加载游戏主脚本（first.ks → title_screen → scene1 → ...）
    var resp = await fetch(scenarioPrefix + 'first.ks');
    var text = await resp.text();
    var result = KSConverter.toInstructions(text);
    defineScript('game', result.instructions);

    // 4. 启动游戏
    goScript('game');
})();