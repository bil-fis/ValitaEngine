import { useEditorStore } from '../store';
import { IconExplorer, IconSearch, IconRun, IconExtensions, IconSettings } from '../icons';

export default function ActivityBar() {
  const view = useEditorStore((s) => s.view);
  const sidebarView = useEditorStore((s) => s.sidebarView);
  const setSidebarView = useEditorStore((s) => s.setSidebarView);
  const openSettings = useEditorStore((s) => s.openSettings);
  const closeSettings = useEditorStore((s) => s.closeSettings);

  const inWorkspace = view === 'workspace';
  const is = (v: string) => inWorkspace && sidebarView === v;

  return (
    <nav className="activity">
      <button
        className={'act' + (is('explorer') ? ' active' : '')}
        title="资源管理器"
        onClick={() => setSidebarView('explorer')}
      >
        <IconExplorer />
      </button>
      <button
        className={'act' + (is('search') ? ' active' : '')}
        title="搜索"
        onClick={() => setSidebarView('search')}
      >
        <IconSearch />
      </button>
      <button className={'act' + (is('run') ? ' active' : '')} title="运行和调试" onClick={() => setSidebarView('run')}>
        <IconRun />
      </button>
      <button
        className={'act' + (is('extensions') ? ' active' : '')}
        title="扩展"
        onClick={() => setSidebarView('extensions')}
      >
        <IconExtensions />
      </button>
      <div className="activity-bottom">
        <button
          className={'act' + (view === 'settings' ? ' active' : '')}
          title="设置"
          onClick={() => (view === 'settings' ? closeSettings() : openSettings())}
        >
          <IconSettings />
        </button>
        <div className="avatar">V</div>
      </div>
    </nav>
  );
}
