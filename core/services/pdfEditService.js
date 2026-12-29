import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import { PDFDocument, degrees } from 'pdf-lib'

async function loadPdf(filePath) {
  try {
    return await PDFDocument.load(await fs.readFile(filePath))
  } catch (err) {
    if (/encrypted/i.test(err.message)) throw new Error('This PDF is already password-protected.')
    throw new Error('This PDF could not be read. It may be damaged.')
  }
}

export const countPages = async (filePath) => (await loadPdf(filePath)).getPageCount()

// "1-3, 5" becomes [[0, 1, 2], [4]]. Page numbers are checked against the file.
function parsePages(text, total) {
  return String(text || '').split(',').map((part) => part.trim()).filter(Boolean).map((part) => {
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    const first = Number(match?.[1])
    const last = Number(match?.[2] ?? first)
    if (!match || first < 1 || last < first || last > total) {
      throw new Error(`"${part}" is not a valid page or range. This PDF has ${total} page${total === 1 ? '' : 's'}.`)
    }
    return Array.from({ length: last - first + 1 }, (_, i) => first - 1 + i)
  })
}

// Empty ranges means one file per page. Otherwise each range becomes its own file.
// outPath() supplies a fresh temporary path for every part.
export async function splitPdf(inputPath, ranges, outPath) {
  const source = await loadPdf(inputPath)
  const total = source.getPageCount()
  let groups = parsePages(ranges, total)
  if (!groups.length) groups = source.getPageIndices().map((i) => [i])
  if (groups.length > 200) throw new Error('This would make more than 200 files. Type page ranges such as 1-10, 11-20.')

  const parts = []
  for (const group of groups) {
    const part = await PDFDocument.create()
    const pages = await part.copyPages(source, group)
    pages.forEach((page) => part.addPage(page))
    const path = outPath()
    await fs.writeFile(path, await part.save())
    const first = group[0] + 1
    const last = group.at(-1) + 1
    parts.push({ path, label: first === last ? `page-${first}` : `pages-${first}-${last}` })
  }
  return parts
}

// Page numbers refer to the original file, for both deleting and rotating.
export async function editPdf(inputPath, outputPath, { remove, rotate, angle }) {
  const pdf = await loadPdf(inputPath)
  const total = pdf.getPageCount()
  const removed = new Set(parsePages(remove, total).flat())
  const turn = Number(angle) || 0
  const turned = !turn ? [] : String(rotate || '').trim().toLowerCase() === 'all'
    ? pdf.getPageIndices()
    : parsePages(rotate, total).flat()

  if (!removed.size && !turned.length) throw new Error('Choose pages to delete or rotate.')
  if (removed.size === total) throw new Error('You cannot delete every page.')

  for (const i of new Set(turned)) {
    const page = pdf.getPage(i)
    page.setRotation(degrees((page.getRotation().angle + turn) % 360))
  }
  // Delete from the end so earlier page numbers do not shift.
  for (const i of [...removed].sort((a, b) => b - a)) pdf.removePage(i)

  await fs.writeFile(outputPath, await pdf.save())
}

const qpdfPath = () => process.env.QPDF_PATH || (process.platform === 'win32' ? 'qpdf.exe' : 'qpdf')

// AES-256 encryption. The arguments go through standard input, so the password
// never shows in the list of running programs and is never written to disk.
export async function protectPdf(inputPath, outputPath, password) {
  if (!password || /[\r\n]/.test(password)) throw new Error('Type a password.')
  await loadPdf(inputPath)
  const args = ['--encrypt', `--user-password=${password}`, `--owner-password=${password}`, '--bits=256', '--', inputPath, outputPath]

  await new Promise((resolve, reject) => {
    const child = execFile(qpdfPath(), ['@-'], { timeout: 60_000, windowsHide: true }, (err) => {
      // Exit code 3 means qpdf finished with warnings.
      if (!err || err.code === 3) return resolve()
      if (err.code === 'ENOENT') return reject(Object.assign(new Error('qpdf not found'), { code: 'TOOL_MISSING' }))
      reject(new Error('The PDF could not be protected.'))
    })
    child.stdin.on('error', () => {})
    child.stdin.end(args.join('\n') + '\n')
  })
}
