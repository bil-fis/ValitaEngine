export type ThumbnailMode = 'auto' | 'upload' | 'cover' | 'none';

export interface VepMeta {
  app: {
    name: string;
    title: string;
    theme?: string;
    letterbox?: string;
    window?: { width: number; height: number };
    /** 游戏 Logo 路径（相对工程根，如 resources/logo.png）；留空则使用引擎内置 logo */
    logo?: string;
  };
  author?: string;
  version?: string;
  thumbnail?: ThumbnailMode;
  plugins?: string[];
  addons?: string[];
  resource?: Record<string, string>;
  engine?: Record<string, unknown>;
  /** 引擎版本：'builtin' 或 GitHub tag/commit sha */
  engineVersion?: string;
  /** 配置 schema 版本，缺省视为 1（向后兼容，旧工程无此字段时按 1 处理） */
  schemaVersion?: number;
  /** 工程稳定标识（与注册表 id 对应），便于工程脱离注册表后自识别 */
  id?: string;
}

export interface Project {
  id: string;
  path: string;
  name: string;
  title: string;
  author?: string;
  version?: string;
  thumbnailMode: ThumbnailMode;
  vep: VepMeta;
}

export type GitStatus = 'M' | 'U' | 'A' | 'D' | 'R' | 'C' | 'I';

export interface FsNode {
  name: string;
  path: string;
  type: 'file' | 'dir';
  git?: GitStatus;
  children?: FsNode[];
}

export interface EditorTab {
  id: string;
  path: string;
  name: string;
  dirty: boolean;
  content: string;
}

export interface VscNode {
  line: number;
  kind: 'comment' | 'label' | 'command' | 'choiceItem' | 'meta';
  name: string;
  raw: string;
  args: string[];
  children?: VscNode[];
}

export interface VscGroup {
  line: number;
  name: string;
  children: VscNode[];
}

export interface SceneTree {
  file: string;
  groups: VscGroup[];
  labelCount: number;
  commandCount: number;
  diagnostics?: VscDiagnostic[];
}

export interface VscDiagnostic {
  line: number;
  start: number;
  end: number;
  message: string;
  severity: 1 | 2 | 3;
}
