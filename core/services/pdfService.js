import fs from 'node:fs/promises'
import sharp from 'sharp'
import { PDFDocument, degrees } from 'pdf-lib'
import { detectFormat, loadSource } from './imageService.js'

const A4 = [595.28, 841.89] // points
const MARGIN = 24

// Joins PDFs in the order given. Password-protected PDFs make pdf-lib throw.
export async function mergePdfs(paths, outputPath) {
  const merged = await PDFDocument.create()

  for (const filePath of paths) {
    const source = await PDFDocument.load(await fs.readFile(filePath))
    const pages = await merged.copyPages(source, source.getPageIndices())
    pages.forEach((page) => merged.addPage(page))
  }

  await fs.writeFile(outputPath, await merged.save())
}

// One image per A4 page, in the order given. Landscape images get landscape pages.
export async function imagesToPdf(paths, outputPath) {
  const pdf = await PDFDocument.create()

  for (const filePath of paths) {
    const format = await detectFormat(filePath)
    const source = await loadSource(filePath, format)
    const picture = sharp(source, { limitInputPixels: 50_000_000 }).rotate()

    const isPng = format === 'png'
    const buffer = isPng
      ? await picture.png().toBuffer()
      : await picture.flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer()
    const image = isPng ? await pdf.embedPng(buffer) : await pdf.embedJpg(buffer)

    const landscape = image.width > image.height
    const [pageW, pageH] = landscape ? [A4[1], A4[0]] : A4
    const scale = Math.min(
      (pageW - 2 * MARGIN) / image.width,
      (pageH - 2 * MARGIN) / image.height,
      1 // never enlarge small images
    )
    const w = image.width * scale
    const h = image.height * scale

    const page = pdf.addPage([pageW, pageH])
    page.drawImage(image, { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h })
  }

  await fs.writeFile(outputPath, await pdf.save())
}

// "1-3, 5" becomes [0, 1, 2, 4]. Pages stay in the order typed.
export function parsePages(text, total) {
  const pages = []
  for (const part of String(text).split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    const from = Number(match?.[1])
    const to = Number(match?.[2] ?? match?.[1])
    if (!match || from < 1 || to < from || to > total) {
      throw new Error(`Enter pages from 1 to ${total}, for example 1-3, 5.`)
    }
    for (let n = from; n <= to; n++) pages.push(n - 1)
  }
  return pages
}

export async function splitPdf(inputPath, outputPath, text) {
  const source = await PDFDocument.load(await fs.readFile(inputPath))
  const result = await PDFDocument.create()
  const copied = await result.copyPages(source, parsePages(text, source.getPageCount()))
  copied.forEach((page) => result.addPage(page))
  await fs.writeFile(outputPath, await result.save())
}

export async function editPdf(inputPath, outputPath, { remove, angle, rotate }) {
  const source = await PDFDocument.load(await fs.readFile(inputPath))
  const total = source.getPageCount()
  const gone = new Set(remove?.trim() ? parsePages(remove, total) : [])
  const turn = new Set(rotate?.trim() ? parsePages(rotate, total) : source.getPageIndices())
  const keep = source.getPageIndices().filter((i) => !gone.has(i))
  if (!keep.length) throw new Error('You cannot delete every page.')
  const result = await PDFDocument.create()
  const copied = await result.copyPages(source, keep)
  copied.forEach((page, n) => {
    if (Number(angle) && turn.has(keep[n])) page.setRotation(degrees((page.getRotation().angle + Number(angle)) % 360))
    result.addPage(page)
  })
  await fs.writeFile(outputPath, await result.save())
}
