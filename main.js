import { app, BrowserWindow, ipcMain, dialog, session, shell } from 'electron'
import fs from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { TMP_DIR } from './core/config/storage.js'
import { IMAGE_TOOLS, detectFormat, describeOutput, runImageTool, resizeImage } from './core/services/imageService.js'
import { mergePdfs, imagesToPdf, splitPdf, editPdf } from './core/services/pdfService.js'
import { detectDocType, convertWordToPdf, compressPdf, protectPdf } from './core/services/documentService.js'
import { zipFiles } from './core/services/zipService.js'

// Ghostscript's Windows installer does not add itself to PATH, so look for it.
if (process.platform === 'win32' && !process.env.GS_PATH) {
  const root = 'C:\\Program Files\\gs'
  if (existsSync(root)) {
    const found = readdirSync(root).sort().reverse()
      .map((v) => path.join(root, v, 'bin', 'gswin64c.exe')).find((p) => existsSync(p))
    if (found) process.env.GS_PATH = found
  }
}

const jobs = new Map()
const tmp = (ext) => path.join(TMP_DIR, `${randomUUID()}.${ext}`)

async function one(tool, file, opts) {
  const base = path.parse(file.name).name
  if (tool === 'word-to-pdf' || tool === 'compress-pdf') {
    const type = await detectDocType(file.path)
    const ok = tool === 'compress-pdf' ? type === 'pdf' : type === 'docx' || type === 'doc'
    if (!ok) throw new Error(`"${file.name}" is not a supported file.`)
    const out = tmp('pdf')
    if (tool === 'compress-pdf') await compressPdf({ inputPath: file.path, outputPath: out, level: opts.level })
    else await convertWordToPdf({ inputPath: file.path, type, outputPath: out })
    return { path: out, name: `${base}${tool === 'compress-pdf' ? '-compressed' : ''}.pdf` }
  }
  const inputFormat = await detectFormat(file.path)
  if (tool === 'resize-image') {
    if (!['jpeg', 'png', 'webp', 'heic'].includes(inputFormat)) throw new Error(`"${file.name}" is not a supported image.`)
    const ext = { jpeg: 'jpg', heic: 'jpg', png: 'png', webp: 'webp' }[inputFormat]
    const out = tmp(ext)
    await resizeImage({ inputPath: file.path, outputPath: out, inputFormat, ...opts })
    return { path: out, name: `${base}-resized.${ext}` }
  }
  if (!IMAGE_TOOLS[tool]?.accepts.includes(inputFormat)) throw new Error(`"${file.name}" is not a supported image.`)
  const { ext } = describeOutput(tool, inputFormat, opts.target)
  const out = tmp(ext)
  await runImageTool({ tool, inputPath: file.path, outputPath: out, inputFormat, ...opts })
  return { path: out, name: `${base}${tool === 'compress-image' ? '-compressed' : ''}.${ext}` }
}

ipcMain.handle('process', async (_e, { files, tool, ...opts }) => {
  const inputs = []
  try {
    for (const f of files) {
      const p = tmp('input')
      await fs.writeFile(p, Buffer.from(f.data))
      inputs.push({ name: f.name, path: p })
    }
    let result
    let parts
    if (tool === 'edit-pdf' || tool === 'protect-pdf') {
      const suffix = tool === 'edit-pdf' ? 'edited' : 'protected'
      result = { path: tmp('pdf'), name: `${path.parse(inputs[0].name).name}-${suffix}.pdf` }
      if (tool === 'edit-pdf') await editPdf(inputs[0].path, result.path, opts)
      else await protectPdf({ inputPath: inputs[0].path, outputPath: result.path, password: opts.password })
    } else if (tool === 'split-pdf') {
      result = { path: tmp('pdf'), name: `${path.parse(inputs[0].name).name}-pages.pdf` }
      await splitPdf(inputs[0].path, result.path, opts.pages)
    } else if (tool === 'merge-pdf' || tool === 'images-to-pdf') {
      result = { path: tmp('pdf'), name: tool === 'merge-pdf' ? 'merged.pdf' : 'images.pdf' }
      const run = tool === 'merge-pdf' ? mergePdfs : imagesToPdf
      await run(inputs.map((i) => i.path), result.path)
    } else {
      const outs = []
      for (const input of inputs) outs.push(await one(tool, input, opts))
      if (outs.length === 1) result = outs[0]
      else {
        parts = outs
        result = { path: tmp('zip'), name: 'fileforge-files.zip' }
        const entries = outs.map((o, i) => ({ path: o.path, name: `${i + 1}-${o.name}` }))
        await zipFiles(entries, result.path)
      }
    }
    const id = randomUUID()
    jobs.set(id, { ...result, parts: parts || [result] })
    return { job: {
      id, outputName: result.name,
      inputBytes: files.reduce((s, f) => s + f.data.byteLength, 0),
      outputBytes: (await fs.stat(result.path)).size,
    } }
  } catch (err) {
    const message = err.code === 'TOOL_MISSING'
      ? 'This tool needs LibreOffice (Word to PDF) or Ghostscript (Compress PDF). Install it, then restart FileForge.'
      : err.message
    return { error: message }
  } finally {
    await Promise.all(inputs.map((i) => fs.rm(i.path, { force: true })))
  }
})

ipcMain.handle('preview', async (_e, id, index = 0) => {
  const part = jobs.get(id)?.parts[index]
  if (!part) return null
  return { names: jobs.get(id).parts.map((p) => p.name), name: part.name, data: await fs.readFile(part.path) }
})

ipcMain.handle('save', async (_e, id) => {
  const job = jobs.get(id)
  if (!job) return
  const { filePath } = await dialog.showSaveDialog({ defaultPath: path.join(await lastFolder(), job.name) })
  if (!filePath) return
  await fs.copyFile(job.path, filePath)
  await fs.writeFile(settingsFile(), JSON.stringify({ folder: path.dirname(filePath) }))
  const item = { id: randomUUID(), path: filePath, date: Date.now() }
  await writeHistory([item, ...(await readHistory()).filter((h) => h.path !== filePath)].slice(0, 100))
})

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json')
const lastFolder = async () => {
  try {
    const { folder } = JSON.parse(await fs.readFile(settingsFile(), 'utf8'))
    if (existsSync(folder)) return folder
  } catch { /* first run */ }
  return app.getPath('downloads')
}

// History holds only where each result was saved, never the file contents.
const historyFile = () => path.join(app.getPath('userData'), 'history.json')
const readHistory = async () => {
  try { return JSON.parse(await fs.readFile(historyFile(), 'utf8')) } catch { return [] }
}
const writeHistory = (list) => fs.writeFile(historyFile(), JSON.stringify(list))

ipcMain.handle('history', async () =>
  (await readHistory()).map((h) => ({ ...h, name: path.basename(h.path), exists: existsSync(h.path) })))
ipcMain.handle('forget', async (_e, id) =>
  writeHistory(id ? (await readHistory()).filter((h) => h.id !== id) : []))
ipcMain.handle('reveal', async (_e, id) => {
  const item = (await readHistory()).find((h) => h.id === id)
  if (item && existsSync(item.path)) shell.showItemInFolder(item.path)
})

// Only these links may leave the app. They open in the user's browser or mail program.
const EMAIL = 'mailto:zakariaxwhoami44936@gmail.com'
// Tells the tool page which helper program is not installed.
const onPath = (name) => (process.env.PATH || '').split(path.delimiter).some((d) => existsSync(path.join(d, name)))
const HELPERS = {
  'word-to-pdf': {
    name: 'LibreOffice',
    url: 'https://www.libreoffice.org/download/',
    found: () => existsSync(process.env.SOFFICE_PATH || 'C:\\Program Files\\LibreOffice\\program\\soffice.exe'),
  },
  'compress-pdf': {
    name: 'Ghostscript (64-bit)',
    url: 'https://ghostscript.com/releases/',
    found: () => (process.env.GS_PATH ? existsSync(process.env.GS_PATH) : onPath('gswin64c.exe')),
  },
}
HELPERS['protect-pdf'] = HELPERS['compress-pdf']

ipcMain.handle('missing', (_e, tool) => {
  const helper = process.platform === 'win32' && HELPERS[tool]
  return helper && !helper.found() ? { name: helper.name, url: helper.url } : null
})

ipcMain.handle('open', (_e, url) => {
  if (Object.values(HELPERS).some((h) => h.url === url) || url === 'https://github.com/Zakariwhoami' || url === EMAIL || url.startsWith(`${EMAIL}?`)) {
    return shell.openExternal(url)
  }
})

app.whenReady().then(() => {
  // Block all internet traffic: the app only loads its own files.
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_d, done) => done({ cancel: true })
  )
  const win = new BrowserWindow({
    width: 1100, height: 780, autoHideMenuBar: true,
    icon: path.join(import.meta.dirname, 'build', 'icon.png'),
    webPreferences: { plugins: true, preload: path.join(import.meta.dirname, 'preload.cjs') },
  })
  win.loadFile(path.join(import.meta.dirname, 'dist', 'index.html'))
})

app.on('window-all-closed', () => app.quit())
app.on('will-quit', () => {
  for (const job of jobs.values()) fs.rm(job.path, { force: true }).catch(() => {})
})
