import * as monaco from 'monaco-editor';
import { loader } from '@monaco-editor/react';

// 使用本地打包的 monaco-editor（而非 @monaco-editor/loader 默认的 jsdelivr CDN）。
// worker 由 vite-plugin-monaco-editor 在 index.html 注入的 MonacoEnvironment 提供。
loader.config({ monaco });

export {};
