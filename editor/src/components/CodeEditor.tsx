import Editor, { OnMount } from '@monaco-editor/react';
import { useEffect, useRef } from 'react';
import { useEditorStore } from '../store';
import { useConfig } from '../config';
import { lsp } from '../lspClient';

function langFor(path: string): string {
  if (path.endsWith('.vsc')) return 'vsc';
  if (path.endsWith('.ts')) return 'typescript';
  if (path.endsWith('.js')) return 'javascript';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.html')) return 'html';
  if (path.endsWith('.css')) return 'css';
  if (path.endsWith('.lua')) return 'lua';
  if (path.endsWith('.md') || path.endsWith('.markdown')) return 'markdown';
  return 'plaintext';
}

// 注册一次各语言的格式化 provider（经 LSP 的 textDocument/formatting）
let formattersRegistered = false;
function registerFormatters(monaco: Parameters<OnMount>[1]) {
  if (formattersRegistered) return;
  formattersRegistered = true;
  const langs = ['vsc', 'javascript', 'typescript', 'json', 'html', 'css', 'lua', 'markdown'];
  for (const lang of langs) {
    monaco.languages.registerDocumentFormattingEditProvider(lang, {
      provideDocumentFormattingEdits(model: any) {
        return lsp
          .format(model.uri.toString())
          .then((edits: { range: { start: { line: number; character: number }; end: { line: number; character: number } }; text: string }[]) =>
            edits.map((e) => ({
              range: new monaco.Range(e.range.start.line + 1, e.range.start.character + 1, e.range.end.line + 1, e.range.end.character + 1),
              text: e.text,
            })),
          )
          .catch(() => []);
      },
    });
  }
}

export default function CodeEditor() {
  const tab = useEditorStore((s) => s.tabs.find((t) => t.id === s.activeTabId));
  const update = useEditorStore((s) => s.updateContent);
  const reveal = useEditorStore((s) => s.reveal);
  const theme = useConfig((s) => s.theme);
  const fontSize = useConfig((s) => s.fontSize);
  const wordWrap = useConfig((s) => s.wordWrap);
  const formatSignal = useEditorStore((s) => s.formatSignal);
  const editorCmd = useEditorStore((s) => s.editorCmd);
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const monacoRef = useRef<Parameters<OnMount>[1] | null>(null);

  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    registerFormatters(monaco);
    editor.onDidChangeCursorPosition((e) => {
      useEditorStore.getState().setCursor(e.position.lineNumber, e.position.column);
    });
  };

  useEffect(() => {
    if (!reveal || !tab || reveal.id !== tab.id || !editorRef.current) return;
    const ed = editorRef.current;
    ed.revealLineInCenter(reveal.line);
    ed.setPosition({ lineNumber: reveal.line, column: 1 });
    ed.focus();
  }, [reveal, tab]);

  // —— 一键格式化：监听 store 的 formatSignal，触发 Monaco 格式化动作 ——
  useEffect(() => {
    if (!formatSignal) return;
    void editorRef.current?.getAction('editor.action.formatDocument')?.run();
  }, [formatSignal]);

  // —— 菜单「编辑/选择」命令：执行 Monaco 动作（撤销/查找/多光标/剪贴板等） ——
  useEffect(() => {
    if (!editorCmd) return;
    const ed = editorRef.current;
    if (!ed) return;
    ed.focus();
    if (editorCmd.id === 'undo' || editorCmd.id === 'redo') ed.trigger('menu', editorCmd.id, null);
    else void ed.getAction(editorCmd.id)?.run();
  }, [editorCmd]);

  // —— LSP：把当前文档（任意语言）同步给语言服务器（补全/悬停/诊断/跳转/格式化）——
  useEffect(() => {
    if (!tab) return;
    const model = editorRef.current?.getModel();
    if (!model) return;
    const uri = model.uri.toString();
    const lang = langFor(tab.path);
    const timer = setTimeout(() => {
      void lsp
        .openDoc(uri, tab.content, lang, useEditorStore.getState().currentProjectId ?? undefined)
        .catch(() => undefined);
    }, 200);
    return () => clearTimeout(timer);
  }, [tab?.id, tab?.path, tab?.content]);

  // —— LSP 诊断 → Monaco 标记（按 uri 匹配模型，统一 owner 为 'lsp'）——
  useEffect(() => {
    const off = lsp.onDiagnostics((p) => {
      const monaco = monacoRef.current;
      if (!monaco) return;
      for (const model of monaco.editor.getModels()) {
        if (model.uri.toString() !== p.uri) continue;
        monaco.editor.setModelMarkers(
          model,
          'lsp',
          p.diagnostics.map((d) => ({
            severity: d.severity === 1 ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
            message: d.message,
            startLineNumber: d.range.start.line + 1,
            startColumn: d.range.start.character + 1,
            endLineNumber: d.range.end.line + 1,
            endColumn: d.range.end.character + 1,
          })),
        );
      }
    });
    return () => {
      off();
    };
  }, []);

  if (!tab) return <div className="editor-empty">从左侧选择文件开始编辑</div>;

  return (
    <Editor
      height="100%"
      theme={theme === 'dark' ? 'valita-dark' : 'light'}
      language={langFor(tab.path)}
      path={tab.path}
      value={tab.content}
      onMount={onMount}
      onChange={(v) => update(tab.id, v || '')}
      options={{ fontSize, minimap: { enabled: false }, automaticLayout: true, scrollBeyondLastLine: false, wordWrap: wordWrap ? 'on' : 'off' }}
    />
  );
}
