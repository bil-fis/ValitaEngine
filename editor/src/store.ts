import { create } from 'zustand';
import { Project, FsNode, EditorTab, VepMeta, ThumbnailMode, VscDiagnostic } from './types';
import { api, CreateProjectInput, CreateProjectAtInput, ScaffoldInput, ProjectMetaFull } from './api';

function toProject(s: { id: string; name: string; title: string; author: string; version: string; theme: string; thumbnailMode?: ThumbnailMode }): Project {
  return {
    id: s.id,
    path: s.id,
    name: s.name,
    title: s.title,
    author: s.author,
    version: s.version,
    thumbnailMode: s.thumbnailMode ?? 'auto',
    vep: { app: { name: s.name, title: s.title, theme: s.theme } },
  };
}

interface RevealReq {
  id: string;
  line: number;
}

export type ModalKind = 'wizard' | 'vep' | 'projectSettings' | 'newProject' | 'importProject' | null;

export type View = 'hub' | 'workspace' | 'settings';

interface EditorState {
  view: View;
  projects: Project[];
  currentProjectId: string | null;
  fsTree: FsNode[];
  tabs: EditorTab[];
  activeTabId: string | null;
  activePane: 'editor' | 'preview';
  buildStatus: 'idle' | 'building' | 'done' | 'error';
  reveal: RevealReq | null;
  previewScene: string | null;
  previewToken: number;
  cursor: { line: number; col: number };
  sidebarView: 'explorer' | 'search' | 'run' | 'extensions';
  settingsReturn: 'hub' | 'workspace';
  output: string[];
  diagnostics: VscDiagnostic[];
  modal: ModalKind;
  setModal: (m: ModalKind) => void;
  setCursor: (line: number, col: number) => void;
  setSidebarView: (v: 'explorer' | 'search' | 'run' | 'extensions') => void;
  openSettings: () => void;
  closeSettings: () => void;
  loadProjects: () => Promise<void>;
  openProject: (id: string) => Promise<void>;
  openFirstProject: () => void;
  backToHub: () => void;
  openFile: (path: string, name: string) => Promise<void>;
  openPreview: () => void;
  closeTab: (id: string) => void;
  closeOthers: (id: string) => void;
  closeRight: (id: string) => void;
  closeSaved: () => void;
  closeAll: () => void;
  updateContent: (id: string, content: string) => void;
  saveTab: (id: string) => Promise<void>;
  saveActive: () => Promise<void>;
  saveAll: () => Promise<void>;
  createProject: (input: CreateProjectInput) => Promise<void>;
  createProjectAt: (input: CreateProjectAtInput) => Promise<void>;
  importVep: (vep: VepMeta, fileName: string) => Promise<void>;
  buildCurrent: () => Promise<void>;
  requestReveal: (id: string, line: number) => void;
  setPreviewScene: (rel: string) => void;
  runCurrentScene: () => void;
  pushOutput: (line: string) => void;
  clearOutput: () => void;
  setDiagnostics: (d: VscDiagnostic[]) => void;
  refreshTree: () => Promise<void>;
  // —— Git 工作区状态（分支 / 领先 / 落后），供状态栏与文件树徽标 ——
  gitBranch: string;
  gitAhead: number;
  gitBehind: number;
  loadGit: () => Promise<void>;
  scaffold: (input: ScaffoldInput) => Promise<string[]>;
  uploadFile: (rel: string, base64: string) => Promise<void>;
  updateProjectMeta: (patch: Partial<ProjectMetaFull>) => Promise<void>;
  fsCreate: (parentDir: string, kind: 'file' | 'dir', name: string) => Promise<boolean>;
  fsRename: (path: string, newName: string) => Promise<boolean>;
  fsDelete: (path: string) => Promise<boolean>;
  // —— 一键格式化（Shift+Alt+F）：递增信号，CodeEditor 监听后触发 Monaco 格式化 ——
  formatSignal: number;
  requestFormat: () => void;
  // —— 菜单触发的 Monaco 命令信号（CodeEditor 监听后执行对应编辑器动作） ——
  editorCmd: { id: string; n: number } | null;
  runEditorCmd: (id: string) => void;
  // —— 底部面板（问题/输出）：供「查看/终端」菜单切换 ——
  bottomPanel: 'problems' | 'output';
  showBottomPanel: (p: 'problems' | 'output') => void;
  // —— 渲染预览服务：预览当前 Markdown/HTML 文件 ——
  previewActiveFile: () => Promise<void>;
}

function stamp(): string {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false });
}

export const useEditorStore = create<EditorState>((set, get) => ({
  view: 'hub',
  projects: [],
  currentProjectId: null,
  fsTree: [],
  tabs: [],
  activeTabId: null,
  formatSignal: 0,
  activePane: 'editor',
  buildStatus: 'idle',
  reveal: null,
  previewScene: null,
  previewToken: 0,
  output: [],
  diagnostics: [],
  gitBranch: '',
  gitAhead: 0,
  gitBehind: 0,
  modal: null,
  cursor: { line: 1, col: 1 },
  sidebarView: 'explorer',
  settingsReturn: 'hub',

  setModal: (modal) => set({ modal }),

  setCursor: (line, col) => set({ cursor: { line, col } }),
  setSidebarView: (sidebarView) => set({ sidebarView }),
  // 打开独立设置页，并记住来源页以便返回
  openSettings: () =>
    set((s) => (s.view === 'settings' ? {} : { settingsReturn: s.view, view: 'settings' as View })),
  closeSettings: () => set({ view: get().settingsReturn }),

  loadProjects: async () => {
    try {
      const list = await api.projects();
      set({ projects: list.map(toProject) });
    } catch {
      set({ projects: [] });
    }
  },

  openProject: async (id) => {
    set({ currentProjectId: id, view: 'workspace', sidebarView: 'explorer', fsTree: [], tabs: [], activeTabId: null, activePane: 'editor', buildStatus: 'idle', diagnostics: [], output: [] });
    try {
      const tree = await api.tree(id);
      set({ fsTree: tree });
    } catch {
      /* 树读取失败保持空 */
    }
    void get().loadGit();
    // 默认预览 scenes/main.vsc（存在与否不影响预览运行时的错误提示）
    set({ previewScene: 'main.vsc', previewToken: Date.now() });
  },

  openFirstProject: () => {
    const p = get().projects[0];
    if (p) void get().openProject(p.id);
  },

  backToHub: () => {
    set({ view: 'hub', currentProjectId: null, fsTree: [], tabs: [], activeTabId: null, activePane: 'editor', diagnostics: [] });
    void get().loadProjects();
  },

  openFile: async (path, name) => {
    const pid = get().currentProjectId;
    if (!pid) return;
    const existing = get().tabs.find((t) => t.path === path);
    if (existing) {
      set({ activeTabId: existing.id, activePane: 'editor' });
      return;
    }
    let content = '';
    try {
      content = await api.file(pid, path);
    } catch {
      content = '';
    }
    const id = 't_' + Math.random().toString(36).slice(2, 8);
    const tab: EditorTab = { id, path, name, dirty: false, content };
    const patch: Partial<EditorState> = { tabs: [...get().tabs, tab], activeTabId: id, activePane: 'editor' };
    // 场景文件自动成为预览目标
    const scenesPrefix = 'scenes/';
    if (path.startsWith(scenesPrefix) && path.endsWith('.vsc')) {
      patch.previewScene = path.slice(scenesPrefix.length);
      patch.previewToken = Date.now();
    }
    set(patch as EditorState);
  },

  openPreview: () => set({ activePane: 'preview' }),

  closeTab: (id) => {
    set((s) => {
      const idx = s.tabs.findIndex((t) => t.id === id);
      const tabs = s.tabs.filter((t) => t.id !== id);
      let active = s.activeTabId;
      if (active === id) {
        active = tabs[idx] ? tabs[idx].id : tabs[idx - 1] ? tabs[idx - 1].id : tabs[0]?.id ?? null;
      }
      return { tabs, activeTabId: active };
    });
  },

  closeOthers: (id) =>
    set((s) => {
      const tabs = s.tabs.filter((t) => t.id === id);
      const activeTabId = tabs.some((t) => t.id === s.activeTabId) ? s.activeTabId : tabs[tabs.length - 1]?.id ?? null;
      return { tabs, activeTabId };
    }),

  closeRight: (id) =>
    set((s) => {
      const idx = s.tabs.findIndex((t) => t.id === id);
      if (idx < 0) return {};
      const tabs = s.tabs.slice(0, idx + 1);
      const activeTabId = tabs.some((t) => t.id === s.activeTabId) ? s.activeTabId : tabs[tabs.length - 1]?.id ?? null;
      return { tabs, activeTabId };
    }),

  closeSaved: () =>
    set((s) => {
      const tabs = s.tabs.filter((t) => t.dirty);
      const activeTabId = tabs.some((t) => t.id === s.activeTabId) ? s.activeTabId : tabs[tabs.length - 1]?.id ?? null;
      return { tabs, activeTabId };
    }),

  closeAll: () => set({ tabs: [], activeTabId: null, activePane: 'editor' }),

  updateContent: (id, content) =>
    set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, content, dirty: true } : t)) })),

  saveTab: async (id) => {
    const pid = get().currentProjectId;
    const tab = get().tabs.find((t) => t.id === id);
    if (!pid || !tab) return;
    try {
      await api.save(pid, tab.path, tab.content);
      set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, dirty: false } : t)) }));
      get().pushOutput(`${stamp()} 已保存 ${tab.path}`);
      // 场景文件保存后刷新预览
      if (tab.path.startsWith('scenes/') && tab.path.endsWith('.vsc')) {
        set((s) => ({ previewScene: tab.path.slice('scenes/'.length), previewToken: s.previewToken + 1 }));
      }
      // 保存后更新文件树 git 状态（M/U/D）
      void get().loadGit();
      if (tab.path === '.vep') void get().loadProjects();
    } catch (e) {
      get().pushOutput(`${stamp()} 保存失败 ${tab.path}：${(e as Error).message}`);
    }
  },

  saveActive: async () => {
    const id = get().activeTabId;
    if (id) await get().saveTab(id);
  },

  saveAll: async () => {
    const dirty = get().tabs.filter((t) => t.dirty).map((t) => t.id);
    for (const id of dirty) await get().saveTab(id);
  },

  createProject: async (input) => {
    const m = await api.create(input);
    await get().loadProjects();
    await get().openProject((m as { id: string }).id);
  },

  createProjectAt: async (input) => {
    const m = await api.createAt(input);
    await get().loadProjects();
    await get().openProject((m as { id: string }).id);
  },

  importVep: async (vep, _fileName) => {
    const input: CreateProjectInput = {
      name: vep.app?.name || 'imported',
      title: vep.app?.title || vep.app?.name || 'imported',
      author: vep.author,
      version: vep.version,
      theme: vep.app?.theme || 'default',
      engine: vep.engine,
      engineVersion: vep.engineVersion,
      logo: vep.app?.logo,
    };
    await get().createProject(input);
  },

  buildCurrent: async () => {
    const pid = get().currentProjectId;
    if (!pid) return;
    set({ buildStatus: 'building' });
    get().pushOutput(`${stamp()} 开始构建…`);
    try {
      const r = await api.build(pid);
      for (const line of r.log ?? []) get().pushOutput(line);
      set({ buildStatus: r.ok ? 'done' : 'error' });
      void get().refreshTree();
    } catch (e) {
      get().pushOutput(`${stamp()} 构建失败：${(e as Error).message}`);
      set({ buildStatus: 'error' });
    }
    setTimeout(() => set({ buildStatus: 'idle' }), 4000);
  },

  requestReveal: (id, line) => set({ reveal: { id, line } }),

  setPreviewScene: (rel) => set((s) => ({ previewScene: rel, previewToken: s.previewToken + 1, activePane: 'preview' })),

  runCurrentScene: () => {
    const tab = get().tabs.find((t) => t.id === get().activeTabId);
    const rel = tab && tab.path.startsWith('scenes/') ? tab.path.slice('scenes/'.length) : get().previewScene;
    if (rel) get().setPreviewScene(rel);
    else set({ activePane: 'preview' });
  },

  pushOutput: (line) => set((s) => ({ output: [...s.output, line].slice(-300) })),

  clearOutput: () => set({ output: [] }),

  setDiagnostics: (diagnostics) => set({ diagnostics }),

  refreshTree: async () => {
    const pid = get().currentProjectId;
    if (!pid) return;
    try {
      set({ fsTree: await api.tree(pid) });
    } catch {
      /* 忽略 */
    }
    void get().loadGit();
  },

  loadGit: async () => {
    const pid = get().currentProjectId;
    if (!pid) return;
    try {
      const g = await api.gitStatus(pid);
      set({ gitBranch: g.branch, gitAhead: g.ahead, gitBehind: g.behind });
    } catch {
      set({ gitBranch: '', gitAhead: 0, gitBehind: 0 });
    }
  },

  scaffold: async (input) => {
    const r = await api.scaffold(input);
    await get().refreshTree();
    get().pushOutput(`${stamp()} 已创建：${(r.created || []).join('、')}`);
    return r.created || [];
  },

  uploadFile: async (rel, base64) => {
    const pid = get().currentProjectId;
    if (!pid) return;
    await api.upload(pid, rel, base64);
    await get().refreshTree();
    get().pushOutput(`${stamp()} 已导入资源 ${rel}`);
  },

  updateProjectMeta: async (patch) => {
    const pid = get().currentProjectId;
    if (!pid) return;
    await api.setProjectMeta(pid, patch);
    await get().loadProjects();
    get().pushOutput(`${stamp()} 工程设置已更新`);
  },

  fsCreate: async (parentDir, kind, name) => {
    const pid = get().currentProjectId;
    if (!pid) return false;
    const clean = name.trim().replace(/[\\/:*?"<>|]/g, '');
    if (!clean) return false;
    const rel = parentDir ? `${parentDir}/${clean}` : clean;
    try {
      const r = await api.fsOp(pid, kind === 'dir' ? 'newdir' : 'newfile', { path: rel });
      if (r.error) {
        get().pushOutput(`${stamp()} 创建失败：${r.error}`);
        return false;
      }
      await get().refreshTree();
      get().pushOutput(`${stamp()} 已创建 ${rel}`);
      if (kind === 'file') void get().openFile(rel, clean);
      return true;
    } catch (e) {
      get().pushOutput(`${stamp()} 创建失败：${(e as Error).message}`);
      return false;
    }
  },

  fsRename: async (p, newName) => {
    const pid = get().currentProjectId;
    if (!pid) return false;
    const cur = p.split('/').pop() || '';
    const clean = newName.trim().replace(/[\\/:*?"<>|]/g, '');
    if (!clean || clean === cur) return false;
    const idx = p.lastIndexOf('/');
    const parent = idx >= 0 ? p.slice(0, idx) : '';
    const to = parent ? `${parent}/${clean}` : clean;
    try {
      const r = await api.fsOp(pid, 'rename', { from: p, to });
      if (r.error) {
        get().pushOutput(`${stamp()} 重命名失败：${r.error}`);
        return false;
      }
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.path === p ? { ...t, path: to, name: clean } : t.path.startsWith(p + '/') ? { ...t, path: to + t.path.slice(p.length) } : t,
        ),
      }));
      await get().refreshTree();
      get().pushOutput(`${stamp()} 已重命名 ${p} → ${to}`);
      return true;
    } catch (e) {
      get().pushOutput(`${stamp()} 重命名失败：${(e as Error).message}`);
      return false;
    }
  },

  fsDelete: async (p) => {
    const pid = get().currentProjectId;
    if (!pid) return false;
    try {
      const r = await api.fsOp(pid, 'delete', { path: p });
      if (r.error) {
        get().pushOutput(`${stamp()} 删除失败：${r.error}`);
        return false;
      }
      set((s) => {
        const tabs = s.tabs.filter((t) => t.path !== p && !t.path.startsWith(p + '/'));
        const activeTabId = tabs.some((t) => t.id === s.activeTabId) ? s.activeTabId : tabs[tabs.length - 1]?.id ?? null;
        return { tabs, activeTabId };
      });
      await get().refreshTree();
      get().pushOutput(`${stamp()} 已删除 ${p}`);
      return true;
    } catch (e) {
      get().pushOutput(`${stamp()} 删除失败：${(e as Error).message}`);
      return false;
    }
  },

  requestFormat: () => set((s) => ({ formatSignal: s.formatSignal + 1 })),

  editorCmd: null,
  runEditorCmd: (id) => set((s) => ({ editorCmd: { id, n: (s.editorCmd?.n ?? 0) + 1 } })),
  bottomPanel: 'output',
  showBottomPanel: (bottomPanel) => set({ bottomPanel }),

  previewActiveFile: async () => {
    const tab = get().tabs.find((t) => t.id === get().activeTabId);
    const pid = get().currentProjectId;
    if (!tab || !pid) return;
    try {
      if (tab.path.endsWith('.md') || tab.path.endsWith('.markdown')) {
        const j = await api.render({ project: pid, path: tab.path, content: tab.content, lang: 'markdown' });
        const w = window.open('', '_blank');
        if (w) {
          w.document.open();
          w.document.write(j.html);
          w.document.close();
        }
      } else if (tab.path.endsWith('.html')) {
        window.open(await api.fileUrl(pid, tab.path), '_blank');
      } else {
        get().pushOutput(`${stamp()} 预览仅支持 Markdown / HTML 文件`);
      }
    } catch (e) {
      get().pushOutput(`${stamp()} 预览失败：${(e as Error).message}`);
    }
  },
}));
