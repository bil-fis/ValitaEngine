# Contributing to Valita Engine

[English](#english) | [中文](#中文)

---

## English

Thank you for your interest in contributing to Valita Engine! This document provides guidelines and instructions for contributing to the project.

### Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Code Style Guidelines](#code-style-guidelines)
- [Pull Request Process](#pull-request-process)
- [Reporting Issues](#reporting-issues)

### Code of Conduct

By participating in this project, you agree to maintain a respectful and inclusive environment:
- Be respectful to all contributors
- Use inclusive language
- Focus on constructive feedback
- Welcome newcomers and help them learn

### Getting Started

1. Fork the repository
2. Clone your fork locally:
```bash
git clone https://github.com/bil-fis/ValitaEngine.git
cd ValitaEngine
```

3. Create a new branch for your feature or bugfix:
```bash
git checkout -b feature/your-feature-name
```

4. Make your changes following the guidelines below

### Development Workflow

1. Write clean, documented code
2. Test your changes thoroughly
3. Ensure all existing tests pass
4. Commit your changes with clear messages
5. Push to your fork
6. Create a Pull Request

### Code Style Guidelines

#### JavaScript

- Use camelCase for variables and functions
- Use PascalCase for classes and constructors
- Use UPPER_SNAKE_CASE for constants
- Add JSDoc comments for all public functions
- Use 4 spaces for indentation (no tabs)
- Add semicolons at the end of statements

Example:
```javascript
/**
 * Plays background music
 * @param {string} url - URL of the BGM file
 */
function playBgm(url) {
    const audio = new Audio(url);
    audio.loop = true;
    audio.play();
}
```

#### CSS

- Use kebab-case for class names
- Group related styles together
- Add comments for complex styles
- Use 2 spaces for indentation

Example:
```css
.dialog-box {
    background: rgba(0, 0, 0, 0.7);
    padding: 20px;
}
```

#### HTML

- Use lowercase for tag names
- Close all tags properly
- Use semantic HTML elements
- Add meaningful comments

Example:
```html
<!-- Main game container -->
<div class="content-div">
</div>
```

#### Comments

- Write all comments in English
- Use JSDoc format for function documentation
- Add inline comments for complex logic
- Keep comments concise and clear

#### Naming Conventions

- Functions: `camelCase` with verb prefix (e.g., `playBgm`, `showCharacter`)
- Variables: `camelCase`
- Constants: `UPPER_SNAKE_CASE`
- Classes: `PascalCase`
- Files: `kebab-case` (e.g., `script-gen.js`)

### Documentation

The documentation site is built with VuePress 2 + `vuepress-theme-plume` and written in **Microsoft Learn style**:

- Start each article with a short intro, then an **"In this article"** (本文内容) TOC list of anchor links.
- Use clear `##` / `###` headings, tables for field/parameter references, and fenced code blocks.
- Explain **every item in detail** — each config field, each API function, and each script instruction should have its type, default, and behavior described.
- End with a **Next steps** (后续步骤) section linking related articles.
- New theme capabilities must be documented in both the guide and the API reference; Lua theme logic
  lives in the **Lua 运行时** guide and must describe the `api` / `root` / `comp` sandbox and the
  `themeApi` methods. Remember that theme Lua is **sandboxed**: it can only use `api`, `root`, `comp`
  and must not reach engine internals directly.
- Run `npm run docs:dev` to preview locally. Note: under rolldown-vite the SFC type resolution needs
  `vuePluginOptions.script.fs` (already configured in `docs/.vuepress/config.js`); do not remove it.

### Pull Request Process

1. Update documentation if needed
2. Ensure your code passes all tests
3. Update the CHANGELOG if applicable
4. Submit a Pull Request with:
   - Clear title describing the change
   - Detailed description of what was changed and why
   - References to related issues
   - Screenshots for UI changes (if applicable)

#### PR Title Format

- `feat:` for new features
- `fix:` for bug fixes
- `docs:` for documentation changes
- `style:` for code style changes
- `refactor:` for code refactoring
- `test:` for adding tests
- `chore:` for maintenance tasks

Example: `feat: Add character animation system`

#### PR Description Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
Describe how you tested your changes

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Comments added/updated
- [ ] Documentation updated
- [ ] No new warnings
```

### Reporting Issues

When reporting bugs or requesting features:

1. Search existing issues first
2. Use the issue template if available
3. Provide clear and detailed information:
   - Steps to reproduce
   - Expected behavior
   - Actual behavior
   - Screenshots or error messages
   - Environment details (browser, OS)

### Release Process (Valita Editor)

- Bump the version in root `package.json` (SemVer; pre-releases use the `-alpha.N` suffix).
- `npm run editor:init` then `npm run editor:build` — builds the engine, editor frontend and docs,
  stages `editor/app`, runs electron-builder (asar) and zips `editor/release/ValitaEditor-<version>-win.zip`.
- The editor icon defaults to the repository-root `logo.jpg` (auto-converted via ffmpeg); override by
  replacing `editor/icon.png` before running the build.
- Tag and push: `git tag -a v<version> -m "ValitaEditor <version>" && git push origin v<version>`.
- Upload the zip to the GitHub Release for that tag.

### Questions or Concerns?

Feel free to open an issue for questions about contributing or the project in general.

---

## 中文

感谢您对 Valita Engine 的贡献兴趣！本文档提供了为项目贡献的指南和说明。

### 目录

- [行为准则](#行为准则)
- [入门指南](#入门指南)
- [开发流程](#开发流程)
- [代码风格指南](#代码风格指南)
- [Pull Request 流程](#pull-request-流程)
- [报告问题](#报告问题)

### 行为准则

参与本项目即表示您同意维护一个尊重和包容的环境：
- 尊重所有贡献者
- 使用包容性语言
- 专注于建设性反馈
- 欢迎新手并帮助他们学习

### 入门指南

1. Fork 本仓库
2. 本地克隆您的 fork：
```bash
git clone https://github.com/bil-fis/ValitaEngine.git
cd ValitaEngine
```

3. 为您的功能或修复创建新分支：
```bash
git checkout -b feature/your-feature-name
```

4. 按照以下准则进行更改

### 开发流程

1. 编写整洁、有文档的代码
2. 彻底测试您的更改
3. 确保所有现有测试通过
4. 使用清晰的提交信息提交更改
5. 推送到您的 fork
6. 创建 Pull Request

### 代码风格指南

#### JavaScript

- 变量和函数使用驼峰命名法（camelCase）
- 类和构造函数使用帕斯卡命名法（PascalCase）
- 常量使用大写下划线命名法（UPPER_SNAKE_CASE）
- 为所有公共函数添加 JSDoc 注释
- 使用 4 个空格缩进（不使用制表符）
- 语句末尾添加分号

示例：
```javascript
/**
 * 播放背景音乐
 * @param {string} url - BGM 文件的 URL
 */
function playBgm(url) {
    const audio = new Audio(url);
    audio.loop = true;
    audio.play();
}
```

#### CSS

- 类名使用短横线命名法（kebab-case）
- 将相关样式分组
- 为复杂样式添加注释
- 使用 2 个空格缩进

示例：
```css
.dialog-box {
    background: rgba(0, 0, 0, 0.7);
    padding: 20px;
}
```

#### HTML

- 标签名使用小写
- 正确关闭所有标签
- 使用语义化 HTML 元素
- 添加有意义的注释

示例：
```html
<!-- 主游戏容器 -->
<div class="content-div">
</div>
```

#### 注释

- 所有注释使用英文编写
- 使用 JSDoc 格式编写函数文档
- 为复杂逻辑添加行内注释
- 保持注释简洁清晰

#### 命名约定

- 函数：使用驼峰命名法，以动词开头（如 `playBgm`、`showCharacter`）
- 变量：使用驼峰命名法
- 常量：使用大写下划线命名法
- 类：使用帕斯卡命名法
- 文件：使用短横线命名法（如 `script-gen.js`）

### 文档

文档站点使用 VuePress 2 + `vuepress-theme-plume` 构建，采用 **Microsoft Learn 风格** 撰写：

- 每篇文章开头给出简短引言，再列出「本文内容」锚点目录。
- 使用清晰的 `##` / `###` 标题，字段/参数用表格，代码用围栏代码块。
- **逐条详细说明**：每个配置项、每个 API 函数、每条脚本指令都应说明其类型、默认值与行为。
- 结尾给出「后续步骤」并链接相关文章。
- 新增主题能力须同时在指南与 API 参考中说明；主题 Lua 逻辑归入「Lua 运行时」指南，需描述
  `api` / `root` / `comp` 沙箱与 `themeApi` 方法。注意主题 Lua 为**沙箱环境**：只能使用
  `api`、`root`、`comp`，不得直接访问引擎内部。
- 本地预览运行 `npm run docs:dev`。注意：rolldown-vite 下 SFC 类型解析需要
  `vuePluginOptions.script.fs`（已在 `docs/.vuepress/config.js` 配置），请勿移除。

### Pull Request 流程

1. 如需要，更新文档
2. 确保您的代码通过所有测试
3. 如适用，更新 CHANGELOG
4. 提交 Pull Request，包含：
   - 清晰的标题描述更改内容
   - 详细的更改说明和原因
   - 相关问题的引用
   - UI 更改的截图（如适用）

#### PR 标题格式

- `feat:` 用于新功能
- `fix:` 用于错误修复
- `docs:` 用于文档更改
- `style:` 用于代码样式更改
- `refactor:` 用于代码重构
- `test:` 用于添加测试
- `chore:` 用于维护任务

示例：`feat: 添加角色动画系统`

#### PR 描述模板

```markdown
## 描述
更改的简要说明

## 更改类型
- [ ] 错误修复
- [ ] 新功能
- [ ] 破坏性更改
- [ ] 文档更新

## 测试
描述您如何测试更改

## 检查清单
- [ ] 代码遵循风格指南
- [ ] 完成自我审查
- [ ] 添加/更新注释
- [ ] 更新文档
- [ ] 没有新的警告
```

### 报告问题

报告错误或请求功能时：

1. 先搜索现有问题
2. 如可用，使用问题模板
3. 提供清晰详细的信息：
   - 复现步骤
   - 预期行为
   - 实际行为
   - 截图或错误消息
   - 环境详情（浏览器、操作系统）

### 发布流程（Valita Editor）

- 在根 `package.json` 中更新版本号（语义化版本；预发布使用 `-alpha.N` 后缀）。
- 依次 `npm run editor:init`、`npm run editor:build`：构建引擎、编辑器前端与文档，暂存 `editor/app`，
  经 electron-builder 打包为 asar，并压缩 `editor/release/ValitaEditor-<version>-win.zip`。
- 编辑器图标默认使用根 `logo.jpg`（经 ffmpeg 自动转换）；如需自定义可在构建前替换 `editor/icon.png`。
- 打标签并推送：`git tag -a v<version> -m "ValitaEditor <version>" && git push origin v<version>`。
- 将该 zip 作为对应标签的 GitHub Release 资源上传。

### 有问题或疑问？

如有关于贡献或项目的问题，欢迎提出 issue。