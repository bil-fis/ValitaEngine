// 默认主题 · 对话框逻辑（JS 版，证明契约贯通；作者可改用 dialog.lua）
// init(api, root) 由主题决定器调用；root = .dialog-wrapper
export function init(api, root) {
    const box = root.querySelector('.dialog-box');
    const next = root.querySelector('.next-indicator');
    // 点击对话框 / 推进指示 → 推进剧情（与全局点击推进一致，但阻止冒泡避免双重触发）
    const advance = (e) => { e.stopPropagation(); api.advance(); };
    if (box) box.addEventListener('click', advance);
    if (next) next.addEventListener('click', advance);

    // 引擎推进对话时，主题可监听事件做动画等（示例）
    api.events.on('onDialog', (text, name) => {
        // 可在此触发打字机/淡入等；当前由引擎直接写 .message
    });
}
