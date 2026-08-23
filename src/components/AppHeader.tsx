type Props = {
  activeView: 'play' | 'courses' | 'stats'
  saveStatus: string
  onNavigate: (view: 'play' | 'courses' | 'stats') => void
  onNewHole: () => void
  onImport: () => void
  onExport: () => void
}

export default function AppHeader({ activeView, saveStatus, onNavigate, onNewHole, onImport, onExport }: Props) {
  return (
    <header className="app-header">
      <div className="page-width header-inner">
        <button className="brand brand-button" onClick={() => onNavigate('play')} aria-label="Open hole tracker">
          <span className="brand-mark">FP</span>
          <span><strong>Fairway Plot</strong><small>Simulator shot tracker</small></span>
        </button>
        <nav className="header-actions" aria-label="App navigation">
          <div className="primary-nav">
            <button className={activeView === 'play' ? 'active' : ''} onClick={() => onNavigate('play')}>Play</button>
            <button className={activeView === 'courses' ? 'active' : ''} onClick={() => onNavigate('courses')}>Courses</button>
            <button className={activeView === 'stats' ? 'active' : ''} onClick={() => onNavigate('stats')}>Stats</button>
          </div>
          <span className="save-status"><i />{saveStatus}</span>
          <button className="text-button utility-action" onClick={onImport}>Import</button>
          <button className="text-button utility-action" onClick={onExport}>Export</button>
          <button className="button primary small new-hole-action" onClick={onNewHole}>＋ New hole</button>
        </nav>
      </div>
    </header>
  )
}
