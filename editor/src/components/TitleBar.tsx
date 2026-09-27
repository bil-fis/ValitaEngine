import { useEffect, useRef, useState } from 'react';
import { Modal, Button } from 'antd';
import { useConfig } from '../config';
import { useEditorStore } from '../store';
import { api } from '../api';
import { IconSettings, IconSun, IconMoon } from '../icons';

interface Item {
  label: string;
  kbd?: string;
  disabled?: boolean;
  action: () => void;
}

// Alt 菜单键助记符：文件(F) 编辑(E) 选择(S) 查看(V) 运行(R) 终端(T) 帮助(H)
const MNEMO: Record<string, string> = { f: '文件', e: '编辑', s: '选择', v: '查看', r: '运行', t: '终端', h: '帮助' };

export default function TitleBar({
  theme,
  onToggleTheme,
}: {
  theme: string;
  onToggleTheme: () => void;
}) {
  const pid = useEditorStore((s) => s.currentProjectId);
  const saveActive = useEditorStore((s) => s.saveActive);
  const saveAll = useEditorStore((s) => s.saveAll);
  const buildCurrent = useEditorStore((s) => s.buildCurrent);
  const runCurrentScene = useEditorStore((s) => s.runCurrentScene);
  const backToHub = useEditorStore((s) => s.backToHub);
  const refreshTree = useEditorStore((s) => s.refreshTree);
  const setModal = useEditorStore((s) => s.setModal);
  const openSettings = useEditorStore((s) => s.openSettings);
  const requestFormat = useEditorStore((s) => s.requestFormat);
  const previewActiveFile = useEditorStore((s) => s.previewActiveFile);
  const setSidebarView = useEditorStore((s) => s.setSidebarView);
  const clearOutput = useEditorStore((s) => s.clearOutput);
  const runEditorCmd = useEditorStore((s) => s.runEditorCmd);
  const showBottomPanel = useEditorStore((s) => s.showBottomPanel);
  const hasTab = useEditorStore((s) => s.activeTabId != null);
  const wordWrap = useConfig((s) => s.wordWrap);
  const setWordWrap = useConfig((s) => s.setWordWrap);
  const autosave = useConfig((s) => s.autosave);
  const setAutosave = useConfig((s) => s.setAutosave);

  const [open, setOpen] = useState<string | null>(null);
  const [about, setAbout] = useState(false);
  const has = !!pid;
  const navRef = useRef<HTMLElement | null>(null);

  const closeMenu = () => setOpen(null);
  const run = (fn: () => void) => () => {
    closeMenu();
    fn();
  };

  const openDist = async () => {
    if (!pid) return;
    window.open(await api.fileUrl(pid, 'dist/engine/index.html'), '_blank');
  };

  // 点击菜单栏之外 / Esc 关闭（VSCode 行为：菜单打开期间不会因鼠标移动而消失）
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (open && navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  // Alt 键：单独按 Alt 打开/收起首个菜单；Alt+字母 打开对应助记菜单
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(null);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.repeat) {
        if (e.key === 'Alt') {
          e.preventDefault();
          setOpen((cur) => (cur === null ? menus[0].name : null));
        } else if (e.key.length === 1 && /[a-z]/i.test(e.key)) {
          const name = MNEMO[e.key.toLowerCase()];
          if (name) {
            e.preventDefault();
            setOpen(name);
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const menus: { name: string; items: Item[] }[] = [
    {
      name: '文件',
      items: [
        { label: '保存', kbd: 'Ctrl+S', disabled: !hasTab, action: () => void saveActive() },
        { label: '全部保存', kbd: 'Ctrl+K S', disabled: !has, action: () => void saveAll() },
        { label: '返回项目中心', action: backToHub },
        {
          label: '新建工程…',
          action: () => {
            backToHub();
            setModal('newProject');
          },
        },
        {
          label: '导入 .vep 工程…',
          action: () => {
            backToHub();
            setModal('importProject');
          },
        },
        { label: '刷新文件树', disabled: !has, action: () => void refreshTree() },
        { label: '编辑器设置', action: () => openSettings() },
      ],
    },
    {
      name: '编辑',
      items: [
        { label: '撤销', kbd: 'Ctrl+Z', disabled: !hasTab, action: () => runEditorCmd('undo') },
        { label: '恢复', kbd: 'Ctrl+Y', disabled: !hasTab, action: () => runEditorCmd('redo') },
        { label: '剪切', kbd: 'Ctrl+X', disabled: !hasTab, action: () => runEditorCmd('editor.action.clipboardCutAction') },
        { label: '复制', kbd: 'Ctrl+C', disabled: !hasTab, action: () => runEditorCmd('editor.action.clipboardCopyAction') },
        { label: '粘贴', kbd: 'Ctrl+V', disabled: !hasTab, action: () => runEditorCmd('editor.action.clipboardPasteAction') },
        { label: '查找', kbd: 'Ctrl+F', disabled: !hasTab, action: () => runEditorCmd('actions.find') },
        { label: '替换', kbd: 'Ctrl+H', disabled: !hasTab, action: () => runEditorCmd('editor.action.startFindReplaceAction') },
        { label: '切换行注释', kbd: 'Ctrl+/', disabled: !hasTab, action: () => runEditorCmd('editor.action.commentLine') },
        { label: '切换块注释', kbd: 'Shift+Alt+A', disabled: !hasTab, action: () => runEditorCmd('editor.action.blockComment') },
        { label: '格式化文档', kbd: 'Shift+Alt+F', disabled: !hasTab, action: () => requestFormat() },
      ],
    },
    {
      name: '选择',
      items: [
        { label: '全选', kbd: 'Ctrl+A', disabled: !hasTab, action: () => runEditorCmd('editor.action.selectAll') },
        { label: '向上复制一行', kbd: 'Shift+Alt+UpArrow', disabled: !hasTab, action: () => runEditorCmd('editor.action.copyLinesUpAction') },
        { label: '向下复制一行', kbd: 'Shift+Alt+DownArrow', disabled: !hasTab, action: () => runEditorCmd('editor.action.copyLinesDownAction') },
        { label: '向上移动一行', kbd: 'Alt+UpArrow', disabled: !hasTab, action: () => runEditorCmd('editor.action.moveLinesUpAction') },
        { label: '向下移动一行', kbd: 'Alt+DownArrow', disabled: !hasTab, action: () => runEditorCmd('editor.action.moveLinesDownAction') },
        { label: '在上面添加光标', kbd: 'Ctrl+Alt+UpArrow', disabled: !hasTab, action: () => runEditorCmd('editor.action.insertCursorAbove') },
        { label: '在下面添加光标', kbd: 'Ctrl+Alt+DownArrow', disabled: !hasTab, action: () => runEditorCmd('editor.action.insertCursorBelow') },
        { label: '在行尾添加光标', kbd: 'Shift+Alt+I', disabled: !hasTab, action: () => runEditorCmd('editor.action.insertCursorAtEndOfEachLineSelected') },
        { label: '添加下一个匹配项', kbd: 'Ctrl+D', disabled: !hasTab, action: () => runEditorCmd('editor.action.addSelectionToNextFindMatch') },
        { label: '选择所有匹配项', kbd: 'Ctrl+Shift+L', disabled: !hasTab, action: () => runEditorCmd('editor.action.selectHighlights') },
      ],
    },
    {
      name: '查看',
      items: [
        { label: theme === 'light' ? '切换到暗色主题' : '切换到亮色主题', action: onToggleTheme },
        { label: wordWrap ? '关闭自动换行' : '开启自动换行', kbd: 'Alt+Z', action: () => setWordWrap(!wordWrap) },
        { label: autosave ? '关闭自动保存' : '开启自动保存', action: () => setAutosave(!autosave) },
        { label: '资源管理器', kbd: 'Ctrl+Shift+E', disabled: !has, action: () => setSidebarView('explorer') },
        { label: '搜索', kbd: 'Ctrl+Shift+F', disabled: !has, action: () => setSidebarView('search') },
        { label: '运行', kbd: 'Ctrl+Shift+D', disabled: !has, action: () => setSidebarView('run') },
        { label: '扩展', kbd: 'Ctrl+Shift+X', disabled: !has, action: () => setSidebarView('extensions') },
        { label: '问题', kbd: 'Ctrl+Shift+M', disabled: !has, action: () => showBottomPanel('problems') },
        { label: '输出', kbd: 'Ctrl+Shift+U', disabled: !has, action: () => showBottomPanel('output') },
        { label: '编辑器设置', action: () => openSettings() },
      ],
    },
    {
      name: '运行',
      items: [
        { label: '运行当前场景', disabled: !has, action: runCurrentScene },
        { label: '预览当前文件（Markdown/HTML）', disabled: !hasTab, action: () => void previewActiveFile() },
        { label: '构建 dist/', disabled: !has, action: () => void buildCurrent() },
        { label: '打开构建产物', disabled: !has, action: () => void openDist() },
        { label: '清空输出', disabled: !has, action: () => clearOutput() },
      ],
    },
    {
      name: '终端',
      items: [
        { label: '打开输出面板', kbd: 'Ctrl+`', disabled: !has, action: () => showBottomPanel('output') },
        { label: '运行生成任务', kbd: 'Ctrl+Shift+B', disabled: !has, action: () => { showBottomPanel('output'); void buildCurrent(); } },
        { label: '运行活动文件', disabled: !hasTab, action: () => { showBottomPanel('output'); runCurrentScene(); } },
        { label: '预览当前文件', disabled: !hasTab, action: () => { showBottomPanel('output'); void previewActiveFile(); } },
        { label: '清空输出', disabled: !has, action: () => clearOutput() },
      ],
    },
    {
      name: '帮助',
      items: [
        { label: '关于 Valita Editor', action: () => setAbout(true) },
        { label: '键盘快捷方式', action: () => setAbout(true) },
        { label: '编辑器设置', action: () => openSettings() },
      ],
    },
  ];

  return (
    <header className="titlebar">
      <div className="brand">
        <span className="logo">V</span>
        <span>Valita Editor</span>
      </div>
      <nav className="menu" ref={navRef}>
        {menus.map((m) => (
          <div key={m.name} className="menu-root">
            <span
              className={'menu-label' + (open === m.name ? ' open' : '')}
              onClick={() => setOpen(open === m.name ? null : m.name)}
              onMouseEnter={() => {
                // 已有菜单展开时，悬停切换（VSCode 行为）；未展开时不自动弹出
                if (open !== null) setOpen(m.name);
              }}
            >
              {m.name}
            </span>
            {open === m.name && (
              <div className="dropdown">
                {m.items.map((i) => (
                  <div
                    key={i.label}
                    className={'dropdown-item' + (i.disabled ? ' disabled' : '')}
                    onClick={() => !i.disabled && run(i.action)()}
                  >
                    <span>{i.label}</span>
                    {i.kbd && <kbd>{i.kbd}</kbd>}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>
      <div className="titlebar-center">
        <div className="cmd">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" style={{ width: 13, height: 13 }}>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.6-3.6" />
          </svg>
          <span className="grow">搜索文件、命令或符号</span>
          <kbd>⌘</kbd>
          <kbd>K</kbd>
        </div>
      </div>
      <div className="titlebar-right">
        <Button type="text" title="切换主题" aria-label="切换主题" onClick={onToggleTheme} icon={theme === 'light' ? <IconMoon size={16} /> : <IconSun size={16} />} />
      </div>

      <Modal
        open={about}
        title="关于 Valita Editor"
        onCancel={() => setAbout(false)}
        footer={[<Button key="ok" type="primary" onClick={() => setAbout(false)}>好</Button>]}
      >
        <p className="about-line">类 Unity 的浏览器视觉小说创作工具。</p>
        <p className="about-line">快捷键：Ctrl+S 保存 · Ctrl+Shift+B 构建 · Shift+Alt+F 格式化 · Alt+菜单键 打开菜单 · Ctrl+` 输出面板。</p>
        <p className="about-line">预览与发布均以工程内 <code>engine/</code> 为准；语言服务与文件读写经本地后端 harness。</p>
      </Modal>
    </header>
  );
}
