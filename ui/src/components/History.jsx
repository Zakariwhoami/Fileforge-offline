import { useEffect, useState } from 'react'

export default function History() {
  const [open, setOpen] = useState(() => localStorage.getItem('ff_history') === 'open')
  const [items, setItems] = useState([])

  const load = () => window.fileforge.history().then(setItems)
  const forget = (id) => window.fileforge.forget(id).then(load)

  useEffect(() => {
    load()
    const toggle = () => setOpen((o) => !o)
    window.addEventListener('toggle-history', toggle)
    window.addEventListener('history-changed', load)
    window.addEventListener('focus', load) // notices files deleted while you were away
    return () => {
      window.removeEventListener('toggle-history', toggle)
      window.removeEventListener('history-changed', load)
      window.removeEventListener('focus', load)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem('ff_history', open ? 'open' : 'closed')
    if (open) load()
  }, [open])

  if (!open) return null

  return (
    <aside className="w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-surface p-4 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">History</h2>
        <button onClick={() => setOpen(false)} aria-label="Close history" className="text-slate-500">✕</button>
      </div>
      {!items.length && <p className="mt-4 text-slate-500">Saved files will appear here.</p>}
      <ul className="mt-3 space-y-3">
        {items.map((h) => (
          <li key={h.id} className="border-b border-slate-100 pb-3">
            <p className="truncate font-medium text-slate-900" title={h.path}>{h.name}</p>
            <p className="text-xs text-slate-500">{new Date(h.date).toLocaleString()}</p>
            {!h.exists && <p className="text-xs text-danger">File missing</p>}
            <div className="mt-1 flex gap-3">
              {h.exists && (
                <button onClick={() => window.fileforge.reveal(h.id)} className="text-link hover:underline">Show in folder</button>
              )}
              <button onClick={() => forget(h.id)} className="text-slate-500 hover:underline">Remove</button>
            </div>
          </li>
        ))}
      </ul>
      {items.length > 0 && (
        <button onClick={() => forget(null)} className="mt-3 text-danger hover:underline">Clear history</button>
      )}
    </aside>
  )
}
