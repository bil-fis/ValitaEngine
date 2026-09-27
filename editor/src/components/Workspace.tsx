import { useEffect, useRef, useState } from 'react';
import FileExplorer from './FileExplorer';
import EditorTabs from './EditorTabs';
import CodeEditor from './CodeEditor';
import SceneOutline from './SceneOutline';
import WizardModal from './WizardModal';
import VepEditorModal from './VepEditorModal';
import ProjectSettingsModal from './ProjectSettingsModal';
import SearchView from './SearchView';
import RunView from './RunView';
import ExtensionsView from './ExtensionsView';
import { lsp } from '../lspClient';
import { useEditorStore } from '../store';
import { useConfig } from '../config';
import { api } from '../api';
import ProjectHub from './ProjectHub';

function PreviewPane() {
  const project = useEditorStore((s) => s.projects.find((p) => p.id === s.currentProjectId));
  const pid = useEditorStore((s) => s.currentProjectId);
  const scene = useEditorStore((s) => s.previewScene);
  const token = useEditorStore((s) => s.previewToken);
  const tabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const pushOutput = useEditorStore((s) => s.pushOutput);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  // 基础 URL：仅随工程/场景变化重新挂载 iframe（内容改动不再整页刷新）
  useEffect(() => {
    if (!pid) return;
    let alive = true;
    setStatus('loading');
    setLoaded(false);
    (async () => {
      try {
        const raw = await api.preview(pid, scene || 'main.vsc');
        if (alive) {
          setUrl(raw);
          setStatus('ready');
        }
      } catch {
        if (alive) setStatus('error');
      }
    })();
    return () => {
      alive = false;
    };
  }, [pid, scene]);

  // 接收引擎 iframe 的控制台日志 → 输出面板
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'vsc:log') pushOutput(`[预览·${ev.data.level}] ${ev.data.text}`);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [pushOutput]);

  // 实时注入未保存内容（打字/保存/运行触发，免整页刷新）
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const isPreviewScene = !!activeTab && !!scene && activeTab.path === `scenes/${scene}`;
  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame || !loaded || !isPreviewScene || !activeTab) return;
    const t = setTimeout(() => {
      frame.contentWindow?.postMessage({ type: 'vsc:load', content: activeTab.content, file: activeTab.path }, '*');
    }, 150);
    return () => clearTimeout(t);
  }, [loaded, isPreviewScene, activeTab?.content, activeTab?.path, token]);

  return (
    <div className="preview-frame preview-pane">
      <div className="preview-bar">
        预览 · {project?.name ?? ''}
        <span className="pstate">scene={scene || 'main.vsc'}</span>
        {isPreviewScene && <span className="pstate live">实时</span>}
        {status === 'loading' && <span className="pstate">连接中…</span>}
        {status === 'error' && <span className="pstate err">预览服务未启动（npm run dev:all）</span>}
      </div>
      {status === 'ready' && url ? (
        <iframe ref={iframeRef} className="preview-iframe" src={url} title="preview" onLoad={() => setLoaded(true)} />
      ) : (
        <div className="preview-body">
          <div className="preview-note">
            {status === 'error' ? (
              <>
                预览服务未连接。请在编辑器中运行 <code>npm run dev:all</code>（自动拉起后端）。
              </>
            ) : (
              <>正在托管工程内 <code>engine/</code> …</>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Workspace() {
  const hasTabs = useEditorStore((s) => s.tabs.length > 0);
  const activePane = useEditorStore((s) => s.activePane);
  const activeTab = useEditorStore((s) => s.tabs.find((t) => t.id === s.activeTabId));
  const saveActive = useEditorStore((s) => s.saveActive);
  const buildCurrent = useEditorStore((s) => s.buildCurrent);
  const buildStatus = useEditorStore((s) => s.buildStatus);
  const runCurrentScene = useEditorStore((s) => s.runCurrentScene);
  const output = useEditorStore((s) => s.output);
  const clearOutput = useEditorStore((s) => s.clearOutput);
  const diagnostics = useEditorStore((s) => s.diagnostics);
  const requestReveal = useEditorStore((s) => s.requestReveal);
  const pid = useEditorStore((s) => s.currentProjectId);
  const autosave = useConfig((s) => s.autosave);
  const sidebarView = useEditorStore((s) => s.sidebarView);
  const view = useEditorStore((s) => s.view);

  // 工程切换时通知 LSP（跨文件跳转需按工程目录扫描标签）
  useEffect(() => {
    if (pid) lsp.setProject(pid);
  }, [pid]);

  const [panel, setPanel] = useState<'problems' | 'output'>('output');
  // 菜单「查看/终端」切换底部面板：store 信号 → 本地 panel
  const bottomPanel = useEditorStore((s) => s.bottomPanel);
  useEffect(() => {
    setPanel(bottomPanel);
  }, [bottomPanel]);
  const modal = useEditorStore((s) => s.modal);
  const setModal = useEditorStore((s) => s.setModal);

  const crumbs = activePane === 'preview' ? ['预览'] : activeTab ? activeTab.path.split('/') : [];
  const isVsc = !!activeTab && activeTab.path.endsWith('.vsc');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveActive();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saveActive]);

  // 自动保存（可在设置中关闭）
  const dirty = activeTab?.dirty;
  const content = activeTab?.content;
  useEffect(() => {
    if (!autosave || !dirty || !activeTab) return;
    const t = setTimeout(() => void saveActive(), 1200);
    return () => clearTimeout(t);
  }, [autosave, dirty, content, activeTab?.id, saveActive]);

  const openDist = async () => {
    if (!pid) return;
    const base = await api.fileUrl(pid, 'dist/engine/index.html');
    window.open(base, '_blank');
  };

  return (
    <div className="workspace">
      {view === 'workspace' && (
        <aside className="sidebar">
          <div className="sidebar-head">
            <span className="title">
              {sidebarView === 'explorer' ? '资源管理器' : sidebarView === 'search' ? '搜索' : sidebarView === 'run' ? '运行和调试' : '扩展'}
            </span>
            {sidebarView === 'explorer' && (
              <div className="actions">
                <button title="创作向导" onClick={() => setModal('wizard')}>＋</button>
                <button title="工程设置" onClick={() => setModal('projectSettings')}>⚙</button>
                <button title="刷新" onClick={() => void useEditorStore.getState().refreshTree()}>⟳</button>
              </div>
            )}
          </div>
          {sidebarView === 'explorer' && <FileExplorer />}
          {sidebarView === 'search' && <SearchView />}
          {sidebarView === 'run' && <RunView />}
          {sidebarView === 'extensions' && <ExtensionsView />}
        </aside>
      )}

      <div className="editor-col">
        <EditorTabs />
        {view === 'workspace' && (
          <div className="toolbar">
            <button className="tbtn" onClick={runCurrentScene} disabled={!isVsc} title="在预览中运行当前场景">
              ▶ 运行场景
            </button>
            <button className="tbtn" onClick={() => setModal('vep')}>.vep</button>
            <div className="spacer" />
            <button className="tbtn" onClick={() => void saveActive()} disabled={!activeTab}>
              保存
            </button>
            <button className="tbtn" onClick={() => void buildCurrent()}>
              构建
            </button>
            <button className="tbtn" onClick={() => void openDist()} title="在新窗口打开 dist 产物">
              运行产物
            </button>
            {buildStatus === 'building' && <span className="build-state">构建中…</span>}
            {buildStatus === 'done' && <span className="build-state ok">已构建 ▸ dist/</span>}
            {buildStatus === 'error' && <span className="build-state err">构建失败</span>}
          </div>
        )}
        {view === 'workspace' && (
          <div className="crumbs">
            {crumbs.map((c, i) => (
              <span key={i} className={i === crumbs.length - 1 ? 'cur' : ''}>
                {c}
                {i < crumbs.length - 1 && <span className="sep"> › </span>}
              </span>
            ))}
          </div>
        )}
        <div className="editor-wrap">
          {view === 'hub' ? (
            <ProjectHub />
          ) : activePane === 'preview' ? (
            <PreviewPane />
          ) : hasTabs ? (
            <CodeEditor />
          ) : (
            <div className="editor-empty">从左侧选择文件开始编辑，或用「＋」打开创作向导</div>
          )}
        </div>
        {view === 'workspace' && (
          <div className="panel">
            <div className="panel-head">
              <button className={'ptab' + (panel === 'problems' ? ' active' : '')} onClick={() => setPanel('problems')}>
                问题 {diagnostics.length > 0 && <span className="badge">{diagnostics.length}</span>}
              </button>
              <button className={'ptab' + (panel === 'output' ? ' active' : '')} onClick={() => setPanel('output')}>
                输出
              </button>
              <div className="spacer" />
              <button className="ptab" onClick={clearOutput}>清空</button>
            </div>
            <div className="term">
            {panel === 'problems' ? (
              diagnostics.length === 0 ? (
                <div className="term-note">没有问题（当前 .vsc 通过语义检查）。</div>
              ) : (
                diagnostics.map((d, i) => (
                  <div
                    key={i}
                    className={'diag-line s' + d.severity}
                    onClick={() => activeTab && requestReveal(activeTab.id, d.line)}
                  >
                    {activeTab?.name}:{d.line}:{d.start + 1} · {d.message}
                  </div>
                ))
              )
            ) : output.length === 0 ? (
              <div className="term-note">输出面板：保存、构建、导入等操作会在此显示真实日志。</div>
            ) : (
              output.map((l, i) => <div key={i} className="out-line">{l}</div>)
            )}
          </div>
        </div>
        )}
      </div>

      {view === 'workspace' && activePane === 'editor' && isVsc && <SceneOutline />}

      {modal === 'wizard' && <WizardModal onClose={() => setModal(null)} />}
      {modal === 'vep' && <VepEditorModal onClose={() => setModal(null)} />}
      {modal === 'projectSettings' && <ProjectSettingsModal onClose={() => setModal(null)} />}
    </div>
  );
}
