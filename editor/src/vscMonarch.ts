import { loader } from '@monaco-editor/react';
import { VSC_COMMANDS } from './vscCommands';
import { lsp } from './lspClient';
import { useEditorStore } from './store';

let done = false;

// 注册 .vsc 的 Monaco 语言（Monarch 语法高亮 + 命令补全）+ 暗色主题。
export function ensureVscLanguage() {
  if (done) return;
  done = true;
  loader.init().then((monaco) => {
    const ids = monaco.languages.getLanguages().map((l: { id: string }) => l.id);
    if (!ids.includes('vsc')) {
      monaco.languages.register({ id: 'vsc', extensions: ['.vsc'], aliases: ['Valita Script', 'vsc'] });
      monaco.languages.setMonarchTokensProvider('vsc', {
        defaultToken: '',
        tokenizer: {
          root: [
            [/\/\/.*$/, 'comment'],
            [/@[\w]+/, 'keyword'],
            [/^\s*:[\w]+/, 'type'],
            [/"/, 'string', '@string'],
            [/\{[\w./]+\}/, 'variable.predefined'],
            [/#[\w]+/, 'variable'],
            [/\d+(\.\d+)?/, 'number'],
          ],
          string: [
            [/[^"]+/, 'string'],
            [/"/, 'string', '@pop'],
          ],
        },
      });
    }
    monaco.editor.defineTheme('valita-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6a737d', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'c678dd' },
        { token: 'type', foreground: '61afef' },
        { token: 'string', foreground: '98c379' },
        { token: 'variable.predefined', foreground: 'e5c07b' },
        { token: 'variable', foreground: 'e06c75' },
        { token: 'number', foreground: 'd19a66' },
      ],
      colors: {
        'editor.background': '#1e1e1e',
      },
    });

    monaco.languages.registerCompletionItemProvider('vsc', {
      provideCompletionItems(model: import('monaco-editor').editor.ITextModel, position: import('monaco-editor').Position) {
        // LSP 可用时交给语言服务器，避免重复条目；不可用时用本地词典兜底。
        void lsp.ensure().catch(() => undefined);
        if (!lsp.unavailable()) return undefined;
        const line = model.getLineContent(position.lineNumber);
        const isLabel = line.trimStart().startsWith(':');
        const word = model.getWordUntilPosition(position);
        const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
        const suggestions = VSC_COMMANDS.filter((c) => (isLabel ? c.name.startsWith(':') : c.name.startsWith('@'))).map((c) => ({
          label: c.name,
          kind: monaco.languages.CompletionItemKind.Keyword,
          detail: c.detail,
          insertText: c.snippet,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        }));
        return { suggestions };
      },
    });

    // —— M3：真实 LSP 能力（补全/悬停/跳转）——
    const pos = (position: import('monaco-editor').Position) => ({ line: position.lineNumber - 1, character: position.column - 1 });
    const rangeOf = (r?: { start?: { line: number; character: number }; end?: { line: number; character: number } }) => ({
      startLineNumber: (r?.start?.line ?? 0) + 1,
      startColumn: (r?.start?.character ?? 0) + 1,
      endLineNumber: (r?.end?.line ?? 0) + 1,
      endColumn: (r?.end?.character ?? 0) + 1,
    });

    monaco.languages.registerCompletionItemProvider('vsc', {
      triggerCharacters: ['@', ':', '"'],
      provideCompletionItems: async (model: import('monaco-editor').editor.ITextModel, position: import('monaco-editor').Position) => {
        try {
          const result = await lsp.completion(model.uri.toString(), pos(position));
          const items: any[] = Array.isArray(result) ? result : result?.items ?? [];
          const word = model.getWordUntilPosition(position);
          const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
          return {
            suggestions: items.map((it) => ({
              label: it.label,
              kind: it.insertTextFormat === 2 ? monaco.languages.CompletionItemKind.Snippet : monaco.languages.CompletionItemKind.Field,
              detail: it.detail,
              insertText: it.insertText ?? it.label,
              insertTextRules: it.insertTextFormat === 2 ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
              range: it.textEdit ? rangeOf(it.textEdit.range ?? it.textEdit.insert) : range,
            })),
          };
        } catch {
          return undefined;
        }
      },
    });

    monaco.languages.registerHoverProvider('vsc', {
      provideHover: async (model: import('monaco-editor').editor.ITextModel, position: import('monaco-editor').Position) => {
        try {
          const h = await lsp.hover(model.uri.toString(), pos(position));
          if (!h) return null;
          const value = typeof h.contents === 'string' ? h.contents : (h.contents?.value ?? '');
          if (!value) return null;
          return { contents: [{ value }], range: rangeOf(h.range) };
        } catch {
          return null;
        }
      },
    });

    monaco.languages.registerDefinitionProvider('vsc', {
      provideDefinition: async (model: import('monaco-editor').editor.ITextModel, position: import('monaco-editor').Position) => {
        try {
          const d = await lsp.definition(model.uri.toString(), pos(position));
          const loc = Array.isArray(d) ? d[0] : d;
          if (!loc || !loc.file) return null;
          const file = loc.file;
          const name = file.split('/').pop() || file;
          // 在编辑器内打开目标文件并定位行（同文件/跨文件均适用）
          await useEditorStore.getState().openFile(file, name);
          const newId = useEditorStore.getState().activeTabId;
          if (newId) useEditorStore.getState().requestReveal(newId, loc.line);
          return { uri: monaco.Uri.parse('file:///' + file), range: rangeOf(loc.range) };
        } catch {
          return null;
        }
      },
    });
  });
}
