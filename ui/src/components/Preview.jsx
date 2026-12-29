import { useEffect, useState } from 'react'
import { File as FileIcon } from 'lucide-react'
import { formatBytes } from '../services/files'

const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' }

function useUrl(blob) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) return setUrl('')
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

export function Thumb({ file }) {
  const url = useUrl(file.type.startsWith('image/') ? file : null)
  const [failed, setFailed] = useState(false) // HEIC cannot be shown, so it keeps the icon
  if (url && !failed) return <img src={url} alt="" onError={() => setFailed(true)} className="h-full w-full rounded-lg object-cover" />
  return <FileIcon size={20} />
}

export default function Preview({ job, original }) {
  const [index, setIndex] = useState(0)
  const [result, setResult] = useState(null)
  const [before, setBefore] = useState(false)

  useEffect(() => {
    window.fileforge.preview(job.id, index).then((r) => {
      if (!r) return
      const type = MIME[r.name.split('.').pop()]
      setResult({ ...r, type, blob: new Blob([r.data], { type }) })
    })
  }, [job.id, index])

  const after = useUrl(result?.blob)
  const source = useUrl(original?.type.startsWith('image/') ? original : null)
  if (!result || !after) return null
  const isImage = result.type?.startsWith('image/')

  return (
    <div className="mt-4">
      {result.names.length > 1 && (
        <ul className="mb-3 max-h-32 overflow-y-auto rounded-xl border border-slate-200 text-sm">
          {result.names.map((name, i) => (
            <li key={name}>
              <button onClick={() => setIndex(i)} aria-pressed={i === index} className={`w-full truncate px-3 py-2 text-left text-slate-700 ${i === index ? 'bg-blue-50 font-semibold' : ''}`}>
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {isImage && source && (
        <div className="mb-2 flex gap-2 text-sm">
          {[true, false].map((v) => (
            <button key={String(v)} onClick={() => setBefore(v)} aria-pressed={before === v} className={`rounded-lg border px-3 py-1 ${before === v ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 text-slate-700'}`}>
              {v ? 'Before' : 'After'}
            </button>
          ))}
        </div>
      )}
      {isImage ? (
        <img src={before && source ? source : after} alt="Preview" className="mx-auto max-h-80 max-w-full rounded-xl object-contain" />
      ) : (
        <iframe src={after} title="PDF preview" className="h-96 w-full rounded-xl border border-slate-200" />
      )}
      <p className="mt-1 text-xs text-slate-500">{result.name}, {formatBytes(result.blob.size)}</p>
    </div>
  )
}
