type Props = {
  onCreate: () => void
  onImport: () => void
}

export default function EmptyLibrary({ onCreate, onImport }: Props) {
  return (
    <main className="empty-library page-width">
      <div className="empty-library-brand">
        <span className="brand-mark">FP</span>
        <span><strong>Fairway Plot</strong><small>Simulator shot tracker</small></span>
      </div>

      <section className="empty-library-card">
        <div className="empty-library-code">LIB // 000</div>
        <div className="empty-library-graphic" aria-hidden="true">
          <span className="orbit orbit-one" />
          <span className="orbit orbit-two" />
          <span className="empty-flag">＋</span>
        </div>
        <span className="eyebrow">Local hole library</span>
        <h1>No saved holes</h1>
        <p>
          This browser does not have any Fairway Plot holes stored yet. Create one from an image,
          or restore holes from a backup you exported earlier.
        </p>
        <div className="empty-library-actions">
          <button className="button primary" onClick={onCreate}>Create first hole</button>
          <button className="button ghost" onClick={onImport}>Import backup</button>
        </div>
        <div className="local-storage-note">
          <i />
          <span><strong>Browser storage active</strong><small>New holes will be stored locally on this device.</small></span>
        </div>
      </section>
    </main>
  )
}
