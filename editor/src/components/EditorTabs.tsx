import { useEffect, useState } from 'react';
import { useEditorStore } from '../store';
import { IconProject, FileIcon } from '../icons';
import { EditorTab } from '../types';

type MenuItem = { label: string; kbd?: string; disabled?: boolean; run: () => void } | { sep: true };

export default function EditorTabs() {
  const tabs = useEditorStore((s) => s.tabs);
  const activeId = useEditorStore((s) => s.activeTabId);
  const activePane = useEditorStore((s) => s.activePane);
  const view = useEditorStore((s) => s.view);
  const openFile = useEditorStore((s) => s.openFile);
  const closeTab = useEditorStore((s) => s.closeTab);
  const closeOthers = useEditorStore((s) => s.closeOthers);
  const closeRight = useEditorStore((s) => s.closeRight);
  const closeSaved = useEditorStore((s) => s.closeSaved);
  const closeAll = useEditorStore((s) => s.closeAll);
  const setSidebarView = useEditorStore((s) => s.setSidebarView);
  const openPreview = useEditorStore((s) => s.openPreview);

  // 标签页右键菜单
  const [menu, setMenu] = useState<{ x: number; y: number; tab: EditorTab } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('click', close);
    window.addEventListener('contextmenu', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('contextmenu', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  return (
    <div className="tabs">
      {view === 'hub' ? (
        <div className="tab active hub-tab" title="项目中心">
          <IconProject size={14} />
          <span>项目中心</span>
        </div>
      ) : (
        <>
          {tabs.map((t) => (
            <div
              key={t.id}
              className={'tab' + (t.id === activeId ? ' active' : '')}
              onClick={() => openFile(t.path, t.name)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenu({ x: e.clientX, y: e.clientY, tab: t });
              }}
            >
              <FileIcon name={t.name} size={13} className="ficon" />
              <span>{t.name}</span>
              {t.dirty && <span className="dirty">●</span>}
              <button
                className="x"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(t.id);
                }}
              >
                ×
              </button>
            </div>
          ))}
          <div
            className={'tab preview-tab' + (activePane === 'preview' ? ' active' : '')}
            onClick={openPreview}
            title="预览（工程内 engine/）"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
              <path d="M1.5 12S5 5 12 5s10.5 7 10.5 7-3.5 7-10.5 7S1.5 12 1.5 12z" />
              <circle cx="12" cy="12" r="2.8" />
            </svg>
            <span>预览</span>
          </div>
        </>
      )}

      {menu && (
        <div className="tab-menu" style={{ left: menu.x, top: menu.y }} onClick={(e) => e.stopPropagation()}>
          {(
            [
              { label: '关闭', kbd: 'Ctrl+F4', run: () => closeTab(menu.tab.id) },
              { label: '关闭其他', run: () => closeOthers(menu.tab.id) },
              { label: '关闭右侧标签页', run: () => closeRight(menu.tab.id) },
              { label: '关闭已保存', disabled: !tabs.some((t) => !t.dirty), run: () => closeSaved() },
              { label: '全部关闭', kbd: 'Ctrl+K W', run: () => closeAll() },
              { sep: true },
              { label: '复制路径', kbd: 'Shift+Alt+C', run: () => void navigator.clipboard.writeText(menu.tab.path) },
              { label: '复制相对路径', kbd: 'Ctrl+K Ctrl+Shift+C', run: () => void navigator.clipboard.writeText(menu.tab.name) },
              { sep: true },
              { label: '在资源管理器中显示', run: () => setSidebarView('explorer') },
            ] as MenuItem[]
          ).map((it, i) =>
            'sep' in it ? (
              <div key={i} className="tab-menu-sep" />
            ) : (
              <div
                key={i}
                className={'tab-menu-item' + (it.disabled ? ' disabled' : '')}
                onClick={() => {
                  if (it.disabled) return;
                  it.run();
                  setMenu(null);
                }}
              >
                <span>{it.label}</span>
                {it.kbd && <kbd>{it.kbd}</kbd>}
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
