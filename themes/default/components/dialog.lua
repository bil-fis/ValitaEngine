-- 默认主题 · 对话框逻辑（仅 UI 自身特效，交互由 html 的 data-action 声明）
-- api / root 为引擎注入的全局：root = .dialog-wrapper
-- 引擎逻辑（推进/历史/存档…）全部由 core 持有，这里只做展示层反馈。

-- 订阅引擎事件做额外交互/特效（onDialog 由引擎在显示对白时发出）
api.events.on('onDialog', function(text, name)
    print('[lua-theme] onDialog:', name, '->', text)
    -- 例：名字标签轻量高亮（纯展示，不影响逻辑）
    local tag = root:querySelector('.name-tag')
    if tag then
        tag.style.transition = 'color 0.2s ease'
        tag.style.color = '#ffd27f'
    end
end)

print('[lua-theme] dialog.lua loaded OK')
