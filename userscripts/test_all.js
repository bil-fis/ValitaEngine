// =============================================================================
// Valita Engine - 完整功能测试示例 (userscripts/test_all.js)
//
// 覆盖所有引擎功能：
//   标题 / 角色分层(身体+表情) / 表情切换 / 服装切换 / 对话+语音 / 选项+分支
//   特效(花瓣/雪) / 音频(BGM·音效·语音) / 变量·开关 / 角色缩放·移动·复位
//   背景平移·可拖拽·镜头背景 / 相机·镜头 / 视频 / 预加载
//   自定义界面(HTML)·自定义页面 / 设置面板 / 历史回溯 / 存档·读档 / 标签·跳转
//
// 运行方式：用浏览器打开 index.html → 点击「开始游戏」。
// 注意：音频(demo/audio)与视频(demo/video)素材若缺失会静默失败，不影响流程。
// =============================================================================

(function () {
    reset();

    // -------------------------------------------------------------------------
    // 1) 角色注册（构建期注册，分层模式：body + 表情层）
    // -------------------------------------------------------------------------
    regCharacter('syq', '苏小柒', 'syq', {
        layered: true,
        defaultCostume: 'casual',
        costumes: {
            casual: {
                body: 'demo/images/images/fg/front/syq_front_base.png',
                // skin 层：按表情切换（base 为默认，shy 表情用害羞肤色调）
                skin: {
                    default: 'demo/images/images/fg/front/syq_front_skin_base.png',
                    shy:     'demo/images/images/fg/front/syq_front_skin_shy.png'
                },
                expressions: {
                    smile: 'demo/images/images/fg/front/syq_front_face_smile.png',
                    shy:   'demo/images/images/fg/front/syq_front_face_shy.png',
                    calm:  'demo/images/images/fg/front/syq_front_face_calm.png'
                }
            },
            cos: {
                body: 'demo/images/images/fg/cos_front/syq_cos_front_base.png',
                skin: {
                    default: 'demo/images/images/fg/cos_front/syq_cos_front_skin_base.png'
                },
                expressions: {
                    smile: 'demo/images/images/fg/cos_front/syq_cos_front_face_smile.png',
                    calm:  'demo/images/images/fg/cos_front/syq_cos_front_face_calm.png'
                }
            }
        }
    });

    // 预加载：先加载「首屏」资源，加载完成后后台持续加载「剩余」资源
    preload(
        [
            'demo/images/images/bg/living_room/bg_living_room_3.webp',
            'demo/images/images/bg/street/bg_street_1.webp',
            'demo/images/images/fg/front/syq_front_base.png',
            'demo/images/images/fg/front/syq_front_skin_base.png',
            'demo/images/images/fg/front/syq_front_face_smile.png',
            'demo/images/images/fg/front/syq_front_face_shy.png',
            'demo/images/images/fg/front/syq_front_face_calm.png',
            'demo/images/images/fg/cos_front/syq_cos_front_base.png',
            'demo/images/images/fg/cos_front/syq_cos_front_skin_base.png',
            'demo/images/images/fg/cos_front/syq_cos_front_face_smile.png',
            'demo/images/images/fg/cos_front/syq_cos_front_face_calm.png'
        ],
        [
            'demo/images/images/bg/street/bg_street_2.webp',
            'demo/images/images/bg/street/bg_street_6.webp',
            'demo/images/images/bg/living_room/bg_living_room_1.webp',
            'demo/images/images/bg/living_room/bg_living_room_2.webp',
            'demo/images/images/bg/living_room/bg_living_room_4.webp',
            'demo/video/op.mp4'
        ]
    );

    // 注册自定义页面（地图），供 openScreen 使用
    registerPage('map', function () {
        const d = document.createElement('div');
        d.className = 'custom-screen';
        d.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;' +
            'align-items:center;justify-content:center;gap:16px;color:#fff;' +
            'font-family:sans-serif;background:rgba(20,20,35,.92);';
        d.innerHTML = '<h1 style="margin:0">🗺 自定义地图页面</h1>' +
            '<p>这是通过 registerPage + openScreen 打开的自定义界面。</p>' +
            '<button id="closeMap" style="padding:10px 20px;border:none;border-radius:12px;' +
            'background:#ffaa00;cursor:pointer;">关闭</button>';
        // 注意：这里用 window.ve.closeScreen()，立即关闭覆盖层（不要用缓冲版 closeScreen）
        d.querySelector('#closeMap').addEventListener('click', function () {
            window.ve.closeScreen();
        });
        return d;
    });

    // -------------------------------------------------------------------------
    // 2) 背景 + 角色出场
    // -------------------------------------------------------------------------
    bg('demo/images/images/bg/living_room/bg_living_room_3.webp');
    showChar('syq', {
        name: 'syq', position: 'center', status: 'smile',
        costume: 'casual', voice: 'demo/audio/japanese/syq/smile.mp3'
    });
    say('苏小柒', '你好，我是苏小柒！这是 Valita Engine 的完整功能测试。');

    // 表情切换
    setCharFace('syq', 'shy', 'face');
    say('苏小柒', '（害羞）这个示例会逐项演示引擎的所有功能～');
    setCharFace('syq', 'calm', 'face');

    // 服装切换
    setCostume('syq', 'cos');
    say('苏小柒', '（换装）也可以切换服装图层。');
    setCostume('syq', 'casual');

    // 语音（文件缺失时静默失败，不影响流程）
    voice('demo/audio/japanese/syq/smile.mp3');
    say('苏小柒', '接下来演示变量与开关。');

    // -------------------------------------------------------------------------
    // 3) 变量 / 开关
    // -------------------------------------------------------------------------
    setValue('affinity', 10);
    pushValue('visited', 'living_room');
    setSwitch('unlocked', true);
    say('', '已设置变量 affinity=10、数组 visited=[living_room]，开关 unlocked=true。');

    // -------------------------------------------------------------------------
    // 4) 角色缩放 / 移动 / 复位
    // -------------------------------------------------------------------------
    setCharScale('syq', 1.2);
    say('', '角色放大到 1.2 倍。');
    setGlobalCharScale(0.9);
    say('', '全局缩放设为 0.9。');
    moveChar('syq', { position: 'left' });
    say('', '角色移动到左侧。');
    moveChar('syq', { x: '35%', y: '5%' });
    say('', '角色移动到自定义坐标 (35%, 5%)。');
    resetChar('syq');
    say('', '角色复位（位置与缩放回到初始）。');

    // -------------------------------------------------------------------------
    // 5) 背景平移 / 可拖拽 / 镜头移动背景
    // -------------------------------------------------------------------------
    moveBg({ x: -40, y: 0 });
    say('', '背景向左平移 40px。');
    bgMovable(true);
    say('', '背景已设为可拖拽（可用鼠标拖动）。');
    lensMoveBg({ x: 40 });
    say('', '镜头式背景平移回 +40px。');
    bgMovable(false);
    moveBg({ x: 0, y: 0 });
    say('', '背景复位。');

    // -------------------------------------------------------------------------
    // 6) 相机 / 镜头（作用于整个场景 .world）
    // -------------------------------------------------------------------------
    cameraMove({ x: 0, y: -20, scale: 1.08, rot: 1 });
    say('', '相机推进：缩放 1.08、上移、轻微旋转。');
    lens({ scale: 1.15 });
    say('', '镜头进一步放大到 1.15。');
    lens({ reset: true });
    say('', '镜头复位。');

    // -------------------------------------------------------------------------
    // 7) 特效 / 天气
    // -------------------------------------------------------------------------
    effect('petals');
    say('', '飘落花瓣特效。');
    wait(800);
    stopEffect();
    effect('snow');
    say('', '下雪特效。');
    wait(800);
    stopEffect();

    // -------------------------------------------------------------------------
    // 8) 音频（文件缺失时静默失败，不影响流程）
    // -------------------------------------------------------------------------
    bgm('demo/audio/bgm/loop.mp3');
    snd('demo/audio/sound/click.mp3');
    say('', '已尝试播放 BGM 与音效（需自备音频文件）。');

    // -------------------------------------------------------------------------
    // 9) 自定义界面（HTML 覆盖层）
    // -------------------------------------------------------------------------
    setCustomUI('<div style="position:absolute;top:16px;left:16px;padding:8px 12px;' +
        'background:rgba(0,0,0,.5);color:#ffaa00;border-radius:10px;' +
        'font-family:sans-serif;">❤ 好感度 HUD</div>');
    say('', '左上角出现了一个自定义 HUD（setCustomUI）。');

    // -------------------------------------------------------------------------
    // 10) 视频（文件缺失时静默失败）
    // -------------------------------------------------------------------------
    video({ url: 'demo/video/op.mp4', loop: true, muted: false });
    say('', '已尝试播放视频覆盖层（需自备视频文件）。');
    stopVideo();
    say('', '视频已停止。');

    // -------------------------------------------------------------------------
    // 11) 自定义页面
    // -------------------------------------------------------------------------
    openScreen('map');
    say('', '已打开自定义地图页面（点击「关闭」返回）。');

    // -------------------------------------------------------------------------
    // 12) 分支 / 选项（含运行时调用全局功能）
    // -------------------------------------------------------------------------
    choice([
        { text: '打开设置面板', function: function () { openSettings(); } },
        { text: '查看历史',     function: function () { showHistory(); } },
        { text: '保存游戏',     function: function () { saveGame(); } },
        { text: '读取游戏',     function: function () { loadGame(); } },
        { text: '好感度 +5',   function: function () { window.ve.setValue('affinity', (window.ve.getValue('affinity') || 0) + 5); } },
        { text: '继续剧情',     function: function () {} }
    ]);
    say('', '你刚才的选项演示了：设置 / 历史 / 存档 / 读档，以及运行时修改变量。');

    // -------------------------------------------------------------------------
    // 13) 标签 / 跳转（演示跳转会跳过中间语句）
    // -------------------------------------------------------------------------
    label('segA');
    say('', '【标签 segA】下面用 jump 跳转到 segB。');
    jump('segB');
    say('', '这句话会被跳过（因为上面 jump 到了 segB）。');
    label('segB');
    say('', '【标签 segB】已通过 jump 跳转到达，上一句被跳过。');

    // 背景过渡演示
    bgNext('demo/images/images/bg/street/bg_street_1.webp');
    bgSwitch();
    say('', '背景切换到街道（bgNext + bgSwitch 过渡）。');
    bgNext('demo/images/images/bg/living_room/bg_living_room_3.webp');
    bgSwitch();

    // 隐藏角色
    hideChar('syq');
    say('', '角色已隐藏。');

    // -------------------------------------------------------------------------
    // 14) 结束
    // -------------------------------------------------------------------------
    say('', '🎉 全部功能演示完毕！可点击控制栏的 历史 / 设置 / 存档 继续体验。');

    // 构建脚本并展示标题
    script = build();
    showTitle({
        title: 'Valita Engine 功能测试',
        subtitle: '完整示例 · 点击开始',
        background: 'demo/images/images/bg/living_room/bg_living_room_3.webp',
        menu: [
            { name: '开始游戏', function: startGame },
            { name: '设置',     function: openSettings },
            { name: '历史',     function: showHistory }
        ]
    });
})();
