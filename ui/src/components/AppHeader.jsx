import { Link, useLocation, useNavigate } from 'react-router-dom'
import ThemeToggle from './ThemeToggle'

export default function AppHeader() {
  const { pathname, key } = useLocation()
  const navigate = useNavigate()
  const back = () => (key === 'default' ? navigate('/') : navigate(-1))

  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-surface px-6 py-4">
      <div className="flex items-center gap-4">
        {pathname !== '/' && (
          <button onClick={back} className="font-medium text-link hover:underline">← Back</button>
        )}
        <Link to="/" className="text-lg font-semibold text-slate-900">FileForge</Link>
      </div>
      <div className="flex items-center gap-4">
        <button onClick={() => window.dispatchEvent(new Event('toggle-history'))} className="font-medium text-link hover:underline">
          History
        </button>
        <Link to="/feedback" className="font-medium text-link hover:underline">Feedback</Link>
        <ThemeToggle />
      </div>
    </header>
  )
}
