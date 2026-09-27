// 极简 LSP 客户端：经 WebSocket 与后端 @valita/vsc-lsp 通信（真实 JSON-RPC / 动态端口）。
import { lspUrl } from './api';
import { useEditorStore } from './store';

type AnyObj = Record<string, unknown>;
type Pending = { resolve: (v: unknown) => void; reject: (e: unknown) => void };

export interface LspPosition {
  line: number; // 0-based
  character: number;
}

export interface PublishDiagnosticsParams {
  uri: string;
  diagnostics: { range: { start: LspPosition; end: LspPosition }; message: string; severity?: number }[];
}

class LspClient {
  private ws: WebSocket | null = null;
  private seq = 0;
  private pending = new Map<number, Pending>();
  private diagHandlers = new Set<(p: PublishDiagnosticsParams) => void>();
  private conn: Promise<void> | null = null;
  private opened = new Set<string>();
  private versions = new Map<string, number>();

  ensure(): Promise<void> {
    if (!this.conn) this.conn = this.connect();
    return this.conn;
  }

  private async connect(): Promise<void> {
    const url = await lspUrl();
    const ws = new WebSocket(url);
    this.ws = ws;
    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error('LSP 服务未就绪'));
      ws.onclose = () => reject(new Error('LSP 连接关闭'));
    });
    ws.onmessage = (ev) => {
      try {
        this.receive(JSON.parse(String(ev.data)) as AnyObj);
      } catch {
        /* 忽略非法消息 */
      }
    };
    await this.send('initialize', {
      processId: null,
      rootUri: null,
      capabilities: {},
      initializationOptions: { project: useEditorStore.getState().currentProjectId || '' },
      workspaceFolders: null,
    });
    this.notify('initialized', {});
  }

  private receive(msg: AnyObj) {
    const id = msg.id as number | undefined;
    if (id != null) {
      const p = this.pending.get(id);
      if (!p) return;
      this.pending.delete(id);
      if (msg.error) p.reject(msg.error);
      else p.resolve(msg.result);
      return;
    }
    if (msg.method === 'textDocument/publishDiagnostics') {
      for (const h of this.diagHandlers) h(msg.params as PublishDiagnosticsParams);
    }
  }

  private send(method: string, params: unknown): Promise<any> {
    const id = ++this.seq;
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params });
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws?.send(payload);
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`${method} 超时`));
        }
      }, 8000);
    });
  }

  private async request(method: string, params: unknown): Promise<any> {
    await this.ensure();
    return this.send(method, params);
  }

  private notify(method: string, params: unknown) {
    this.ws?.send(JSON.stringify({ jsonrpc: '2.0', method, params }));
  }

  unavailable(): boolean {
    return this.ws === null || this.ws.readyState !== WebSocket.OPEN;
  }

  async openDoc(uri: string, text: string, languageId = 'vsc', project?: string): Promise<void> {
    if (this.opened.has(uri)) {
      await this.changeDoc(uri, text);
      return;
    }
    this.opened.add(uri);
    this.versions.set(uri, 1);
    this.notify('textDocument/didOpen', { textDocument: { uri, languageId, version: 1, text, project } });
  }

  async changeDoc(uri: string, text: string): Promise<void> {
    if (!this.opened.has(uri)) {
      await this.openDoc(uri, text);
      return;
    }
    const version = (this.versions.get(uri) ?? 1) + 1;
    this.versions.set(uri, version);
    this.notify('textDocument/didChange', {
      textDocument: { uri, version },
      contentChanges: [{ text }],
    });
  }

  async completion(uri: string, position: LspPosition): Promise<any> {
    return this.request('textDocument/completion', { textDocument: { uri }, position });
  }

  async hover(uri: string, position: LspPosition): Promise<any> {
    return this.request('textDocument/hover', { textDocument: { uri }, position });
  }

  async definition(uri: string, position: LspPosition): Promise<any> {
    return this.request('textDocument/definition', { textDocument: { uri }, position });
  }

  async format(uri: string): Promise<any> {
    return this.request('textDocument/formatting', {
      textDocument: { uri },
      options: { tabSize: 2, insertSpaces: true },
    });
  }

  onDiagnostics(cb: (p: PublishDiagnosticsParams) => void) {
    this.diagHandlers.add(cb);
    return () => this.diagHandlers.delete(cb);
  }

  /** 工程切换时通知 LSP（同一连接按工程级别解析跨文件跳转） */
  setProject(project: string) {
    this.notify('workspace/didChangeProject', { project });
  }
}

export const lsp = new LspClient();
