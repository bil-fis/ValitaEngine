// VSCode 插件入口：直接复用 @valita/vsc-lsp（同一服务器，stdio 模式）。
const path = require('node:path');
const vscode = require('vscode');
const { LanguageClient, TransportKind } = require('vscode-languageclient/node');

let client;

function serverOptions() {
  const cfg = vscode.workspace.getConfiguration('valita');
  const serverPath = cfg.get('serverPath') || path.join(__dirname, '..', '..', '..', 'backend', 'lspServer.ts');
  const args = cfg.get('serverArgs') || ['tsx', serverPath, '--stdio'];
  const command = cfg.get('serverCommand') || 'npx';
  return {
    run: { command, args, transport: TransportKind.stdio },
    debug: { command, args, transport: TransportKind.stdio },
  };
}

function clientOptions() {
  return {
    documentSelector: [{ scheme: 'file', language: 'vsc' }],
    synchronize: { fileEvents: vscode.workspace.createFileSystemWatcher('**/*.vsc') },
  };
}

function activate(context) {
  client = new LanguageClient('valitaVsc', 'Valita Script Language Server', serverOptions(), clientOptions());
  context.subscriptions.push(client.start());
}

function deactivate() {
  return client ? client.stop() : undefined;
}

module.exports = { activate, deactivate };
