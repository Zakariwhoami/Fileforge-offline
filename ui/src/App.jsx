import './App.css'
import { Component } from 'react'
import { HashRouter, Routes, Route, Link } from 'react-router-dom'
import AppHeader from './components/AppHeader'
import Tool from './pages/Tool'
import Feedback from './pages/Feedback'
import History from './components/History'
import { tools } from './tools'

// Shows the error on screen instead of leaving a blank window.
class ErrorScreen extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div style={{ padding: 24, overflow: 'auto', userSelect: 'text' }}>
        <h1>Something went wrong</h1>
        <pre style={{ whiteSpace: 'pre-wrap' }}>{String(error?.stack || error)}</pre>
        <button onClick={() => { window.location.hash = '#/'; window.location.reload() }}>Back to home</button>
      </div>
    )
  }
}

function Home() {
  return (
    <div className="min-h-dvh bg-slate-50">
      <main className="mx-auto grid max-w-4xl gap-4 px-6 py-6 sm:grid-cols-2 md:grid-cols-3">
        {tools.filter((t) => t.ready).map((t) => (
          <Link key={t.id} to={`/tools/${t.id}`} className="rounded-2xl border border-slate-200 bg-surface p-5 hover:border-blue-400">
            <t.icon className="text-link" />
            <h2 className="mt-3 font-semibold text-slate-900">{t.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{t.description}</p>
          </Link>
        ))}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <ErrorScreen>
    <HashRouter>
      <div className="shell">
      <AppHeader />
      <div className="body">
      <History />
      <div className="page">
      <Routes>
        <Route path="/tools/:toolId" element={<Tool />} />
        <Route path="/feedback" element={<Feedback />} />
        <Route path="*" element={<Home />} />
      </Routes>
      </div>
      </div>
      <footer className="flex flex-wrap justify-center gap-3 border-t border-slate-200 bg-surface px-6 py-3 text-sm text-slate-500">
        <span>© 2026 Created by Zakaria</span>
        <button onClick={() => window.fileforge.open('https://github.com/Zakariwhoami')} className="text-link hover:underline">GitHub</button>
        <button onClick={() => window.fileforge.open('mailto:zakariaxwhoami44936@gmail.com')} className="text-link hover:underline">zakariaxwhoami44936@gmail.com</button>
      </footer>
      </div>
    </HashRouter>
    </ErrorScreen>
  )
}
