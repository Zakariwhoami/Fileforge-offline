const MB = 1024 * 1024
const usage = { plan: 'premium', remaining: null, maxBytes: 200 * MB, maxTotalBytes: 500 * MB, batchFiles: 50, mergeFiles: 50 }

export function formatBytes(n) {
  if (n == null) return ''
  if (n < 1024) return `${n} B`
  if (n < MB) return `${Math.round(n / 1024)} KB`
  return `${(n / MB).toFixed(1)} MB`
}
export const getUsage = async () => usage
export const setPendingDownload = () => {}
export async function processFile({ files, ...options }) {
  const payload = await Promise.all(files.map(async (f) => ({ name: f.name, data: await f.arrayBuffer() })))
  const res = await window.fileforge.process({ ...options, files: payload })
  if (res.error) throw new Error(res.error)
  return { job: res.job, usage }
}
export const downloadJob = (job) => window.fileforge.save(job.id)
