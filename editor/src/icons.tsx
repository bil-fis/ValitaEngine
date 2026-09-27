import React from 'react';

type IconProps = { size?: number; className?: string } & React.SVGProps<SVGSVGElement>;

// —— Iconify 图标（经 UnoCSS presetIcons 渲染，lucide 集合，本地解析）——
// 用 <span class="i-lucide:xxx"> 渲染，mask 模式继承 currentColor，跟随主题文字色。
function Iconify({ name, size = 18, className = '' }: { name: string } & IconProps) {
  return (
    <span
      className={`${name} ${className}`}
      style={{ fontSize: size, width: size, height: size, display: 'inline-block', lineHeight: 1 }}
      aria-hidden
    />
  );
}

export const IconProject = (p: IconProps) => <Iconify name="i-lucide:folder-open" {...p} />;
export const IconExplorer = (p: IconProps) => <Iconify name="i-lucide:files" {...p} />;
export const IconSearch = (p: IconProps) => <Iconify name="i-lucide:search" {...p} />;
export const IconRun = (p: IconProps) => <Iconify name="i-lucide:play" {...p} />;
export const IconExtensions = (p: IconProps) => <Iconify name="i-lucide:blocks" {...p} />;
export const IconSettings = (p: IconProps) => <Iconify name="i-lucide:settings" {...p} />;
export const IconSun = (p: IconProps) => <Iconify name="i-lucide:sun" {...p} />;
export const IconMoon = (p: IconProps) => <Iconify name="i-lucide:moon" {...p} />;
export const IconPlus = (p: IconProps) => <Iconify name="i-lucide:plus" {...p} />;
export const IconImport = (p: IconProps) => <Iconify name="i-lucide:download" {...p} />;
export const IconFile = (p: IconProps) => <Iconify name="i-lucide:file" {...p} />;

// —— Valita 专有品牌图标（保持手写 SVG，不进入 Iconify）——
export const IconVsc = ({ size = 16, className = '' }: { size?: number; className?: string }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden>
    <rect x="4" y="8" width="24" height="18" rx="3" fill="#7c3aed" />
    <path d="M4 11.4a3 3 0 0 1 3-3h18a3 3 0 0 1 3 3v2.6H4z" fill="#4c1d95" />
    <path d="M7 8.4 11 12M14 8.4 18 12M21 8.4 25 12" stroke="#c4b5fd" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <path d="M13 16.4l6 3.6-6 3.6z" fill="#ffffff" />
  </svg>
);

export const IconVep = ({ size = 16, className = '' }: { size?: number; className?: string }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden>
    <path d="M8 4h11l5 5v19a1.6 1.6 0 0 1-1.6 1.6H8A1.6 1.6 0 0 1 6.4 28V5.6A1.6 1.6 0 0 1 8 4z" fill="#fbbf24" />
    <path d="M19 4v5h5z" fill="#d97706" />
    <circle cx="15.6" cy="19" r="3.2" fill="#ffffff" />
    <g stroke="#ffffff" strokeWidth="1.7" strokeLinecap="round">
      <path d="M15.6 13.5v1.6M15.6 23.3v1.6M10.3 19h1.6M19.3 19h1.6M11.2 14.6l1.1 1.1M19 21.3l1.1 1.1M19 16.7l1.1-1.1M11.2 23.4l1.1-1.1" />
    </g>
  </svg>
);

import { getIconForFile, getIconForFolder, getIconForOpenFolder, DEFAULT_FILE } from 'vscode-icons-js';

const ICON_BASE = '/icons/';

export function FileIcon({ name, isDir, open, size = 16, className = '' }: { name: string; isDir?: boolean; open?: boolean; size?: number; className?: string }) {
  const lower = name.toLowerCase();
  const ext = lower.includes('.') ? lower.split('.').pop()! : '';
  if (ext === 'vsc') return <IconVsc size={size} className={'ficon ' + className} />;
  if (lower === '.vep' || ext === 'vep') return <IconVep size={size} className={'ficon ' + className} />;

  let file = DEFAULT_FILE;
  if (isDir) {
    file = open ? getIconForOpenFolder(name) : getIconForFolder(name);
  } else {
    const f = getIconForFile(name);
    if (f) file = f;
  }
  const src = ICON_BASE + file;
  return (
    <img
      src={src}
      width={size}
      height={size}
      className={'ficon ' + className}
      alt=""
      draggable={false}
      onError={(e) => {
        const el = e.currentTarget;
        if (el.src !== location.origin + ICON_BASE + DEFAULT_FILE) el.src = ICON_BASE + DEFAULT_FILE;
      }}
    />
  );
}
