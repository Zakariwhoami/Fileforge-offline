import { useState } from 'react'
import AppHeader from '../components/AppHeader'

const EMAIL = 'zakariaxwhoami44936@gmail.com'

export default function Feedback() {
  const [message, setMessage] = useState('')
  const send = () =>
    window.fileforge.open(`mailto:${EMAIL}?subject=FileForge%20feedback&body=${encodeURIComponent(message)}`)

  return (
    <div className="min-h-dvh bg-slate-50">
      <AppHeader />
      <main className="mx-auto max-w-2xl px-6 py-10">
        <h1 className="text-3xl font-semibold text-slate-900">Send feedback</h1>
        <p className="mt-2 text-slate-600">
          This opens your email app. You need internet to send it. No email app? Write to {EMAIL}.
        </p>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={1000}
          rows={8}
          placeholder="What worked, what did not, what you would like next"
          className="mt-6 w-full rounded-xl border border-slate-300 bg-surface p-4 text-slate-900"
        />
        <button onClick={send} disabled={!message.trim()} className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">
          Open email
        </button>
      </main>
    </div>
  )
}
