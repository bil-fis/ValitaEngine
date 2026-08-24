(async function() {
    // 资源路径前缀（按资源类型）
    // Resource path prefixes (per resource type)
    ResourceConfig = {
        bgPrefix: './demo/out/data/bgimage/',
        fgPrefix: './demo/out/data/fgimage/',
        bgmPrefix: './demo/out/data/bgm/',
        voicePrefix: './demo/out/data/sound/voice/',
        sndPrefix: './demo/out/data/sound/',
        videoPrefix: './demo/out/data/video/',
        imagePrefix: './demo/out/data/image/'
    }

    // 数据目录前缀（Config.tjs / KeyConfig.js / 字体等）
    // Data directory prefix (Config.tjs / KeyConfig.js / fonts).
    dataPrefix = './demo/out/data/';

    // 跨文件场景目录前缀（jump/call storage="xxx.ks" 会基于此加载）
    // Cross-file scenario directory prefix.
    scenarioPrefix = 'demo/out/data/scenario/';

    // 1. 加载 Tyrano 配置：设计分辨率、默认字号、默认字体（userFace）。
    // Load Tyrano config: design resolution, font size, default font.
    await loadTyranoConfig();

    // 2. 加载 KeyConfig.js：键盘/鼠标操作绑定。
    // Load KeyConfig.js: bind keyboard/mouse actions.
    await loadTyranoKeyConfig();

    // 3. 从游戏入口 first.ks 开始；引擎会通过跨文件 jump/call 动态加载
    // 系统脚本（builder.ks 等宏定义）与后续场景（title_screen.ks、scene1.ks…）。
    // Start from first.ks; the engine dynamically loads system scripts (macros)
    // and later scenarios via cross-file jump/call.
    const resp = await fetch(scenarioPrefix + 'first.ks');
    const text = await resp.text();
    const result = KSConverter.toInstructions(text);
    reset();
    result.instructions.forEach(ins => __add(ins));
    script = build();
    startGame()
})();
