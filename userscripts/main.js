// =============================================================================
// Valita Engine Demo Script
// =============================================================================
// 本脚本使用 demo/ 目录下的美术资源进行引擎功能测试，重点演示：
//   - 分层角色渲染（body 身体层 + face 表情层）
//   - 同一角色多服装切换（school 校服 / cos  cosplay 服）
//
// 运行方式：在项目根目录启动 HTTP 服务器（如 python -m http.server），
// 然后访问 http://localhost:8000/index.html。
// =============================================================================

(function () {
    'use strict';

    // -------------------------------------------------------------------------
    // 资源路径助手
    // -------------------------------------------------------------------------
    const assetRoot = 'demo/images/images';
    const bgPath = (subPath) => `${assetRoot}/bg/${subPath}`;
    const frontPath = (file) => `${assetRoot}/fg/front/${file}`;
    const cosPath = (file) => `${assetRoot}/fg/cos_front/${file}`;
    const cgPath = (subPath) => `${assetRoot}/cg/${subPath}`;

    // -------------------------------------------------------------------------
    // 构建游戏脚本
    // 注意：reset() 会清空指令缓冲，必须先 reset() 再添加任何指令。
    // -------------------------------------------------------------------------
    reset();

    // -------------------------------------------------------------------------
    // 注册【分层角色】 syq
    //   layered: true  —— 标记为分层渲染
    //   costumes      —— 两个服装：school（校服）/ cos（cosplay 服）
    //       每个服装含 body（身体层，始终显示）+ expressions（表情名 -> 表情图片）
    //   defaultCostume —— 默认使用 school 服装
    // -------------------------------------------------------------------------
    regCharacter('syq', {
        layered: true,
        defaultCostume: 'school',
        costumes: {
            school: {
                body: frontPath('syq_front_base.png'),
                // skin：身体着色层（按表情切换，缺省回退到 default）
                skin: {
                    default: frontPath('syq_front_skin_base.png'),
                    blush:   frontPath('syq_front_skin_blush.png'),
                    shy:     frontPath('syq_front_skin_shy.png'),
                    black:   frontPath('syq_front_skin_black.png')
                },
                expressions: {
                    normal: frontPath('syq_front_face_calm.png'),
                    smile:  frontPath('syq_front_face_smile.png'),
                    laugh:  frontPath('syq_front_face_laugh_open.png'),
                    shy:    frontPath('syq_front_face_shy.png'),
                    cry:    frontPath('syq_front_face_cry.png'),
                    wrath:  frontPath('syq_front_face_wrath.png'),
                    wink:   frontPath('syq_front_face_wink.png'),
                    blush:  frontPath('syq_front_face_blush.png')
                }
            },
            cos: {
                body: cosPath('syq_cos_front_base.png'),
                skin: {
                    default: cosPath('syq_cos_front_skin_base.png'),
                    blush:   cosPath('syq_cos_front_skin_blush.png'),
                    shy:     cosPath('syq_cos_front_skin_shy.png'),
                    black:   cosPath('syq_cos_front_skin_black.png')
                },
                expressions: {
                    normal: cosPath('syq_cos_front_face_calm.png'),
                    smile:  cosPath('syq_cos_front_face_smile.png'),
                    laugh:  cosPath('syq_cos_front_face_laugh_open.png'),
                    shy:    cosPath('syq_cos_front_face_shy.png'),
                    cry:    cosPath('syq_cos_front_face_cry.png'),
                    wrath:  cosPath('syq_cos_front_face_wrath.png'),
                    wink:   cosPath('syq_cos_front_face_wink.png'),
                    blush:  cosPath('syq_cos_front_face_blush.png')
                }
            }
        }
    });

    // =========================================================================
    // 场景一：卧室早晨（school 服装，normal / smile 表情）
    // =========================================================================
    bg(bgPath('boy_room/bg_boy_room_1.webp'));
    say('', '清晨的阳光透过窗帘，洒在略显凌乱的床单上。', '');
    say('？？？', '“喂——！太阳都晒屁股了，再不起床就要迟到啦！”', '');

    // 默认 school 服装 + normal 表情（= body 层 + calm 表情层叠加）
    showChar('syq', { status: 'normal', position: 'center' });
    say('少女', '“快一点，我在门口等你！”', '');

    // 动画测试： shake（作用于整个 sprite：body+face 一起晃动）
    shake('syq', 2);
    say('少女', '“听到了吗——！”', '');

    // 表情切换测试：直接指向表情图片（face 层切换，body 层不变）
    setCharFace('syq', 'smile', 'center');
    say('少女', '“嘿嘿，今天天气好像不错~”', '');

    // =========================================================================
    // 场景二：街道（school 服装，right 位置）
    // =========================================================================
    bgNext(bgPath('street/bg_street_2.webp'));
    bgSwitch();
    say('', '两人匆匆忙忙跑出家门，街道上弥漫着早餐摊的香气。', '');

    showChar('syq', { status: 'normal', position: 'right' });
    say('少女', '“都怪你太慢了，害我也差点迟到。”', '');

    nod('syq', 1);
    say('少女', '“不过……今天天气确实很好呢。”', '');

    setCharFace('syq', 'laugh', 'right');
    say('少女', '“说起来，今天约好去的那家店……！”', '');

    // =========================================================================
    // 场景三：服装切换测试（核心功能）
    // 少女换上 cosplay 服装（cos），演示运行时切换服装
    // =========================================================================
    setCostume('syq', 'cos');
    setCharFace('syq', 'wink', 'right');
    say('少女', '“锵锵——！其实今天那家店是 cosplay 主题咖啡馆，我准备了特别服装！”', '');

    say('', '少女原地转了个圈，身上的校服瞬间换成了华丽的 cosplay 服饰（身体层已切换，表情层保持不变）。', '');

    setCharFace('syq', 'shy', 'right');
    say('少女', '“怎、怎么样？是不是比平时可爱多了？”', '');

    // 用 showChar 的 costume 字段也可以显式切换（这里切回 school 再演示一次）
    showChar('syq', { status: 'blush', position: 'right', costume: 'school' });
    say('少女', '“……算了，还是先去店里吧，别让人等。”', '');

    // =========================================================================
    // 场景四：咖啡馆（cos 服装，left 位置）
    // =========================================================================
    bg(bgPath('coffee/bg_coffee_1.webp'));
    showChar('syq', { status: 'normal', position: 'left', costume: 'cos' });
    say('少女', '“我要这个蛋糕，还有这杯拿铁！”', '');

    setCharFace('syq', 'shy', 'left');
    say('少女', '“那、那个……你要不要也点一份？”', '');

    // 分支选项测试：skip 会在此处自动停止，等待玩家选择
    choice([
        { text: '“那我点杯咖啡吧。”', jump: 'order_coffee' },
        { text: '“我也要一块蛋糕！”', jump: 'order_cake' }
    ]);
    label('order_coffee');
    say('少女', '“好眼光，咖啡也不错呢。”', '');
    jump('after_order');
    label('order_cake');
    say('少女', '“哈，志趣相投！”', '');
    jump('after_order');
    label('after_order');

    // 特效测试： oldTV
    effect('oldTV', { noise: 0.4, scanline: 0.6 });
    wait(1200);
    stopEffect();
    say('', '咖啡馆的老电视突然闪烁了一下，随即恢复正常。', '');

    // =========================================================================
    // 场景五：傍晚天空
    // =========================================================================
    bg(bgPath('sky/bg_sky_3.webp'));
    showChar('syq', { status: 'normal', position: 'center', costume: 'school' });
    say('少女', '“今天谢谢你陪我出来。”', '');

    walkRight('syq', 1);
    say('少女', '“前面就是车站了。”', '');

    // label / jump 测试
    label('jump_demo_start');
    say('旁白', '（这是 label / jump 流程控制测试。）', '');
    jump('jump_demo_end');

    label('jump_demo_skipped');
    say('旁白', '这行文本不会显示，因为被 jump 跳过了。', '');

    label('jump_demo_end');
    say('旁白', 'label 与 jump 测试通过。', '');

    // =========================================================================
    // 场景六：道别（cos 服装收尾）
    // =========================================================================
    bg(bgPath('girl_room/bg_girl_room_2.webp'));
    showChar('syq', { status: 'normal', position: 'center', costume: 'cos' });
    say('少女', '“明天也要准时哦。”', '');

    setCharFace('syq', 'wink', 'center');
    say('少女', '“约好了！”', '');

    leaveRight('syq');
    say('', '少女挥了挥手，消失在走廊尽头。', '');

    // 结局 CG
    bg(cgPath('cg1.webp'));
    say('', '—— Valita Engine 分层角色 / 多服装 Demo 结束。', '');
    say('', '你可以点击控制栏的“历史”回顾文本，或使用“保存 / 读取”测试存档功能。', '');

    // 将构建好的脚本注入引擎
    script = build();

    // -------------------------------------------------------------------------
    // 标题画面
    // -------------------------------------------------------------------------
    showTitle({
        background: bgPath('sky/bg_sky_5.webp'),
        menu: [
            { name: '开始游戏', function: startGame },
            { name: '开发说明', function: showDevNote }
        ]
    });

    function showDevNote() {
        /* eslint-disable no-alert */
        alert(
            'Valita Engine —— 分层角色 / 多服装 Demo\n\n' +
            '• 美术来源：demo/images/\n' +
            '  - 角色 syq：分层素材（front 校服 + cos_front cosplay 服）\n' +
            '    每个服装 = body 身体层 + skin 皮肤层 + face_* 表情层\n' +
            '  - 背景：boy_room / street / coffee / sky / girl_room\n' +
            '  - CG：cg1.webp\n\n' +
            '• 测试覆盖：\n' +
            '  - 分层渲染（body + skin + face 三层叠加）\n' +
            '  - 多服装切换（setCostume / showChar 的 costume 字段）\n' +
            '  - 表情切换（setCharFace，直接指向表情图片）\n' +
            '  - 角色动画 shake / nod / walkRight / leaveRight\n' +
            '  - 背景切换、oldTV 特效、label / jump、wait\n' +
            '  - 分支选项 choice（skip 会在选项处停止等待选择）\n' +
            '  - 历史前后翻页时自动还原立绘场景\n\n' +
            '• demo 目录下无音频资源，因此未调用 bgm / voice / snd。'
        );
        /* eslint-enable no-alert */
    }
})();
