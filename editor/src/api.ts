import { FsNode, SceneTree, VscDiagnostic, VepMeta } from './types';

// 前端与后端统一同源：开发期后端以 Vite 中间件形式挂载（/api、/p、/lsp），
// 不再依赖端口文件，从根本上消除「Failed to fetch」。
export async function backendBase(): Promise<string> {
  return '';
}

export async function lspUrl(): Promise<string> {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/lsp`;
}

async function call(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, init);
  if (!res.ok) throw new Error(`API ${path} -> ${res.status}`);
  return res;
}

export interface ProjectSummary {
  id: string;
  name: string;
  title: string;
  author: string;
  version: string;
  theme: string;
}

export interface CreateProjectInput {
  name: string;
  title: string;
  author?: string;
  version?: string;
  theme?: string;
  engine?: Record<string, unknown>;
  engineVersion?: string;
  logo?: string;
}

/** 在用户选择的本机绝对目录创建工程（放弃内置 workspace） */
export interface CreateProjectAtInput {
  name: string;
  title: string;
  author?: string;
  version?: string;
  theme?: string;
  engine?: Record<string, unknown>;
  dir: string;
  /** 空白工程：不写入示例剧本 */
  blank?: boolean;
  /** 引擎版本：'builtin' 或 GitHub tag/commit sha */
  engineVersion?: string;
}

export interface DirList {
  path: string;
  parent: string | null;
  drives: { name: string; path: string }[];
  dirs: { name: string; path: string }[];
}

export interface ScaffoldInput {
  project: string;
  kind: 'scene' | 'theme' | 'plugin' | 'addon';
  name: string;
  chapter?: string;
}

export const api = {
  projects: () => call('/api/projects').then((r) => r.json() as Promise<ProjectSummary[]>),
  create: (input: CreateProjectInput) =>
    call('/api/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }).then((r) => r.json()),
  createAt: (input: CreateProjectAtInput) =>
    call('/api/projects/at', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }).then((r) => r.json()),
  dirs: (p: string) =>
    call(`/api/dirs?path=${encodeURIComponent(p)}`).then((r) => r.json() as Promise<DirList>),
  mkdir: (parent: string, name: string) =>
    call('/api/mkdir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: parent, name }) }).then((r) => r.json() as Promise<{ path: string; ok: boolean }>),
  tree: (id: string) => call(`/api/tree?project=${encodeURIComponent(id)}`).then((r) => r.json() as Promise<FsNode[]>),
  file: async (id: string, rel: string): Promise<string> => {
    const j = (await call(`/api/file?project=${encodeURIComponent(id)}&path=${encodeURIComponent(rel)}`).then((r) => r.json())) as { content: string };
    return j.content;
  },
  save: (id: string, rel: string, content: string) =>
    call(`/api/file?project=${encodeURIComponent(id)}&path=${encodeURIComponent(rel)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain' },
      body: content,
    }),
  build: (id: string) =>
    call(`/api/build?project=${encodeURIComponent(id)}`, { method: 'POST' }).then((r) => r.json() as Promise<BuildResult>),
  buildLog: (id: string) =>
    call(`/api/build/log?project=${encodeURIComponent(id)}`).then((r) => r.json() as Promise<{ lines: string[] }>),
  preview: async (id: string, scene: string): Promise<string> => {
    const j = (await call(`/api/preview?project=${encodeURIComponent(id)}&scene=${encodeURIComponent(scene)}`).then((r) => r.json())) as { url: string };
    return j.url;
  },
  scene: (id: string, rel: string) =>
    call(`/api/scene?project=${encodeURIComponent(id)}&path=${encodeURIComponent(rel)}`).then((r) => r.json() as Promise<SceneTree>),
  sceneLive: (id: string, rel: string, content: string) =>
    call('/api/scene', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: id, path: rel, content }),
    }).then((r) => r.json() as Promise<SceneTree>),
  diagnostics: (id: string, rel: string, content: string) =>
    call('/api/diagnostics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: id, path: rel, content }),
    }).then((r) => r.json() as Promise<{ diagnostics: VscDiagnostic[] }>),
  labels: (id: string, rel: string) =>
    call(`/api/labels?project=${encodeURIComponent(id)}&path=${encodeURIComponent(rel)}`).then((r) => r.json() as Promise<{ labels: { name: string; line: number }[] }>),
  scaffold: (input: ScaffoldInput) =>
    call('/api/scaffold', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }).then((r) => r.json() as Promise<{ ok: boolean; created: string[] }>),
  upload: (id: string, rel: string, base64: string) =>
    call(`/api/upload?project=${encodeURIComponent(id)}&path=${encodeURIComponent(rel)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: base64,
    }).then((r) => r.json() as Promise<{ ok: boolean; path: string; size: number }>),
  projectMeta: (id: string) => call(`/api/project-meta?project=${encodeURIComponent(id)}`).then((r) => r.json() as Promise<ProjectMetaFull>),
  search: (id: string, q: string) =>
    call(`/api/search?project=${encodeURIComponent(id)}&q=${encodeURIComponent(q)}`).then((r) => r.json() as Promise<{ results: SearchResult[] }>),
  extensions: (id: string) =>
    call(`/api/extensions?project=${encodeURIComponent(id)}`).then((r) => r.json() as Promise<{ extensions: ExtensionInfo[] }>),
  setProjectMeta: (id: string, patch: Partial<ProjectMetaFull>) =>
    call(`/api/project-meta?project=${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).then((r) => r.json() as Promise<ProjectMetaFull>),
  fsOp: (id: string, op: 'newfile' | 'newdir' | 'rename' | 'delete', payload: { path?: string; from?: string; to?: string; content?: string }) =>
    call(`/api/fs?project=${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op, ...payload }),
    }).then((r) => r.json() as Promise<{ ok?: boolean; path?: string; error?: string }>),
  exportUrl: (id: string) => `/api/export?project=${encodeURIComponent(id)}`,
  fileUrl: (id: string, rel: string) => `/p/${id}/${rel.split('/').map(encodeURIComponent).join('/')}`,
  gitStatus: (id: string) =>
    call(`/api/git-status?project=${encodeURIComponent(id)}`).then((r) => r.json() as Promise<{ branch: string; ahead: number; behind: number; tracked: number }>),
  engineVersions: () =>
    call('/api/engine-versions').then((r) => r.json() as Promise<EngineVersions>),
  render: (input: { project: string; path?: string; content?: string; lang: 'markdown' | 'html' }) =>
    call('/api/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }).then((r) => r.json() as Promise<{ html: string }>),
};

export interface BuildResult {
  ok: boolean;
  dist?: string;
  files?: number;
  problems?: number;
  scenes?: number;
  log?: string[];
  error?: string;
}

export interface ProjectMetaFull {
  id: string;
  name: string;
  title: string;
  author: string;
  version: string;
  theme: string;
  engine: Record<string, unknown>;
  thumbnailMode: 'auto' | 'upload' | 'cover' | 'none';
  engineVersion?: string;
  logo?: string;
}

export interface EngineVersion {
  ref: string;
  sha: string;
  label: string;
  kind: 'tag' | 'commit' | 'builtin';
  date?: string;
  message?: string;
}

export interface EngineVersions {
  builtin: EngineVersion;
  versions: EngineVersion[];
}

export interface SearchResult {
  file: string;
  line: number;
  text: string;
  type: 'content' | 'name';
}

export interface ExtensionInfo {
  kind: 'plugins' | 'addons';
  dir: string;
  name: string;
  version: string;
  description: string;
  enabled: boolean;
}

export type { VepMeta };
